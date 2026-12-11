"""The flags of a forked chain; free of Django, so that the infra tests can import it."""
import json
from pathlib import Path

# apps/web/config/remote-config.test.ts checks the file; STACK_ON and STACK_OFF in production_flags.py give the reasons.
FEATURES_FILE = Path(__file__).resolve().parent / "test-chain-features.json"
DEFAULT_FEATURES = json.loads(FEATURES_FILE.read_text())["on"]


def fork_features(environ):
    """Exactly the flags of TEST_CHAIN_FEATURES, or else the fixed list plus TEST_CHAIN_EXTRA_FEATURES."""
    listed = [key for key in environ.get("TEST_CHAIN_FEATURES", "").split(",") if key]
    if listed:
        return listed
    extra = [key for key in environ.get("TEST_CHAIN_EXTRA_FEATURES", "").split(",") if key]
    return list(dict.fromkeys(DEFAULT_FEATURES + extra))
