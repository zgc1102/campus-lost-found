#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Run the publication moderation regression set against the live precheck API.

Example:
    python tests/run_moderation_eval.py --limit 12
    python tests/run_moderation_eval.py --all --sleep 6
"""
import argparse
import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
CASES = HERE / "moderation_cases.json"


def post(url, payload, owner):
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        headers={"Content-Type": "application/json", "X-Owner": owner},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=90) as resp:
        return json.loads(resp.read().decode("utf-8"))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default="https://shiguangli.work/api/precheck")
    ap.add_argument("--limit", type=int, default=12)
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--sleep", type=float, default=8.0)
    ap.add_argument("--owner", default="u_mod_eval_20261227")
    args = ap.parse_args()
    rows = json.loads(CASES.read_text(encoding="utf-8"))["cases"]
    if not args.all:
        rows = rows[:args.limit]
    passed = failed = errors = 0
    results = []
    for i, row in enumerate(rows, 1):
        payload = {
            "type": "found",
            "cat": "other",
            "title": row["title"],
            "desc": row["desc"],
            "place": "图书馆",
        }
        got = ""
        detail = ""
        try:
            data = None
            for attempt in range(4):
                try:
                    data = post(args.base, payload, args.owner)
                    break
                except urllib.error.HTTPError as exc:
                    if exc.code == 429 and attempt < 3:
                        time.sleep(12)
                        continue
                    raise
            ai = (data or {}).get("ai") or {}
            got = str(ai.get("decision") or "")
            detail = str(ai.get("reason") or "")
        except Exception as exc:
            errors += 1
            got = "error"
            detail = str(exc)[:120]
        ok = got == row["expect"]
        if ok:
            passed += 1
        else:
            failed += 1
        results.append({
            "id": row["id"],
            "title": row["title"],
            "expect": row["expect"],
            "got": got,
            "ok": ok,
            "reason": detail,
        })
        print("%s %-16s expect=%-7s got=%-7s %s" % (
            "OK " if ok else "BAD", row["id"], row["expect"], got, detail[:80]))
        if i < len(rows):
            time.sleep(max(0, args.sleep))
    print(json.dumps({"passed": passed, "failed": failed, "errors": errors, "total": len(rows)}, ensure_ascii=False))
    print(json.dumps(results, ensure_ascii=False, indent=2))
    return 0 if failed == 0 and errors == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
