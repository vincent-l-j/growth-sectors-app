"""Generate the two narrative blurbs per sector ONCE, at build time.

Why this is a script and not a fetch() in the page
--------------------------------------------------
The mockup called the Anthropic API from the browser and returned
"invalid x-api-key" on every card. That is not a key problem, it is an
architecture problem, and it does not have a fix that survives publication:

  * a public site cannot hold an API key. Anything the browser can read, a
    visitor can read.
  * routing through your own proxy fixes the key leak and replaces it with an
    open bill — every page view of every card costs money, and a scraper
    costs a lot of money.
  * the text would differ between two people looking at the same sector on
    the same day, on a site whose entire purpose is a stable reference.
  * nobody can review 180 blurbs that do not exist until someone loads them.

So: generate once, read the output, commit it, ship static files.

Usage
-----
    export ANTHROPIC_API_KEY=sk-ant-...
    python scripts/generate_ai_analysis.py                # all 90 sectors
    python scripts/generate_ai_analysis.py --limit 5      # cheap dry run
    python scripts/generate_ai_analysis.py --only critical-minerals-green-metals
    python scripts/build_analysis.py                      # fold into analysis.js

Output goes to content/ai_analysis.json with reviewed=false on every block.
Flip reviewed to true by hand as blocks are checked; the site labels
unreviewed text differently.
"""
import argparse
import json
import os
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "content" / "ai_analysis.json"
MODEL = "claude-sonnet-4-6"
API = "https://api.anthropic.com/v1/messages"

SYSTEM = """You are writing short analytical notes for a public dashboard of Australian \
growth sectors. A policy analyst or an investor is the reader.

Hard rules:
- Use ONLY the scores and metadata given in the user message. Do not introduce any \
Australian statistic, dollar figure, company, program or policy that is not in that message.
- You may use general world knowledge about what the research field is and where the \
international market for it is heading. Keep such claims general and hedged; never state a \
specific market size, growth rate, or Australian market share.
- Scores are normalised 0-1 within this set of 81 scored sectors. A raw decimal means nothing \
on its own; always reason from the quintile position given to you, not the decimal.
- No hype. No "poised to", "rapidly growing", "game-changing", "unlock". No rhetorical \
questions. No opening restatement of the sector name.
- If the data is thin or flagged, say so plainly instead of writing around it.
- Australian English. Plain sentences. Present tense.

Return ONLY a JSON object, no markdown fence, no preamble:
{"capability": "...", "market": "..."}

capability: 60-90 words. What the four supply-side pillar scores say about this sector's \
position — where it is strong, where it is weak, and what the gap between pillars implies. \
This is a reading of the numbers, so it must be specific to these numbers.

market: 60-90 words. What the demand picture ahead looks like for this field \
internationally, and what the three-flag classification implies about whether Australia is \
positioned to serve it. General on the field, specific on the flags."""


def load_data():
    return json.loads((ROOT / "src" / "data" / "opportunities.json").read_text())


def prompt_for(c, data):
    bands = data["bands"]

    def line(key, label):
        s = c["scores"][key]
        if s["value"] is None:
            return f"- {label}: not scored"
        return (f"- {label}: {s['value']:.2f}, band '{bands[s['band']]}' "
                f"(rank {s['rank']} of {data['counts'][key]})")

    lines = [
        f"Sector: {c['name']}",
        f"Level: {c['level']}",
        f"What it covers: {c['definition'] or '(no definition supplied)'}",
    ]
    if c["rank"]:
        lines.append(f"Emergence rank: {c['rank']} of {data['counts']['emergence']} scored rows")
    lines.append(line("emergence", "Sector emergence score (the mean of the four pillars, "
                                   "computed by the site, not published)"))
    lines.append("Pillars:")
    lines += [line(p["key"], p["label"]) for p in data["pillars"]]
    lines.append(line("demand", data["demand"]["label"]))
    f = c["flags"] or {}
    if f:
        lines.append(
            f"Three-flag screen of the underlying capability: {f['code']} — research "
            f"emerging: {'yes' if f['research'] else 'no'}; industrial/IP capability "
            f"present: {'yes' if f['capability'] else 'no'}; global demand signal: "
            f"{'yes' if f['demand'] else 'no'}. Named '{c['archetype']['name']}'."
        )
    if c["sectors"]:
        lines.append("Major sector: " + ", ".join(c["sectors"]))
    if c["size"]:
        sd = data["sizeDefs"].get(c["size"].replace("\u2020", ""), {})
        dag = " (band inferred by the workbook, not sized in the original report)" \
            if "\u2020" in c["size"] else ""
        lines.append(f"Size of prize: {c['size']} — {sd.get('turnover', 'unknown')}{dag}")
    if c["domains"]:
        lines.append("Constituent domains: " + "; ".join(c["domains"]))
    if c["subdomains"]:
        lines.append("Constituent research clusters: " + "; ".join(
            f"{s['name']} (published rank {s['publishedRank']})" for s in c["subdomains"][:8]
        ))
    if c["themes"]:
        lines.append("Cross-cutting themes: " + ", ".join(c["themes"]))
    caveats = []
    if c["level"] == "opportunity":
        caveats.append("pillar scores are the maximum across the grouped domains, so they read "
                       "higher than any single domain would")
    if c["level"] == "wider":
        caveats.append("outside the 87-domain taxonomy: no pillar scores and no size band")
    if c["scores"]["emergence"]["value"] is not None:
        caveats.append("the emergence score is this site's own mean of the four pillars; the "
                       "source publishes no composite at this level")
    unscored = [p["label"] for p in data["pillars"] if c["scores"][p["key"]]["value"] is None]
    if unscored:
        caveats.append("no score published for " + ", ".join(unscored))
    if caveats:
        lines.append("Caveats that must be reflected: " + "; ".join(caveats))
    return "\n".join(lines)


def call(key, text, retries=4):
    body = json.dumps({
        "model": MODEL,
        "max_tokens": 700,
        "system": SYSTEM,
        "messages": [{"role": "user", "content": text}],
    }).encode()
    req = urllib.request.Request(API, data=body, headers={
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
    })
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                payload = json.load(r)
            out = "".join(b.get("text", "") for b in payload.get("content", [])
                          if b.get("type") == "text").strip()
            out = out.removeprefix("```json").removeprefix("```").removesuffix("```").strip()
            parsed = json.loads(out)
            if not parsed.get("capability") or not parsed.get("market"):
                raise ValueError("missing key in model output")
            return parsed
        except Exception as e:  # noqa: BLE001
            wait = 2 ** attempt
            print(f"    retry {attempt + 1}/{retries} after {e} (waiting {wait}s)",
                  file=sys.stderr)
            time.sleep(wait)
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit", type=int, default=0, help="stop after N sectors")
    ap.add_argument("--only", action="append", default=[], help="unit id (repeatable)")
    ap.add_argument("--force", action="store_true", help="regenerate blocks that already exist")
    args = ap.parse_args()

    key = os.environ.get("ANTHROPIC_API_KEY")
    if not key:
        sys.exit("Set ANTHROPIC_API_KEY first. This script never runs in the browser, so the "
                 "key stays on your machine.")

    data = load_data()
    existing = json.loads(OUT.read_text()) if OUT.exists() else {}

    targets = [c for c in data["units"]
               if (not args.only or c["id"] in args.only)
               and (args.force or c["id"] not in existing)]
    if args.limit:
        targets = targets[:args.limit]

    print(f"{len(targets)} sectors to generate ({len(existing)} already done)")
    done = 0
    for c in targets:
        print(f"[{done + 1}/{len(targets)}] {c['name']}")
        res = call(key, prompt_for(c, data))
        if res is None:
            print("    FAILED — leaving the derived text in place for this sector")
            continue
        existing[c["id"]] = {
            "capability": {"text": res["capability"].strip(), "reviewed": False},
            "market": {"text": res["market"].strip(), "reviewed": False},
            "model": MODEL,
            "generated": time.strftime("%Y-%m-%d"),
        }
        OUT.parent.mkdir(parents=True, exist_ok=True)
        OUT.write_text(json.dumps(existing, indent=1, ensure_ascii=False))
        done += 1

    print(f"\nwrote {OUT} — {done} generated, {len(existing)} total.")
    print("Read them. Then run: python scripts/build_analysis.py")


if __name__ == "__main__":
    main()
