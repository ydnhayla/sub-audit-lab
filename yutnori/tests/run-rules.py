#!/usr/bin/env python3
"""Run tests/rules-tests.js against assets/js/rules.js with quickjs.

No npm, no node: the engine is ES module syntax, so the only thing this runner
does is strip the `export ` keywords and hand the symbols to the suite.
"""
import pathlib
import re
import sys

import quickjs

ROOT = pathlib.Path(__file__).resolve().parent.parent
RULES = ROOT / "assets/js/rules.js"
TESTS = ROOT / "tests/rules-tests.js"

EXPORTS = [
    "HOME", "YARD", "EXIT", "CENTER", "OUTER_COUNT", "CORNERS",
    "START_CORNER", "MO", "DWIT_MO", "JII_MO", "NODES", "SHORTCUT_ENTRY",
    "THROWS", "DEFAULT_RULES", "outer", "isOuter", "outerIndex", "cornerIndex",
    "advance", "retreat", "walk", "createState", "cloneState", "currentPlayer",
    "yardPieces", "homeCount", "boardUnits", "hasWon", "makeRandom",
    "rollSticks", "rollSticksDetailed", "throwResult", "doThrowKey", "simulateMove", "legalMoves", "allLegalMoves",
    "applyMove", "advancePhase", "doThrow", "discardResult",
    "discardUselessResults", "distanceToHome",
]


def main() -> int:
    source = RULES.read_text(encoding="utf-8")
    source = re.sub(r"^export (const|function|let|var|class) ", r"\1 ", source, flags=re.M)
    source = re.sub(r"^export \{[^}]*\};?$", "", source, flags=re.M)

    ctx = quickjs.Context()
    written = []
    ctx.add_callable("__log", lambda s: written.append(s))
    ctx.eval("var console = { log: function (s) { __log(String(s)); } };")
    ctx.eval(source)
    ctx.eval(TESTS.read_text(encoding="utf-8"))

    namespace = "var R = {" + ", ".join(f"{name}: {name}" for name in EXPORTS) + "};"
    ctx.eval(namespace)
    ctx.eval("var __results = YutTests.run(R);")
    count = ctx.eval("__results.length")

    failures = 0
    for i in range(int(count)):
        entry = ctx.eval(f"JSON.stringify(__results[{i}])")
        import json

        row = json.loads(entry)
        if row["ok"]:
            print(f"  ok   {row['name']}")
        else:
            failures += 1
            print(f"  FAIL {row['name']} :: {row.get('message', '')}")

    print(f"\n{int(count) - failures}/{int(count)} passed")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
