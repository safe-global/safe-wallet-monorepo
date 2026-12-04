import io
import json
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch

from scripts.cfg_management.fork_features import FEATURES_FILE
from scripts.production_flags import (
    PENDING, PRODUCTION, PRODUCTION_URL, STACK_OFF, STACK_ON, drift, expected_flags, fork_flags, main,
    read_production, summary,
)


def flag(key, enabled=True, scope="GLOBAL", chains=()):
    return {"key": key, "description": key, "scope": scope, "enabled": enabled, "defaultChains": list(chains)}


DECLARATION = {
    "features": [
        flag("BATCHING"),
        flag("ALLOWANCE_GUARD", enabled=False),
        flag("WORKSPACE_TOUR"),
        flag("DOMAIN_LOOKUP", scope="PER_CHAIN", chains=["1", "11155111"]),
        flag("OUTGOING_TRANSFERS_FILTER", scope="PER_CHAIN"),
    ]
}


def answers(features_by_chain):
    return lambda url: {"features": features_by_chain[url]}


class ProductionFlagsTests(unittest.TestCase):
    def test_a_released_flag_is_expected_on_its_chains_and_a_per_chain_flag_without_chains_nowhere(self):
        self.assertEqual(expected_flags(DECLARATION, "1"), {"BATCHING", "WORKSPACE_TOUR", "DOMAIN_LOOKUP"})
        self.assertEqual(expected_flags(DECLARATION, "137"), {"BATCHING", "WORKSPACE_TOUR"})

    def test_reads_the_web_wallet_flags_of_each_production_chain(self):
        read = answers({
            PRODUCTION_URL.format("1"): ["BATCHING"],
            PRODUCTION_URL.format("11155111"): [],
            PRODUCTION_URL.format("137"): ["RELAYING"],
        })
        self.assertEqual(read_production(read), {"1": {"BATCHING"}, "11155111": set(), "137": {"RELAYING"}})

    def test_fails_on_a_production_flag_key_that_could_break_an_env_file_line(self):
        with self.assertRaisesRegex(ValueError, r"chains/1\?serviceKey=WALLET_WEB has flag keys .*'A\\nB=1'"):
            read_production(lambda url: {"features": ["BATCHING", "A\nB=1"]})

    def test_fails_when_production_answers_without_a_feature_list(self):
        with self.assertRaisesRegex(RuntimeError, "has no `features` list"):
            read_production(lambda url: {"results": []})
        with self.assertRaisesRegex(RuntimeError, "has no `features` list"):
            read_production(lambda url: ["BATCHING"])

    def test_pending_adds_the_released_flags_that_production_has_off_and_the_stack_overrides_apply(self):
        production = {"1": {"BATCHING", "SECURITY_HUB"}, "137": {"BATCHING"}}
        flags = fork_flags(DECLARATION, production)
        self.assertEqual(flags[PRODUCTION]["1"], ["BATCHING", "CLASSIC_VIEW", "LENDING", "QUEUE_SERVICE", "RELAYING"])
        self.assertEqual(
            flags[PENDING]["1"],
            ["BATCHING", "CLASSIC_VIEW", "DOMAIN_LOOKUP", "LENDING", "QUEUE_SERVICE", "RELAYING", "WORKSPACE_TOUR"],
        )
        self.assertNotIn("ALLOWANCE_GUARD", flags[PENDING]["137"])
        self.assertNotIn("DOMAIN_LOOKUP", flags[PENDING]["137"])

    def test_the_stack_overrides_match_the_fixed_list_of_the_all_mode(self):
        fixed = json.loads(FEATURES_FILE.read_text())
        self.assertLessEqual(set(STACK_ON), set(fixed["on"]))
        self.assertLessEqual(set(STACK_OFF), set(fixed["off"]))

    def test_drift_names_pending_unexpected_and_undeclared_flags(self):
        production = {"1": {"BATCHING", "DOMAIN_LOOKUP", "OUTGOING_TRANSFERS_FILTER", "SPACES"}}
        self.assertEqual(drift(DECLARATION, production), {"1": {
            "pending": ["WORKSPACE_TOUR"],
            "unexpected": ["OUTGOING_TRANSFERS_FILTER"],
            "undeclared": ["SPACES"],
        }})

    def test_summary_lists_the_flags_and_the_drift_of_every_chain(self):
        production = {"1": {"BATCHING"}, "11155111": {"BATCHING"}, "137": set()}
        text = summary(production, drift(DECLARATION, production))
        self.assertIn("**Ethereum (1)**: `BATCHING`", text)
        self.assertIn("| Polygon | `BATCHING`, `WORKSPACE_TOUR` | none | none |", text)

    def test_prints_the_fork_flags_as_json_and_appends_the_summary(self):
        production = {"1": {"BATCHING"}, "11155111": set(), "137": set()}
        with tempfile.TemporaryDirectory() as directory:
            summary_file = Path(directory) / "summary.md"
            summary_file.write_text("### Backend: production\n")
            output = io.StringIO()
            with patch("scripts.production_flags.read_production", return_value=production), redirect_stdout(output):
                main(["--summary", str(summary_file)])
            self.assertTrue(summary_file.read_text().startswith("### Backend: production\n### Production flags"))
        printed = json.loads(output.getvalue())
        self.assertEqual(set(printed), {PRODUCTION, PENDING})
        self.assertIn("BATCHING", printed[PRODUCTION]["1"])


if __name__ == "__main__":
    unittest.main()
