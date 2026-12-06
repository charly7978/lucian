#!/usr/bin/env python3
"""Attach the caller line the graph already numbered.

The installed `mobioos-mixer code callers` and `code callees` commands do this
when `--format decision` and `--read-local` are set. This wrapper remains for
the same packet on stdin. It does not call the network and does not rewrite
non-Mixer stdout.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path


def annotate_packet():
    try:
        from mixer_core.call_site_lines import annotate_packet as apply
        return apply
    except ImportError:
        pass
    for parent in Path(__file__).resolve().parents:
        src = parent / "packages" / "core" / "src"
        if (src / "mixer_core").is_dir():
            sys.path.insert(0, str(src))
            from mixer_core.call_site_lines import annotate_packet as apply
            return apply
    raise SystemExit("mobioos-mixer is not installed")


def main() -> None:
    raw = sys.stdin.read()
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        sys.stdout.write(raw)
        return
    annotated = annotate_packet()(data, Path.cwd().resolve())
    if annotated is None:
        sys.stdout.write(raw)
        return
    json.dump(annotated, sys.stdout, separators=(",", ":"))
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
