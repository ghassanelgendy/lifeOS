#!/usr/bin/env bash
# Test double for proving limit handling: the FIRST invocation behaves like Claude Code hitting
# its 5-hour limit (rate_limit_event "rejected" with resetsAt = now + FAKE_RESET_IN seconds, then an
# error result); every later invocation execs the real claude with the same arguments.
MARK="${FAKE_LIMIT_MARK:-/mnt/data/lifeos-loop/fake-limit-used}"
if [ ! -f "$MARK" ]; then
  touch "$MARK"
  now=$(date +%s); reset=$((now + ${FAKE_RESET_IN:-90}))
  echo '{"type":"system","subtype":"init"}'
  echo "{\"type\":\"rate_limit_event\",\"rate_limit_info\":{\"status\":\"rejected\",\"resetsAt\":$reset,\"rateLimitType\":\"five_hour\",\"unifiedWindows\":{\"five_hour\":{\"utilization\":1.0,\"resetsAt\":$reset,\"status\":\"rejected\"}}}}"
  echo "{\"type\":\"result\",\"subtype\":\"error\",\"is_error\":true,\"result\":\"You've hit your limit (simulated)\"}"
  exit 1
fi
exec "$HOME/.local/bin/claude" "$@"
