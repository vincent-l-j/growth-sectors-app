"""Fail if the committed JSON no longer matches what the builders produce.

The generated data is committed so that `npm ci && npm run build` works without
Python, pandas or the workbook. That convenience is only safe if something
notices when the two drift apart — for example when someone edits
content_seed.py and forgets to rebuild, or hand-patches opportunities.json.

Run:  npm run data:check
"""

import json
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TARGETS = ["src/data/opportunities.json", "src/data/analysis.json"]
# Regenerated on every run, so it is never evidence of a real change.
VOLATILE = {"generated"}


def normalise(path: Path) -> str:
    obj = json.loads(path.read_text())
    if isinstance(obj, dict):
        for k in VOLATILE:
            obj.pop(k, None)
    return json.dumps(obj, sort_keys=True, indent=1, ensure_ascii=False)


def main() -> int:
    before = {t: normalise(ROOT / t) for t in TARGETS if (ROOT / t).exists()}
    if len(before) != len(TARGETS):
        print("Generated data is missing. Run: npm run data:build", file=sys.stderr)
        return 1

    with tempfile.TemporaryDirectory() as tmp:
        backups = {}
        for t in TARGETS:
            backups[t] = (ROOT / t).read_bytes()
            (Path(tmp) / Path(t).name).write_bytes(backups[t])

        try:
            for script in ("build_data.py", "build_analysis.py"):
                r = subprocess.run(
                    [sys.executable, str(ROOT / "scripts" / script)],
                    capture_output=True, text=True,
                )
                if r.returncode != 0:
                    print(r.stdout + r.stderr, file=sys.stderr)
                    return r.returncode
            after = {t: normalise(ROOT / t) for t in TARGETS}
        finally:
            # Never leave a dirty tree behind, whatever happened above.
            for t, blob in backups.items():
                (ROOT / t).write_bytes(blob)

    stale = [t for t in TARGETS if before[t] != after[t]]
    if stale:
        print(
            "Generated data is out of date:\n  "
            + "\n  ".join(stale)
            + "\n\nRun `npm run data:build` and commit the result.",
            file=sys.stderr,
        )
        return 1

    print("Generated data matches the workbook.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
