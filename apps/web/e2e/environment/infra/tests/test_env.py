import http.client
import io
import json
import os
import socket
import tempfile
import unittest
import urllib.error
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest.mock import Mock, patch

from scripts.production_flags import PRODUCTION_CHAINS
from scripts.test_env import (
    CHAINS, chain_public_config, chain_step_commands, chain_storage_reset_commands, check_ports,
    compose_command, device_up, fork_urls, load_manifest, parse_args, provider_urls, public_config,
    reset, run, seed_fork_cache, show_logs, wait_ready, write_flags, write_images,
)

GATEWAY = "http://localhost:8000/cgw"
DECODER = "http://localhost:8000/decoder"
TXS = "http://localhost:8000/txs/api"
LOGO = "http://localhost:8000/cfg/media/chains/170/chain_logo.png"
SEPOLIA_PROVIDER = "https://sepolia.example/key"
MAINNET_PROVIDER = "https://mainnet.example/key"


def manifest():
    return {
        "rpcUrl": "http://localhost:8545", "chainId": 170, "forkBlock": 100,
        "forkBlockHash": "0xabc", "gatewayUrl": GATEWAY, "decoderUrl": DECODER,
        "transactionServiceUrl": TXS,
    }


def fake_backend(failures=None, features=("DELETE_TX", "QUEUE_SERVICE"), chain_logo=LOGO):
    """Answers readiness reads by RPC method or URL; `failures` lists errors to raise first."""
    responses = {
        "eth_chainId": {"result": "0xaa"},
        "eth_getBlockByNumber": {"result": {"hash": "0xabc"}},
        f"{GATEWAY}/health/ready": {},
        f"{DECODER}/health/ready": {"ready": True},
        f"{GATEWAY}/v1/chains/170": {"chainId": 170, "chainLogoUri": chain_logo},
        f"{GATEWAY}/v2/chains?serviceKey=WALLET_WEB": {
            "results": [{"chainId": "170", "features": list(features)}],
        },
        f"{TXS}/v1/about/indexing/": {},
    }
    pending = {key: list(errors) for key, errors in (failures or {}).items()}

    def read(url, payload=None):
        key = payload["method"] if payload else url
        if pending.get(key):
            raise pending[key].pop(0)
        return responses[key]

    return Mock(side_effect=read)


def stack_reads(backend, logo_type="image/png"):
    """Patches the readiness reads: JSON by `backend`, the chain logo by its content type."""
    logo = Mock(return_value=logo_type)
    return patch.multiple("scripts.test_env", read_json=backend, read_content_type=logo)


def written_flags(mode, environ):
    """Runs `up`'s flag step with only `environ` set and returns the env file it wrote."""
    with tempfile.TemporaryDirectory() as directory:
        flags = Path(directory) / "safe-e2e-t.flags.env"
        with patch("scripts.test_env.flags_path", return_value=flags), \
                patch.dict(os.environ, environ, clear=True), redirect_stdout(io.StringIO()):
            write_flags("safe-e2e-t", mode)
        return flags.read_text()


PLANNED_FLAGS = {
    "production": {"1": ["BATCHING", "POSITIONS"], "11155111": ["BATCHING"], "137": ["BATCHING"]},
    "production+pending": {"1": ["BATCHING"], "11155111": ["BATCHING", "WORKSPACE_TOUR"], "137": []},
}


class FakeClock:
    def __init__(self):
        self.now = 0.0

    def monotonic(self):
        return self.now

    def sleep(self, seconds):
        self.now += seconds


class EnvironmentTests(unittest.TestCase):
    @patch("scripts.test_env.run", return_value="")
    def test_readiness_retries_socket_timeouts_on_python39(self, _docker):
        backend = fake_backend({"eth_chainId": [socket.timeout("timed out")]})
        clock = FakeClock()
        ready = manifest()
        with stack_reads(backend), patch("scripts.test_env.time", clock):
            wait_ready([], ready, 10)
        backend.assert_any_call(f"{DECODER}/health/ready")
        self.assertEqual(clock.now, 2)
        self.assertEqual(ready["forkBlockHash"], "0xabc")

    @patch("scripts.test_env.run", return_value="")
    def test_readiness_retries_resets_while_the_proxy_starts(self, _docker):
        backend = fake_backend({
            f"{GATEWAY}/health/ready": [
                ConnectionResetError(104, "Connection reset by peer"),
                http.client.RemoteDisconnected("Remote end closed connection without response"),
            ],
        })
        clock = FakeClock()
        ready = manifest()
        with stack_reads(backend), patch("scripts.test_env.time", clock):
            wait_ready([], ready, 10)
        self.assertEqual(clock.now, 4)
        self.assertEqual(ready["forkBlockHash"], "0xabc")

    @patch("scripts.test_env.run", return_value="")
    def test_readiness_timeout_reports_the_last_error(self, _docker):
        refused = [urllib.error.URLError("connection refused")] * 10
        backend = fake_backend({f"{GATEWAY}/health/ready": refused})
        with stack_reads(backend), patch("scripts.test_env.time", FakeClock()):
            with self.assertRaisesRegex(RuntimeError, "after 6s.*URLError.*connection refused"):
                wait_ready([], manifest(), 6)

    @patch("scripts.test_env.run", return_value="")
    def test_readiness_fails_when_the_chain_lacks_the_queue_service_feature(self, _docker):
        backend = fake_backend(features=("DELETE_TX",))
        with stack_reads(backend), patch("scripts.test_env.time", FakeClock()):
            with self.assertRaisesRegex(RuntimeError, "QUEUE_SERVICE"):
                wait_ready([], manifest(), 6)

    @patch("scripts.test_env.run", return_value="")
    def test_readiness_waits_for_the_chain_logo_and_reports_a_missing_one(self, _docker):
        missing = urllib.error.HTTPError(LOGO, 404, "Not Found", {}, None)
        logo = Mock(side_effect=[missing] * 10)
        with patch.multiple("scripts.test_env", read_json=fake_backend(), read_content_type=logo):
            with patch("scripts.test_env.time", FakeClock()):
                with self.assertRaisesRegex(RuntimeError, "after 6s.*HTTPError.*404"):
                    wait_ready([], manifest(), 6)

    @patch("scripts.test_env.run", return_value="")
    def test_readiness_fails_when_the_chain_logo_is_not_an_image(self, _docker):
        backend = fake_backend()
        with stack_reads(backend, logo_type="text/html"), patch("scripts.test_env.time", FakeClock()):
            with self.assertRaisesRegex(RuntimeError, "returned text/html, not an image"):
                wait_ready([], manifest(), 6)

    @patch("scripts.test_env.run", return_value="")
    def test_readiness_fails_when_the_chain_logo_uses_another_port(self, _docker):
        backend = fake_backend(chain_logo=LOGO.replace(":8000", ":8300"))
        with stack_reads(backend), patch("scripts.test_env.time", FakeClock()):
            message = "not served by the stack at localhost:8000; check MEDIA_URL"
            with self.assertRaisesRegex(RuntimeError, message):
                wait_ready([], manifest(), 6)

    def test_occupied_port_fails_before_starting_services(self):
        with socket.socket() as listener:
            listener.bind(("127.0.0.1", 0))
            port = listener.getsockname()[1]
            with self.assertRaisesRegex(RuntimeError, "already in use"):
                check_ports({"rpcUrl": f"http://localhost:{port}"})

    def test_cleanup_cannot_target_normal_infrastructure_project(self):
        for project in ("safe-infrastructure", "default", "../safe-e2e-a", "safe-e2e-a;rm"):
            with self.subTest(project=project), self.assertRaises(ValueError):
                compose_command(project, Path("missing.env"))

    def test_local_env_overrides_image_defaults_without_shell_sourcing(self):
        path = Path(__file__)
        command = compose_command("safe-e2e-test", path)
        self.assertEqual(command.count("--env-file"), 2)
        self.assertLess(command.index(str(path)), command.index("-f"))
        self.assertIn("safe-e2e-test", command)

    def test_project_images_and_flags_load_after_the_pins_and_before_the_local_env_file(self):
        with tempfile.TemporaryDirectory() as directory:
            images = Path(directory) / "safe-e2e-test.images.env"
            images.write_text("CGW_IMAGE=ghcr.io/safe-global/safe-client-gateway:main-1@sha256:a\n")
            flags = Path(directory) / "safe-e2e-test.flags.env"
            flags.write_text("TEST_CHAIN_FEATURES_11155111=BATCHING\n")
            local = Path(__file__)
            with patch("scripts.test_env.images_path", return_value=images), \
                    patch("scripts.test_env.flags_path", return_value=flags):
                command = compose_command("safe-e2e-test", local)
        env_files = [command[index + 1] for index, part in enumerate(command) if part == "--env-file"]
        self.assertEqual(
            [Path(path).name for path in env_files], ["test-images.env", images.name, flags.name, local.name],
        )

    def test_up_pins_the_planned_fork_flags_of_the_mode_with_the_extra_flags_of_the_stack(self):
        environ = {"SAFE_E2E_FORK_FLAGS": json.dumps(PLANNED_FLAGS), "SAFE_E2E_EXTRA_FLAGS": "ALLOWANCE_GUARD,BATCHING"}
        with patch("scripts.test_env.read_production") as read:
            written = written_flags("production+pending", environ)
        self.assertEqual(written, (
            "TEST_CHAIN_FEATURES_1=ALLOWANCE_GUARD,BATCHING\n"
            "TEST_CHAIN_FEATURES_11155111=ALLOWANCE_GUARD,BATCHING,WORKSPACE_TOUR\n"
            "TEST_CHAIN_FEATURES_137=ALLOWANCE_GUARD,BATCHING\n"
        ))
        read.assert_not_called()

    def test_up_refuses_flag_keys_that_could_add_lines_or_interpolate_in_the_env_file(self):
        planned = json.dumps(PLANNED_FLAGS)
        with self.assertRaisesRegex(ValueError, r"SAFE_E2E_EXTRA_FLAGS has flag keys .*'GUARD\\nCGW_IMAGE=x'"):
            written_flags("production", {"SAFE_E2E_FORK_FLAGS": planned, "SAFE_E2E_EXTRA_FLAGS": "GUARD\nCGW_IMAGE=x"})
        injected = {**PLANNED_FLAGS, "production": {**PLANNED_FLAGS["production"], "137": ["${CGW_IMAGE}"]}}
        with self.assertRaisesRegex(ValueError, r"SAFE_E2E_FORK_FLAGS has flag keys .*'\$\{CGW_IMAGE\}'"):
            written_flags("production", {"SAFE_E2E_FORK_FLAGS": json.dumps(injected)})

    def test_up_refuses_planned_flags_that_lack_a_chain_instead_of_seeding_it_all_on(self):
        planned = {"production": {"1": [], "11155111": []}}
        with self.assertRaisesRegex(ValueError, "SAFE_E2E_FORK_FLAGS has no production flags for chain 137"):
            written_flags("production", {"SAFE_E2E_FORK_FLAGS": json.dumps(planned)})

    def test_up_names_safe_e2e_fork_flags_when_it_is_not_a_json_object(self):
        with self.assertRaisesRegex(ValueError, "SAFE_E2E_FORK_FLAGS is not valid JSON"):
            written_flags("production", {"SAFE_E2E_FORK_FLAGS": "production"})
        with self.assertRaisesRegex(ValueError, "SAFE_E2E_FORK_FLAGS is not a JSON object of flag modes"):
            written_flags("production", {"SAFE_E2E_FORK_FLAGS": "[]"})

    def test_up_reads_production_without_planned_flags_and_applies_the_stack_overrides(self):
        production = {"1": set(), "11155111": {"BATCHING", "SECURITY_HUB"}, "137": set()}
        with patch("scripts.test_env.read_production", return_value=production):
            written = written_flags("production", {})
        variables = dict(line.split("=", 1) for line in written.splitlines())
        sepolia = variables["TEST_CHAIN_FEATURES_11155111"].split(",")
        self.assertIn("BATCHING", sepolia)
        self.assertIn("QUEUE_SERVICE", sepolia)
        self.assertNotIn("SECURITY_HUB", sepolia)

    def test_up_with_all_flags_leaves_the_forks_on_the_fixed_list(self):
        with tempfile.TemporaryDirectory() as directory:
            flags = Path(directory) / "safe-e2e-t.flags.env"
            flags.write_text("TEST_CHAIN_FEATURES_11155111=BATCHING\n")
            with patch("scripts.test_env.flags_path", return_value=flags), \
                    patch("scripts.test_env.read_production") as read, redirect_stdout(io.StringIO()):
                write_flags("safe-e2e-t", "all")
            self.assertFalse(flags.exists())
        read.assert_not_called()

    def test_flag_mode_comes_from_safe_e2e_flag_mode_and_defaults_to_the_fixed_list(self):
        with patch.dict(os.environ, {}, clear=True):
            self.assertEqual(parse_args(["up"]).flag_mode, "all")
        with patch.dict(os.environ, {"SAFE_E2E_FLAG_MODE": "production"}, clear=True):
            self.assertEqual(parse_args(["up"]).flag_mode, "production")
        with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
            parse_args(["up", "--flag-mode", "staging"])

    def test_production_flags_cover_sepolia_and_every_optional_fork(self):
        fork_chains = {"11155111"} | {str(chain["chainId"]) for chain in CHAINS.values()}
        self.assertEqual(set(PRODUCTION_CHAINS), fork_chains)

    def test_up_pins_the_resolved_images_for_the_later_commands_of_the_project(self):
        resolved = {"CGW_IMAGE": "ghcr.io/safe-global/safe-client-gateway:main-1@sha256:a"}
        with tempfile.TemporaryDirectory() as directory:
            images = Path(directory) / "safe-e2e-t.images.env"
            errors = io.StringIO()
            with patch("scripts.test_env.images_path", return_value=images), \
                    patch("scripts.test_env.resolve_images", return_value=(resolved, ["TXS moved"])) as resolve, \
                    patch.dict(os.environ, {"GITHUB_ACTIONS": "true"}), \
                    redirect_stdout(io.StringIO()), redirect_stderr(errors):
                write_images("safe-e2e-t", "production")
            self.assertEqual(images.read_text(), f'CGW_IMAGE={resolved["CGW_IMAGE"]}\n')
        resolve.assert_called_once_with("production")
        self.assertEqual(errors.getvalue(), "::warning::TXS moved\n")

    def test_backend_comes_from_safe_e2e_backend_and_defaults_to_staging(self):
        with patch.dict(os.environ, {}, clear=True):
            self.assertEqual(parse_args(["versions"]).backend, "staging")
        with patch.dict(os.environ, {"SAFE_E2E_BACKEND": "production"}, clear=True):
            self.assertEqual(parse_args(["up"]).backend, "production")
        with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
            parse_args(["up", "--backend", "release"])

    def test_public_manifest_omits_upstream_provider_credentials(self):
        services = {
            "fork-rpc": {"environment": {"FORK_BLOCK_NUMBER": "100"}},
            "anvil": {
                "ports": [{"published": "8545"}],
                "command": ["--fork-url", "https://secret.example/key"],
            },
            "nginx": {"ports": [{"published": "8000"}]},
            "ledger-emulator": {"ports": [{"published": "9555"}]},
            "trezor-emulator": {"ports": [{"published": "9556"}, {"published": "21328"}]},
            "txs-init": {"environment": {"FORK_CHAIN_ID": "11155111"}},
        }
        for service in services.values():
            service["image"] = "pinned-image"
        result = public_config({"services": services})
        self.assertNotIn("secret", str(result))
        self.assertEqual(result["gatewayUrl"], GATEWAY)
        self.assertEqual(result["ledgerEmulatorUrl"], "http://localhost:9555")
        self.assertEqual(result["trezorEmulatorUrl"], "http://localhost:9556")
        self.assertEqual(result["trezorBridgeUrl"], "http://localhost:21328")
        self.assertEqual(result["forkBlock"], 100)

    @patch("scripts.test_env.subprocess.run")
    def test_docker_failures_name_the_subcommand_and_redact_providers(self, process):
        lines = ["first-line"] + [f"progress {index}" for index in range(25)]
        lines.append(f"error from {SEPOLIA_PROVIDER}")
        process.return_value = Mock(returncode=1, stderr="\n".join(lines))
        command = compose_command("safe-e2e-test", Path("missing.env")) + ["up", "--detach"]
        with patch.dict(os.environ, {"SEPOLIA_FORK_RPC_URL": SEPOLIA_PROVIDER}):
            with self.assertRaises(RuntimeError) as error:
                run(command)
        message = str(error.exception)
        self.assertIn("docker compose up", message)
        self.assertIn("error from <fork-provider>", message)
        self.assertIn("progress 24", message)
        self.assertNotIn("first-line", message)
        self.assertNotIn(SEPOLIA_PROVIDER, message)

    def test_provider_urls_include_the_local_env_file(self):
        with tempfile.TemporaryDirectory() as directory:
            env_file = Path(directory) / ".env.test"
            env_file.write_text(f"FORK_RPC_URL_POLYGON='{MAINNET_PROVIDER}'\nRPC_PORT=8545\n")
            with patch.dict(os.environ, {}, clear=True):
                self.assertEqual(provider_urls(env_file), [MAINNET_PROVIDER])

    def chain_config(self, fork_url):
        return {"services": {
            "anvil-mainnet": {
                "ports": [{"published": "8547"}],
                "command": ["--fork-url", "http://fork-upstream-mainnet:8546"],
            },
            "fork-upstream-mainnet": {"environment": {"FORK_UPSTREAM_URL": fork_url}},
            "txs-init-mainnet": {"environment": {
                "FORK_CHAIN_ID": "1", "FORK_BLOCK_NUMBER": "26083334", "FORK_BLOCK_HASH": "0xc33d",
            }},
            "nginx": {"ports": [{"published": "8000"}]},
        }}

    def test_chain_manifest_omits_provider_credentials(self):
        chain = chain_public_config(self.chain_config("https://secret.example/key"), "mainnet")
        self.assertNotIn("secret", str(chain))
        self.assertEqual(chain["rpcUrl"], "http://localhost:8547")
        self.assertEqual(chain["transactionServiceUrl"], "http://localhost:8000/txs-mainnet/api")
        self.assertEqual((chain["chainId"], chain["forkBlock"]), (1, 26083334))

    def test_chain_without_provider_url_fails_before_starting(self):
        with self.assertRaisesRegex(ValueError, "FORK_RPC_URL_MAINNET"):
            chain_public_config(self.chain_config(""), "mainnet")

    def test_chain_start_never_reruns_sepolia_jobs(self):
        commands = chain_step_commands(["compose"], "polygon")[:-2]
        services = [command[-1] for command in commands]
        self.assertTrue(all("polygon" in " ".join(command[1:]) for command in commands))
        for command in commands:
            self.assertIn("--no-deps", command)
        one_shot = [command[-1] for command in commands if command[1] == "run"]
        self.assertEqual(
            one_shot,
            ["anvil-init-polygon", "txs-init-polygon", "cfg-chain-polygon", "decoder-chain-polygon"],
        )
        self.assertLess(services.index("anvil-init-polygon"), services.index("txs-init-polygon"))

    def test_chain_start_restarts_queue_service_after_chain_registration(self):
        commands = chain_step_commands(["compose"], "polygon")
        registration = next(i for i, command in enumerate(commands) if "cfg-chain-polygon" in command)
        restart, wait = commands[-2:]
        self.assertGreater(len(commands) - 2, registration)
        self.assertEqual(restart, ["compose", "restart", "queue-web", "queue-worker"])
        self.assertEqual(wait[-3:], ["--wait", "queue-web", "queue-worker"])

    def test_logs_redact_every_fork_provider(self):
        config = {"services": {
            "anvil": {"command": ["--fork-url", "http://fork-upstream:8546"]},
            "fork-upstream": {"environment": {"FORK_UPSTREAM_URL": SEPOLIA_PROVIDER}},
            "fork-upstream-mainnet": {"environment": {"FORK_UPSTREAM_URL": MAINNET_PROVIDER}},
            "fork-upstream-polygon": {"environment": {"FORK_UPSTREAM_URL": ""}},
            "anvil-init-mainnet": {"environment": {}},
        }}
        self.assertEqual(fork_urls(config), [SEPOLIA_PROVIDER, MAINNET_PROVIDER])

    def test_logs_of_selected_services_are_redacted(self):
        config = {"services": {
            "fork-upstream": {"environment": {"FORK_UPSTREAM_URL": SEPOLIA_PROVIDER}},
            "fork-upstream-mainnet": {"environment": {"FORK_UPSTREAM_URL": MAINNET_PROVIDER}},
        }}
        requested = []

        def docker(command, env=None):
            if "config" in command:
                return json.dumps(config)
            requested.append(command[command.index("logs"):])
            return f"cgw-web | {SEPOLIA_PROVIDER} failed\ntxs-web | {MAINNET_PROVIDER} ok\n"

        args = parse_args(["logs", "cgw-web", "txs-web", "--tail", "all", "--project", "safe-e2e-t"])
        output = io.StringIO()
        with patch("scripts.test_env.run", side_effect=docker), redirect_stdout(output):
            show_logs(args)
        self.assertEqual(requested, [["logs", "--no-color", "--tail", "all", "cgw-web", "txs-web"]])
        self.assertEqual(output.getvalue().count("<fork-provider>"), 2)
        self.assertNotIn("example", output.getvalue())

    def test_reset_works_without_a_fork_provider(self):
        calls = []

        def docker(command, env=None):
            calls.append((command, env))
            return ""

        args = parse_args(["reset", "--project", "safe-e2e-unit-test"])
        with patch.dict(os.environ, {}, clear=True), redirect_stdout(io.StringIO()):
            with patch("scripts.test_env.run", side_effect=docker):
                reset(args)
        [(command, env)] = calls
        self.assertEqual(command[-2:], ["down", "--volumes"])
        self.assertTrue(env["SEPOLIA_FORK_RPC_URL"])
        self.assertTrue(env["CGW_IMAGE"])

    def test_reset_removes_the_pinned_images_and_flags_of_the_project(self):
        with tempfile.TemporaryDirectory() as directory:
            images = Path(directory) / "safe-e2e-unit-test.images.env"
            images.write_text("CGW_IMAGE=ghcr.io/safe-global/safe-client-gateway:main-1@sha256:a\n")
            flags = Path(directory) / "safe-e2e-unit-test.flags.env"
            flags.write_text("TEST_CHAIN_FEATURES_11155111=BATCHING\n")
            args = parse_args(["reset", "--project", "safe-e2e-unit-test"])
            with patch("scripts.test_env.images_path", return_value=images), \
                    patch("scripts.test_env.flags_path", return_value=flags), \
                    patch("scripts.test_env.run", return_value="") as docker, \
                    patch.dict(os.environ, {}, clear=True), redirect_stdout(io.StringIO()):
                reset(args)
            self.assertFalse(images.exists())
            self.assertFalse(flags.exists())
        # Compose reads the pinned images from the file, so no placeholder may override them.
        self.assertNotIn("CGW_IMAGE", docker.call_args.kwargs["env"])

    def test_seeds_the_committed_fork_cache_without_replacing_extended_files(self):
        with tempfile.TemporaryDirectory() as committed, tempfile.TemporaryDirectory() as cache:
            committed, cache = Path(committed), Path(cache)
            for chain, content in (("sepolia", b"committed sepolia"), ("mainnet", b"committed mainnet")):
                (committed / chain / "100").mkdir(parents=True)
                (committed / chain / "100" / "storage-ab.json").write_bytes(content)
            (cache / "mainnet" / "100").mkdir(parents=True)
            (cache / "mainnet" / "100" / "storage-ab.json").write_bytes(b"extended by a run")
            seed_fork_cache(cache, committed)
            sepolia = cache / "sepolia" / "100" / "storage-ab.json"
            self.assertEqual(sepolia.read_bytes(), b"committed sepolia")
            mainnet = cache / "mainnet" / "100" / "storage-ab.json"
            self.assertEqual(mainnet.read_bytes(), b"extended by a run")
            for path in (cache, cache / "sepolia", cache / "sepolia" / "100"):
                self.assertEqual(path.stat().st_mode & 0o777, 0o777)
            self.assertEqual(sepolia.stat().st_mode & 0o666, 0o666)

    def test_seeding_without_a_committed_cache_does_nothing(self):
        with tempfile.TemporaryDirectory() as empty, tempfile.TemporaryDirectory() as cache:
            seed_fork_cache(Path(cache), Path(empty) / "missing")
            self.assertEqual(list(Path(cache).iterdir()), [])

    def test_chain_reset_preserves_other_databases_caches_and_event_broker(self):
        commands = chain_storage_reset_commands(["compose"], "polygon")
        self.assertEqual(commands[0][-1], "txs_polygon")
        self.assertEqual(commands[1][-1], "txs_polygon")
        self.assertEqual(commands[2][-3:], ["-n", "5", "FLUSHDB"])
        self.assertTrue(all("txs-polygon" in command for command in commands[3:]))
        self.assertFalse(any("FLUSHALL" in command or "down" in command for command in commands))
        with self.assertRaises(ValueError):
            chain_storage_reset_commands(["compose"], "sepolia")

    def test_device_start_waits_for_the_healthcheck_and_records_the_device(self):
        with tempfile.TemporaryDirectory() as directory:
            state = Path(directory) / "stack.json"
            state.write_text(json.dumps({"devices": ["ledger"]}))
            commands = []
            with patch("scripts.test_env.run", side_effect=lambda command: commands.append(command)), \
                    redirect_stdout(io.StringIO()):
                device_up(["compose"], "trezor", state, 120)
            self.assertEqual(commands, [[
                "compose", "up", "--detach", "--no-deps", "--wait", "--wait-timeout", "120", "trezor-emulator",
            ]])
            self.assertEqual(json.loads(state.read_text())["devices"], ["ledger", "trezor"])

    def test_unhealthy_device_fails_with_its_logs_command_and_stays_unrecorded(self):
        with tempfile.TemporaryDirectory() as directory:
            state = Path(directory) / "stack.json"
            state.write_text("{}")
            failure = RuntimeError("`docker compose up` failed")
            with patch("scripts.test_env.run", side_effect=failure), redirect_stdout(io.StringIO()):
                with self.assertRaisesRegex(RuntimeError, "trezor emulator is not healthy.*logs trezor-emulator"):
                    device_up(["compose"], "trezor", state, 120)
            self.assertEqual(json.loads(state.read_text()), {})

    def test_device_start_needs_a_running_stack(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch("scripts.test_env.run") as docker:
                with self.assertRaisesRegex(RuntimeError, "Start the Sepolia stack"):
                    device_up(["compose"], "ledger", Path(directory) / "missing.json", 120)
            docker.assert_not_called()

    def test_device_option_supports_only_up_without_a_chain(self):
        self.assertEqual(parse_args(["up", "--device", "trezor"]).device, "trezor")
        for argv in (["reset", "--device", "trezor"], ["up", "--device", "trezor", "--chain", "mainnet"]):
            with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                parse_args(argv)

    def test_manifest_has_the_device_urls_but_up_starts_no_device(self):
        services = {
            "fork-rpc": {"environment": {"FORK_BLOCK_NUMBER": "100"}},
            "anvil": {"ports": [{"published": "8545"}]},
            "nginx": {"ports": [{"published": "8000"}]},
            "ledger-emulator": {"ports": [{"published": "9555"}]},
            "trezor-emulator": {"ports": [{"published": "9556"}, {"published": "21328"}]},
            "txs-init": {"environment": {"FORK_CHAIN_ID": "11155111"}},
        }
        for service in services.values():
            service["image"] = "pinned-image"
        configs = []

        def docker(command):
            configs.append(command)
            return json.dumps({"services": services})

        with patch("scripts.test_env.run", side_effect=docker):
            compose, manifest = load_manifest(parse_args(["up", "--project", "safe-e2e-unit-test"]))
        self.assertEqual(profiles(configs[0]), ["ledger", "trezor"])
        self.assertEqual(profiles(compose), [])
        self.assertEqual(manifest["trezorEmulatorUrl"], "http://localhost:9556")

    def test_teardown_covers_every_optional_fork_and_device(self):
        commands = []
        args = parse_args(["reset", "--project", "safe-e2e-unit-test"])
        with patch("scripts.test_env.run", side_effect=lambda command, env=None: commands.append(command)), \
                redirect_stdout(io.StringIO()):
            reset(args)
        self.assertEqual(profiles(commands[0]), ["mainnet", "polygon", "ledger", "trezor"])


def profiles(command):
    return [command[index + 1] for index, part in enumerate(command) if part == "--profile"]


if __name__ == "__main__":
    unittest.main()
