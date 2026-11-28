"""Unit tests for the supervisor's usage-limit detection.  python3 -m unittest scripts/loop/test_supervisor.py"""
import json
import sys
import time
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from supervisor import detect_limit  # noqa: E402


def ev(**kw):
    return json.dumps(kw) + "\n"


class DetectLimit(unittest.TestCase):
    def test_allowed_event_is_not_a_limit(self):
        # Shape captured from Claude Code 2.1.332 on 2026-11-27.
        line = ev(type="rate_limit_event", rate_limit_info={
            "status": "allowed", "resetsAt": 1795872000, "rateLimitType": "five_hour",
            "unifiedWindows": {"five_hour": {"utilization": 0.02, "resetsAt": 1795872000, "status": "allowed"},
                               "seven_day": {"utilization": 0.73, "resetsAt": 1795896000, "status": "allowed"}}})
        self.assertEqual(detect_limit([line, ev(type="result", is_error=False, result="ok")]), (False, None))

    def test_rejected_five_hour(self):
        t = int(time.time()) + 3600
        line = ev(type="rate_limit_event", rate_limit_info={"status": "rejected", "resetsAt": t, "rateLimitType": "five_hour"})
        self.assertEqual(detect_limit([line]), (True, float(t)))

    def test_rejected_weekly_wins_over_five_hour(self):
        t5, t7 = int(time.time()) + 3600, int(time.time()) + 5 * 86400
        line = ev(type="rate_limit_event", rate_limit_info={
            "status": "rejected", "resetsAt": t5,
            "unifiedWindows": {"five_hour": {"status": "rejected", "resetsAt": t5},
                               "seven_day": {"status": "rejected", "resetsAt": t7}}})
        self.assertEqual(detect_limit([line]), (True, float(t7)))

    def test_legacy_pipe_epoch(self):
        t = int(time.time()) + 7200
        line = ev(type="result", is_error=True, result=f"Claude AI usage limit reached|{t}")
        self.assertEqual(detect_limit([line]), (True, float(t)))

    def test_human_text_with_timezone(self):
        line = ev(type="result", is_error=True, result="You've hit your limit · resets 3pm (UTC)")
        limited, ts = detect_limit([line])
        self.assertTrue(limited)
        self.assertIsNotNone(ts)
        self.assertGreater(ts, time.time() - 60)
        self.assertLess(ts, time.time() + 86400 + 60)

    def test_limit_without_time_means_backoff(self):
        line = ev(type="result", is_error=True, result="Usage limit reached. Please try again later.")
        self.assertEqual(detect_limit([line]), (True, None))

    def test_ordinary_error_is_not_a_limit(self):
        line = ev(type="result", is_error=True, result="Error: tool failed: rate of change too high")
        self.assertEqual(detect_limit([line]), (False, None))

    def test_garbage_lines_ignored(self):
        self.assertEqual(detect_limit(["not json\n", ""]), (False, None))


if __name__ == "__main__":
    unittest.main()
