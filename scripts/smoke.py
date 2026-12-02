import argparse
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys


def main():
    parser = argparse.ArgumentParser(description="Run the Podman HTTP smoke test.")
    parser.add_argument("--port", type=int, default=18082)
    parser.add_argument("--project", default="ki-projekt-smoke")
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error("--port must be between 1 and 65535")
    if not re.fullmatch(r"[a-z0-9][a-z0-9_-]*", args.project):
        parser.error("--project must be a valid Compose project name")

    podman = shutil.which("podman")
    if podman is None:
        sys.exit("Podman ist in dieser Sitzung nicht als Befehl erreichbar.")
    root = Path(__file__).resolve().parents[1]
    if subprocess.run([podman, "info"], cwd=root, stdout=subprocess.DEVNULL).returncode:
        sys.exit("Die Podman Machine ist nicht erreichbar.")

    environment = {**os.environ, "APP_PORT": str(args.port)}
    compose = [podman, "compose", "-p", args.project]
    try:
        try:
            subprocess.run([*compose, "up", "-d", "--build"], cwd=root, env=environment, check=True)
            response = subprocess.check_output(
                [
                    "curl.exe", "--fail", "--silent", "--show-error", "--retry", "5",
                    "--retry-connrefused", f"http://127.0.0.1:{args.port}/",
                ],
                text=True,
            )
            if response.strip() != "podman-ready":
                sys.exit("Die HTTP-Antwort entspricht nicht dem erwarteten Wert podman-ready.")
        finally:
            result = subprocess.run([*compose, "down"], cwd=root, env=environment)
            if result.returncode:
                print(f"Compose-Projekt {args.project} konnte nicht abgebaut werden.", file=sys.stderr)
    except (OSError, subprocess.CalledProcessError) as error:
        sys.exit(f"Der Funktionstest ist fehlgeschlagen: {error}")
    if result.returncode:
        return result.returncode

    print("HTTP-Test bestanden.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
