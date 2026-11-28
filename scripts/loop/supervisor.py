#!/usr/bin/env python3
"""android-loop supervisor — runs one BACKLOG task per fresh headless `claude -p` run.

Lifecycle of one iteration:
  STOP file? -> exit.  max runs reached? -> exit.  sleeping on a limit? -> sleep.
  pick first `todo` task in loop/BACKLOG.md (none left -> notify + exit 0)
  run claude (stream-json, narrow allowlist, timeout)
    usage limit  -> read resetsAt, keep the partial work, sleep until reset (+jitter), retry same task
                    (reset time unreadable -> exponential backoff 15m..3h)
    no result    -> infrastructure problem (network/auth/crash): back off, no attempt counted
    completed    -> run scripts/loop/gate.sh on the new HEAD
                    pass -> mark done, write run log, commit, notify with APK link
                    fail -> reset to the pre-run commit, record the reason in PROGRESS.md,
                            attempt += 1; 3 attempts -> mark blocked, notify, move on

State that must survive reboots lives in $LOOP_STATE (default /mnt/data/lifeos-loop):
  state.json (runs, attempts, sleep-until, backoff), STOP, raw/ (raw stream-json, may
  contain tool output — kept out of git), supervisor.log.
Human-readable state lives in the repo (loop/BACKLOG.md, loop/PROGRESS.md, loop/runs/*.md).
"""
from __future__ import annotations

import json
import os
import random
import re
import subprocess
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

REPO = Path(os.environ.get("LOOP_REPO", "/mnt/data/lifeos-android"))
STATE_DIR = Path(os.environ.get("LOOP_STATE", "/mnt/data/lifeos-loop"))
TOOLCHAIN = Path(os.environ.get("TOOLCHAIN", "/mnt/data/toolchain"))
APK_OUT = Path(os.environ.get("APK_OUT", "/mnt/data/lifeos-apk"))
BRANCH = "android-loop"
CLAUDE_BIN = os.environ.get("CLAUDE_BIN", str(Path.home() / ".local/bin/claude"))
MAX_RUNS = int(os.environ.get("LOOP_MAX_RUNS", "150"))
MAX_ATTEMPTS = int(os.environ.get("LOOP_MAX_ATTEMPTS", "3"))
RUN_TIMEOUT = int(os.environ.get("LOOP_RUN_TIMEOUT", str(150 * 60)))
BACKOFF_MIN, BACKOFF_MAX = 15 * 60, 3 * 3600
NTFY_TOPIC_FILE = STATE_DIR / "ntfy_topic"

BACKLOG = REPO / "loop/BACKLOG.md"
PROGRESS = REPO / "loop/PROGRESS.md"
RUNS_DIR = REPO / "loop/runs"
TASK_RE = re.compile(r"^### (T-\d+) \[(todo|done|blocked)\] (.+)$", re.M)


# ----------------------------------------------------------------------------- utils
def log(msg: str) -> None:
    line = f"{datetime.now(timezone.utc):%Y-%m-%dT%H:%M:%SZ} {msg}"
    print(line, flush=True)
    with open(STATE_DIR / "supervisor.log", "a") as f:
        f.write(line + "\n")


def sh(*cmd: str, check: bool = True, **kw) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, cwd=REPO, text=True, capture_output=True, check=check, **kw)


def load_state() -> dict:
    p = STATE_DIR / "state.json"
    if p.exists():
        return json.loads(p.read_text())
    return {"runs": 0, "attempts": {}, "sleep_until": 0, "backoff": 0, "in_progress": None}


def save_state(st: dict) -> None:
    tmp = STATE_DIR / "state.json.tmp"
    tmp.write_text(json.dumps(st, indent=2))
    tmp.replace(STATE_DIR / "state.json")  # atomic: a crash never leaves half a file


def stopped() -> bool:
    return (STATE_DIR / "STOP").exists()


def sleep_until(ts: float, why: str) -> bool:
    """Sleep until ts, waking each minute only to check the local STOP file. False if stopped."""
    log(f"sleeping until {datetime.fromtimestamp(ts, timezone.utc):%Y-%m-%d %H:%M UTC} ({why})")
    while time.time() < ts:
        if stopped():
            return False
        time.sleep(min(60, max(1, ts - time.time())))
    return True


# ----------------------------------------------------------------------------- limits
LIMIT_TEXT = re.compile(r"(usage limit|hit your limit|rate limit|limit reached|limit will reset|resets? at|resets \d)", re.I)


def detect_limit(lines: list[str]) -> tuple[bool, float | None]:
    """Return (limited, reset_epoch) from a stream-json transcript.

    1. rate_limit_event with status "rejected": take the latest resetsAt among rejected windows.
    2. legacy text "Claude AI usage limit reached|<epoch>".
    3. text "resets 3pm (Africa/Cairo)" / "resets at 15:00" — parsed with GNU date.
    4. limit wording without a readable time -> (True, None) so the caller backs off.
    """
    limited, resets = False, []
    texts = []
    for raw in lines:
        try:
            ev = json.loads(raw)
        except ValueError:
            texts.append(raw)
            continue
        if ev.get("type") == "rate_limit_event":
            info = ev.get("rate_limit_info") or {}
            windows = (info.get("unifiedWindows") or {}).values()
            rejected = [w for w in windows if isinstance(w, dict) and w.get("status") == "rejected"]
            if info.get("status") == "rejected" or rejected:
                limited = True
                resets += [w.get("resetsAt") for w in rejected if w.get("resetsAt")]
                if info.get("status") == "rejected" and info.get("resetsAt"):
                    resets.append(info["resetsAt"])
        elif ev.get("type") == "result" and ev.get("is_error"):
            texts.append(str(ev.get("result", "")))
        elif ev.get("type") == "assistant":
            for c in (ev.get("message") or {}).get("content") or []:
                if c.get("type") == "text" and ev.get("error"):
                    texts.append(c.get("text", ""))
    for t in texts:
        m = re.search(r"limit reached\|(\d{10})", t)
        if m:
            limited = True
            resets.append(int(m.group(1)))
        elif LIMIT_TEXT.search(t) and re.search(r"limit", t, re.I):
            limited = True
            m = re.search(r"resets?(?: at)? ([0-9]{1,2}(?::[0-9]{2})?\s*(?:am|pm)?)(?:\s*\(([^)]+)\))?", t, re.I)
            if m:
                ts = parse_clock(m.group(1), m.group(2))
                if ts:
                    resets.append(ts)
    if not limited:
        return False, None
    future = [float(r) for r in resets if r and float(r) > time.time() - 60]
    return True, (max(future) if future else None)


def parse_clock(clock: str, tz: str | None) -> float | None:
    """'3pm' + 'Africa/Cairo' -> next epoch at that wall time (GNU date does the tz math)."""
    env = dict(os.environ, TZ=tz) if tz else None
    try:
        out = subprocess.run(["date", "-d", clock, "+%s"], text=True, capture_output=True, env=env, check=True)
        ts = int(out.stdout.strip())
        if ts < time.time() - 60:
            ts += 86400
        return ts
    except Exception:
        return None


# ----------------------------------------------------------------------------- backlog
def tasks() -> list[tuple[str, str, str]]:
    return TASK_RE.findall(BACKLOG.read_text())


def task_block(tid: str) -> str:
    text = BACKLOG.read_text()
    m = re.search(rf"^### {tid} \[.*?(?=^### T-|\Z)", text, re.M | re.S)
    return m.group(0) if m else ""


def set_status(tid: str, status: str) -> None:
    text = BACKLOG.read_text()
    text = re.sub(rf"^### {tid} \[(todo|done|blocked)\]", f"### {tid} [{status}]", text, flags=re.M)
    BACKLOG.write_text(text)


def smoke_routes(tid: str) -> str:
    m = re.search(r"^- Smoke routes: (.+)$", task_block(tid), re.M)
    return m.group(1).strip().replace(" ", "") if m else "/"


# ----------------------------------------------------------------------------- notify
def ntfy(title: str, body: str, click: str | None = None, prio: str = "default") -> None:
    if not NTFY_TOPIC_FILE.exists():
        return
    topic = NTFY_TOPIC_FILE.read_text().strip()
    headers = {"Title": title.encode("ascii", "ignore").decode(), "Priority": prio, "Tags": "android"}
    if click:
        headers["Click"] = click
        headers["Actions"] = f"view, Download APK, {click}"
    try:
        req = urllib.request.Request(f"https://ntfy.sh/{topic}", data=body.encode(), headers=headers)
        urllib.request.urlopen(req, timeout=30).read()
    except Exception as e:  # notifications must never break the loop
        log(f"ntfy failed: {e}")


def publish_apk() -> str | None:
    """Upload the latest APK (GoFile, anonymous) and return a page link that opens on a phone, or None.
    The APK contains only public config (Supabase URL + anon key), never secrets."""
    apk = APK_OUT / "lifeos-latest.apk"
    if not apk.exists():
        return None
    real = apk.resolve()
    try:
        out = subprocess.run(
            ["curl", "-sS", "-m", "300", "-F", f"file=@{real}", "https://upload.gofile.io/uploadfile"],
            text=True, capture_output=True, check=True)
        url = str((json.loads(out.stdout).get("data") or {}).get("downloadPage", ""))
        if url.startswith("https://"):
            (APK_OUT / "latest-link.txt").write_text(f"{url}\n{real.name}\n{datetime.now(timezone.utc).isoformat()}\n")
            return url
        log(f"apk upload unexpected response: {url[:120]}")
    except Exception as e:
        log(f"apk upload failed: {e}")
    return None


# ----------------------------------------------------------------------------- git
def head() -> str:
    return sh("git", "rev-parse", "HEAD").stdout.strip()


def ensure_branch() -> None:
    cur = sh("git", "rev-parse", "--abbrev-ref", "HEAD").stdout.strip()
    if cur != BRANCH:
        raise SystemExit(f"refusing to run: worktree is on {cur!r}, expected {BRANCH!r}")


def commit_loop_files(msg: str) -> None:
    sh("git", "add", "loop/")
    if sh("git", "diff", "--cached", "--quiet", check=False).returncode != 0:
        sh("git", "commit", "-q", "-m", msg + "\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>")


def append_progress(text: str) -> None:
    with open(PROGRESS, "a") as f:
        f.write(text.rstrip() + "\n")


# ----------------------------------------------------------------------------- claude run
def run_claude(tid: str, title: str, run_id: str, resumed: bool) -> tuple[str, list[str], dict]:
    prompt = (REPO / "loop/PROMPT.md").read_text()
    prompt += f"\n\n# YOUR TASK FOR THIS RUN\n\nTask id: {tid} — {title}\n\n{task_block(tid)}\n"
    if resumed:
        prompt += ("\nNOTE: a previous run on this task was cut off by a usage limit. Its uncommitted "
                   "changes are still in the working tree — review `git status`/`git diff` and continue "
                   "from them rather than starting over.\n")
    raw = STATE_DIR / "raw" / f"{run_id}.jsonl"
    cmd = [
        CLAUDE_BIN, "-p", prompt,
        "--output-format", "stream-json", "--verbose",
        "--settings", str(REPO / "scripts/loop/claude-settings.json"),
        "--permission-mode", "acceptEdits",
        "--strict-mcp-config", "--mcp-config", '{"mcpServers":{}}',
        "--max-turns", os.environ.get("LOOP_MAX_TURNS", "250"),
    ]
    if os.environ.get("LOOP_MODEL"):
        cmd += ["--model", os.environ["LOOP_MODEL"]]
    env = dict(os.environ)
    env.update(load_env_file(TOOLCHAIN / "env.sh"))
    lines: list[str] = []
    status = "completed"
    with open(raw, "w") as out:
        p = subprocess.Popen(cmd, cwd=REPO, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True,
                             start_new_session=True)
        (STATE_DIR / "claude.pid").write_text(str(p.pid))
        deadline = time.time() + RUN_TIMEOUT
        assert p.stdout
        for line in p.stdout:
            out.write(line)
            out.flush()
            lines.append(line)
            if time.time() > deadline:
                p.kill()
                status = "timeout"
                break
            if stopped():
                p.terminate()
                status = "stopped"
                break
        p.wait()
    result = {}
    for l in reversed(lines):
        try:
            ev = json.loads(l)
        except ValueError:
            continue
        if ev.get("type") == "result":
            result = ev
            break
    if status == "completed" and not result:
        status = "no-result"
    return status, lines, result


def load_env_file(path: Path) -> dict:
    """Evaluate toolchain env.sh in bash and return the resulting PATH/JAVA_HOME/etc."""
    if not path.exists():
        return {}
    out = subprocess.run(["bash", "-c", f". '{path}' && env -0"], text=True, capture_output=True)
    env = {}
    for kv in out.stdout.split("\0"):
        if "=" in kv:
            k, v = kv.split("=", 1)
            if k in ("PATH", "JAVA_HOME", "ANDROID_HOME", "ANDROID_SDK_ROOT", "GRADLE_USER_HOME",
                     "npm_config_store_dir", "COREPACK_HOME", "COREPACK_ENABLE_DOWNLOAD_PROMPT", "TOOLCHAIN"):
                env[k] = v
    return env


def gate(base: str, routes: str) -> tuple[bool, str]:
    env = dict(os.environ)
    env.update(load_env_file(TOOLCHAIN / "env.sh"))
    p = subprocess.run(["bash", "scripts/loop/gate.sh", base, routes], cwd=REPO, env=env,
                       text=True, capture_output=True, timeout=60 * 60)
    out = (p.stdout + p.stderr)[-6000:]
    return p.returncode == 0, out


# ----------------------------------------------------------------------------- main loop
def iteration(st: dict) -> str:
    """Run one iteration. Returns 'continue' or 'exit'."""
    if stopped():
        log("STOP file present — exiting")
        return "exit"
    if st["runs"] >= MAX_RUNS:
        log(f"max runs ({MAX_RUNS}) reached — exiting")
        ntfy("lifeOS loop: max runs reached", f"Stopped after {st['runs']} runs. Raise LOOP_MAX_RUNS to continue.", prio="high")
        return "exit"
    if st.get("sleep_until", 0) > time.time():
        if not sleep_until(st["sleep_until"], st.get("sleep_reason", "limit")):
            return "exit"
        st["sleep_until"] = 0
        save_state(st)

    ensure_branch()
    todo = [(t, ti) for t, s, ti in tasks() if s == "todo"]
    if not todo:
        log("backlog empty — exiting")
        link = publish_apk()
        ntfy("lifeOS loop finished", "Backlog is empty. Final APK is ready." + (f"\n{link}" if link else ""), link, "high")
        return "exit"
    tid, title = todo[0]

    resumed = bool(st.get("in_progress") and st["in_progress"].get("task") == tid and st["in_progress"].get("limited"))
    if not resumed and sh("git", "status", "--porcelain").stdout.strip():
        # Leftovers from a crash or a hand edit. Park them in a stash rather than delete them.
        log("worktree dirty at task start — stashing leftovers")
        sh("git", "stash", "push", "-u", "-m", f"loop leftovers before {tid} {time.time():.0f}", check=False)
    base = st["in_progress"]["base"] if resumed else head()

    st["runs"] += 1
    run_id = f"{datetime.now(timezone.utc):%Y%m%d-%H%M%S}-{tid}"
    st["in_progress"] = {"task": tid, "base": base, "run_id": run_id, "limited": False, "started": time.time()}
    save_state(st)
    log(f"run {st['runs']}/{MAX_RUNS}: {tid} {title} (attempt {st['attempts'].get(tid, 0) + 1}/{MAX_ATTEMPTS}{', resumed' if resumed else ''})")

    status, lines, result = run_claude(tid, title, run_id, resumed)
    limited, reset_at = detect_limit(lines)
    summary = str(result.get("result", ""))[-1500:]
    cost = result.get("total_cost_usd")

    if status == "stopped":
        log("run stopped by STOP file")
        return "exit"

    if limited:
        st["in_progress"]["limited"] = True
        if reset_at:
            st["sleep_until"] = reset_at + random.randint(60, 240)
            st["sleep_reason"] = "usage limit (reset time read from Claude)"
            st["backoff"] = 0
        else:
            st["backoff"] = min(BACKOFF_MAX, max(BACKOFF_MIN, st.get("backoff", 0) * 2))
            st["sleep_until"] = time.time() + st["backoff"]
            st["sleep_reason"] = f"usage limit, reset time unreadable — backoff {st['backoff'] // 60}m"
        save_state(st)
        write_run_log(run_id, tid, title, "usage-limit", summary, cost, f"Paused until {datetime.fromtimestamp(st['sleep_until'], timezone.utc):%Y-%m-%d %H:%M UTC}. Work in progress kept.")
        log(f"usage limit hit; {st['sleep_reason']}")
        return "continue"

    if status in ("no-result", "timeout") and not result:
        # Crash, network, auth: not the task's fault unless it keeps happening.
        st["backoff"] = min(BACKOFF_MAX, max(5 * 60, st.get("backoff", 0) * 2))
        st["sleep_until"] = time.time() + st["backoff"]
        st["sleep_reason"] = f"claude run ended without a result ({status}) — backoff {st['backoff'] // 60}m"
        st.setdefault("infra_failures", 0)
        st["infra_failures"] += 1
        tail = "".join(lines[-5:])[-800:]
        log(f"{st['sleep_reason']}; tail: {tail!r}")
        if st["infra_failures"] in (3, 10):
            ntfy("lifeOS loop: Claude runs keep failing", f"{st['infra_failures']} runs ended without a result. Last output:\n{tail[-300:]}", prio="high")
        save_state(st)
        # A timeout is the task's fault; count it.
        if status != "timeout":
            return "continue"

    st["backoff"] = 0
    st["infra_failures"] = 0
    committed = head() != base
    ok, gate_out = (False, "agent made no commit") if not committed else gate(base, smoke_routes(tid))
    if ok and sh("git", "status", "--porcelain", "--untracked-files=no").stdout.strip():
        ok, gate_out = False, "uncommitted changes to tracked files left behind after the run:\n" + sh("git", "status", "--short").stdout

    if ok:
        set_status(tid, "done")
        st["attempts"].pop(tid, None)
        st["in_progress"] = None
        save_state(st)
        apk_line = next((l for l in gate_out.splitlines() if l.startswith("[build-apk] OK")), "")
        write_run_log(run_id, tid, title, "done", summary, cost, "Gate passed.\n\n```\n" + gate_out[-2500:] + "\n```")
        commit_loop_files(f"loop: {tid} done (run {st['runs']})")
        link = publish_apk()
        remaining = sum(1 for _, s, _ in tasks() if s == "todo")
        ntfy(f"lifeOS: {tid} done", f"{title}\n{remaining} tasks left. {apk_line.split()[-1] if apk_line else ''}" + (f"\nAPK: {link}" if link else ""), link)
        log(f"{tid} DONE; APK link: {link}")
        return "continue"

    # failure: roll back the attempt, keep the reason for the next run
    attempts = st["attempts"].get(tid, 0) + 1
    st["attempts"][tid] = attempts
    sh("git", "reset", "-q", "--hard", base)
    sh("git", "clean", "-qfd", "--", ".", ":!loop/", check=False)
    reason = gate_out.strip()[-1800:] if committed else f"{status}: agent made no commit. Agent's last words:\n{summary[-1200:]}"
    blocked = attempts >= MAX_ATTEMPTS
    if blocked:
        set_status(tid, "blocked")
    append_progress(f"\n### {tid} attempt {attempts} failed ({run_id})\n\n```\n{reason}\n```\n" + ("\n**Marked blocked after %d attempts.**\n" % attempts if blocked else ""))
    write_run_log(run_id, tid, title, "blocked" if blocked else "failed", summary, cost, "```\n" + reason + "\n```")
    st["in_progress"] = None
    save_state(st)
    commit_loop_files(f"loop: {tid} attempt {attempts} failed" + (" — blocked" if blocked else ""))
    log(f"{tid} failed (attempt {attempts}){' — BLOCKED' if blocked else ''}")
    if blocked:
        ntfy(f"lifeOS: {tid} BLOCKED", f"{title}\nFailed {attempts} times; moving on. Last error:\n{reason[-400:]}", prio="high")
    return "continue"


def write_run_log(run_id, tid, title, outcome, summary, cost, details) -> None:
    RUNS_DIR.mkdir(parents=True, exist_ok=True)
    (RUNS_DIR / f"{run_id}.md").write_text(
        f"# Run {run_id}\n\n- Task: {tid} — {title}\n- Outcome: **{outcome}**\n"
        f"- Cost (API-equivalent): {cost}\n- Raw transcript: `{STATE_DIR}/raw/{run_id}.jsonl` (not in git)\n\n"
        f"## Agent summary\n\n{summary or '(none)'}\n\n## Supervisor\n\n{details}\n")


def kill_orphan() -> None:
    """A crashed supervisor can leave its claude run alive; never let two runs share the worktree."""
    pidf = STATE_DIR / "claude.pid"
    if not pidf.exists():
        return
    try:
        pid = int(pidf.read_text())
        cmdline = Path(f"/proc/{pid}/cmdline").read_bytes()
        if b"claude" in cmdline:
            os.killpg(pid, 15)
            time.sleep(5)
            try:
                os.killpg(pid, 9)
            except ProcessLookupError:
                pass
            log(f"killed orphaned claude run (pid {pid}) from a previous supervisor")
    except (ValueError, FileNotFoundError, ProcessLookupError, PermissionError):
        pass
    pidf.unlink(missing_ok=True)


def main() -> int:
    for d in (STATE_DIR, STATE_DIR / "raw"):
        d.mkdir(parents=True, exist_ok=True)
    lock = open(STATE_DIR / "lock", "w")
    try:
        import fcntl
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        print("another supervisor is running", file=sys.stderr)
        return 1
    once = "--once" in sys.argv
    kill_orphan()
    st = load_state()
    if st.get("in_progress") and not st["in_progress"].get("limited"):
        log(f"previous run {st['in_progress'].get('run_id')} was interrupted (crash/reboot) — retrying the task")
    log(f"supervisor start (pid {os.getpid()}, runs so far {st['runs']}, max {MAX_RUNS})")
    while True:
        if iteration(st) == "exit":
            return 0
        if once:
            return 0


if __name__ == "__main__":
    sys.exit(main())
