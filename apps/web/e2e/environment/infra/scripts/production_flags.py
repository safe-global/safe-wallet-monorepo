"""Builds the feature flags of each fork from the flags that production serves to the web wallet."""
import argparse
import json
import re
import sys
from pathlib import Path

try:
    from scripts.backend_versions import read_json
except ModuleNotFoundError:  # Run as a script, so the scripts folder is the import root.
    from backend_versions import read_json


DECLARATION = Path(__file__).resolve().parents[4] / "config" / "remote-config.json"
PRODUCTION_CHAINS = {"1": "Ethereum", "11155111": "Sepolia", "137": "Polygon"}
PRODUCTION_URL = "https://safe-client.safe.global/v2/chains/{}?serviceKey=WALLET_WEB"
PRODUCTION = "production"
PENDING = "production+pending"
ALL = "all"
FLAG_MODES = (PRODUCTION, PENDING, ALL)
# CGW runs with FF_SAFE_QUEUE_SERVICE, so the wallet must sign for the Queue Service. The wallet never reads the
# backend-only flags, so it has no flag-off path to test for them; the stack keeps them on, as with `all`.
STACK_ON = ("QUEUE_SERVICE", "CLASSIC_VIEW", "LENDING", "RELAYING")
# SECURITY_HUB stalls transaction signing in the local stack.
STACK_OFF = ("SECURITY_HUB",)
# A flag key ends up in an env file line, so a newline, `=` or `$` in it could set or interpolate other variables.
FLAG_KEY = re.compile(r"[A-Z0-9_]+")


def checked_flag_keys(keys, source):
    """Returns `keys` as a set; fails on a key that is not A-Z, 0-9 or _ and names `source`, where it came from."""
    invalid = sorted(repr(key) for key in keys if not isinstance(key, str) or not FLAG_KEY.fullmatch(key))
    if invalid:
        raise ValueError(f"{source} has flag keys that are not A-Z, 0-9 or _: {', '.join(invalid)}")
    return set(keys)


def expected_flags(declaration, chain_id):
    """The declared flags that are released for `chain_id`: a PER_CHAIN flag with no chains is on nowhere."""
    return {
        flag["key"]
        for flag in declaration["features"]
        if flag["enabled"] and (flag["scope"] == "GLOBAL" or chain_id in flag.get("defaultChains", []))
    }


def read_production(read=read_json):
    """The flags that production serves to the web wallet, by chain ID."""
    flags = {}
    for chain_id in PRODUCTION_CHAINS:
        url = PRODUCTION_URL.format(chain_id)
        answer = read(url)
        features = answer.get("features") if isinstance(answer, dict) else None
        if not isinstance(features, list):
            raise RuntimeError(f"{url} has no `features` list")
        flags[chain_id] = checked_flag_keys(features, url)
    return flags


def with_stack_overrides(flags):
    return sorted((set(flags) | set(STACK_ON)) - set(STACK_OFF))


def fork_flags(declaration, production):
    """The flags of each fork, by flag mode and chain ID: production, and production plus the pending flags."""
    return {
        PRODUCTION: {chain_id: with_stack_overrides(flags) for chain_id, flags in production.items()},
        PENDING: {
            chain_id: with_stack_overrides(flags | expected_flags(declaration, chain_id))
            for chain_id, flags in production.items()
        },
    }


def drift(declaration, production):
    """Where remote-config.json and production disagree, by chain ID."""
    declared = {flag["key"] for flag in declaration["features"]}
    report = {}
    for chain_id, flags in production.items():
        expected = expected_flags(declaration, chain_id)
        report[chain_id] = {
            "pending": sorted(expected - flags),
            "unexpected": sorted((flags - expected) & declared),
            "undeclared": sorted(flags - declared),
        }
    return report


DRIFT_HEADINGS = {
    "pending": "Released in remote-config.json, off in production",
    "unexpected": "On in production, not released in remote-config.json",
    "undeclared": "On in production, not declared in remote-config.json",
}


def summary(production, report):
    """The Markdown job summary: the production flags and the drift of each chain."""
    lines = ["### Production flags", ""]
    for chain_id, name in PRODUCTION_CHAINS.items():
        lines.append(f"- **{name} ({chain_id})**: {', '.join(f'`{flag}`' for flag in sorted(production[chain_id]))}")
    lines.extend(["", "### Flag drift", "", "| Chain | " + " | ".join(DRIFT_HEADINGS.values()) + " |"])
    lines.append("| --- " * (len(DRIFT_HEADINGS) + 1) + "|")
    for chain_id, name in PRODUCTION_CHAINS.items():
        cells = [", ".join(f"`{flag}`" for flag in report[chain_id][kind]) or "none" for kind in DRIFT_HEADINGS]
        lines.append(f"| {name} | " + " | ".join(cells) + " |")
    return "\n".join(lines) + "\n"


def load_declaration(path=DECLARATION):
    return json.loads(Path(path).read_text())


def main(argv=None):
    parser = argparse.ArgumentParser(description="Print the flags of each fork as JSON, by flag mode and chain ID")
    parser.add_argument("--summary", type=Path, help="Append the production flags and their drift as Markdown")
    args = parser.parse_args(argv)
    declaration = load_declaration()
    production = read_production()
    if args.summary:
        with args.summary.open("a") as summary_file:
            summary_file.write(summary(production, drift(declaration, production)))
    print(json.dumps(fork_flags(declaration, production), separators=(",", ":")))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, RuntimeError, OSError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        sys.exit(1)
