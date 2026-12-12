import tempfile
import unittest
from pathlib import Path

from musky_runtime import ApprovalError, InvalidTransition, Runtime


class RuntimeTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.runtime = Runtime(Path(self.temp.name) / "runtime.db")
        self.run = self.runtime.create_run("Build a feature", ["Inspect", "Implement", "Test"])

    def tearDown(self):
        self.temp.cleanup()

    def test_task_order_and_completion(self):
        first = self.runtime.claim_next_task(self.run["id"], "worker-1")
        self.assertEqual(first["description"], "Inspect")
        self.assertIsNone(self.runtime.claim_next_task(self.run["id"], "worker-2"))
        self.runtime.complete_task(first["id"], {"notes": "done"})
        second = self.runtime.claim_next_task(self.run["id"], "worker-1")
        self.assertEqual(second["description"], "Implement")
        self.runtime.complete_task(second["id"], {"commit": "abc"})
        third = self.runtime.claim_next_task(self.run["id"], "worker-1")
        self.runtime.complete_task(third["id"], {"tests": "passed"})
        self.assertEqual(self.runtime.get_run(self.run["id"])["status"], "completed")

    def test_idempotent_run_creation(self):
        first = self.runtime.create_run("One", ["Do"], "request-123")
        again = self.runtime.create_run("Different title", ["Other"], "request-123")
        self.assertEqual(first["id"], again["id"])

    def test_expired_lease_is_reclaimed(self):
        task = self.runtime.claim_next_task(self.run["id"], "worker-crashed", lease_seconds=1)
        with self.runtime._db() as db:
            db.execute("UPDATE tasks SET lease_until=0 WHERE id=?", (task["id"],))
        reclaimed = self.runtime.claim_next_task(self.run["id"], "worker-restarted")
        self.assertEqual(reclaimed["id"], task["id"])
        self.assertEqual(reclaimed["worker_id"], "worker-restarted")

    def test_tool_requires_explicit_approval_and_is_single_use(self):
        approval = self.runtime.request_tool_approval(
            self.run["id"], "publish", {"target": "preview", "content": "hello"}
        )
        called = []
        handlers = {"publish": lambda args: called.append(args) or {"published": True}}
        with self.assertRaises(ApprovalError):
            self.runtime.approve_and_execute("missing", "owner", handlers)
        result = self.runtime.approve_and_execute(approval["id"], "owner", handlers)
        self.assertEqual(result, {"published": True})
        self.assertEqual(len(called), 1)
        with self.assertRaises(ApprovalError):
            self.runtime.approve_and_execute(approval["id"], "owner", handlers)

    def test_pending_approval_pauses_task_claims(self):
        approval = self.runtime.request_tool_approval(self.run["id"], "publish", {"target": "preview"})
        self.assertIsNone(self.runtime.claim_next_task(self.run["id"], "worker"))
        self.runtime.approve_and_execute(
            approval["id"], "owner", {"publish": lambda args: {"ok": True}}
        )
        self.assertIsNotNone(self.runtime.claim_next_task(self.run["id"], "worker"))

    def test_unknown_tool_cannot_execute(self):
        approval = self.runtime.request_tool_approval(self.run["id"], "shell", {"cmd": "rm -rf /"})
        with self.assertRaises(ApprovalError):
            self.runtime.approve_and_execute(approval["id"], "owner", {})

    def test_rejected_approval_cannot_execute(self):
        approval = self.runtime.request_tool_approval(self.run["id"], "send", {"to": "user"})
        self.runtime.reject_approval(approval["id"], "owner", "Not approved")
        with self.assertRaises(ApprovalError):
            self.runtime.approve_and_execute(approval["id"], "owner", {"send": lambda _: True})

    def test_cancel_run_blocks_future_claims(self):
        self.runtime.cancel_run(self.run["id"])
        self.assertIsNone(self.runtime.claim_next_task(self.run["id"], "worker"))
        self.assertEqual(self.runtime.get_run(self.run["id"])["status"], "cancelled")

    def test_cannot_complete_unclaimed_task(self):
        task = self.run["tasks"][0]
        with self.assertRaises(InvalidTransition):
            self.runtime.complete_task(task["id"], {"bad": True})


if __name__ == "__main__":
    unittest.main()
