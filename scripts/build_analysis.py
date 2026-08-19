"""Build src/data/analysis.json — the two per-unit narrative blurbs.

Two sources are supported and the site labels them differently:

  source "derived"  – written here, purely by reading the numbers. Deterministic,
                      free, reviewable, and cannot invent a fact that is not in
                      the workbook. This is what ships by default.
  source "ai"       – written by generate_ai_analysis.py against the Anthropic
                      API, run once at build time, output committed to the repo
                      and reviewed before publishing.

Either way the text is pre-generated and the site never labels it as a live
model call. There is deliberately no runtime API call. See README.

Run:  npm run data:build   (or: python scripts/build_analysis.py)
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "src" / "data"
OUT = DATA / "analysis.json"


def load_data():
    return json.loads((DATA / "opportunities.json").read_text())


BANDW = ["very weak", "weak", "moderate", "strong", "very strong"]
QUINTILE = ["bottom quintile", "second quintile", "middle quintile",
            "fourth quintile", "top quintile"]
TURNOVER = {"S": "under A$1bn", "M": "about A$1-5bn", "L": "about A$5-15bn",
            "XL": "above A$15bn", "L→XL": "straddling A$5-15bn and A$15bn+"}


def ordinal_band(b):
    return BANDW[b] if b is not None else "unscored"


def or_list(items):
    """"a", "a or b", "a, b or c" — four items joined by "or" four times reads badly."""
    if len(items) <= 1:
        return "".join(items)
    return f"{', '.join(items[:-1])} or {items[-1]}"


def capability_blurb(u, labels, scored):
    s = u["scores"]
    parts = []

    if u["level"] == "wider":
        parts.append(
            "The source names this as a growth area but leaves it outside the 87-domain "
            "taxonomy, so it carries no pillar scores and cannot be ranked against the rest "
            "of the set. Everything below is structural, not scored."
        )
    else:
        rank, n = u["rank"], scored
        if rank is None:
            parts.append("No emergence score could be computed for this row.")
        elif rank <= max(1, round(n * 0.15)):
            parts.append(f"Ranked {rank} of {n} on the emergence score — top 15%.")
        elif rank <= n / 3:
            parts.append(f"Ranked {rank} of {n} — top third.")
        elif rank <= n * 2 / 3:
            parts.append(f"Ranked {rank} of {n} — middle of the field.")
        else:
            parts.append(f"Ranked {rank} of {n} — bottom third.")

        got = {k: s[k]["value"] for k in labels if s[k]["value"] is not None}
        if got:
            hi = max(got, key=got.get)
            lo = min(got, key=got.get)
            tail = (
                f", though that is still {ordinal_band(s[lo]['band'])} relative to the set."
                if (s[lo]["band"] or 0) >= 3
                else f" ({ordinal_band(s[lo]['band'])})."
            )
            parts.append(
                f"Its strongest pillar is {labels[hi]} at {got[hi]:.2f}, which is "
                f"{ordinal_band(s[hi]['band'])} relative to the rest of the set — note that "
                f"these scores are already normalised, so read the position, not the decimal. "
                f"Its weakest is {labels[lo]} at {got[lo]:.2f}{tail}"
            )

        missing = [labels[k] for k in labels if s[k]["value"] is None]
        if missing:
            parts.append(
                "No score is published for " + or_list(missing) + ", so the emergence "
                "score is the mean of the pillars that do carry one."
            )

        # The gap that matters most in this dataset: research that does not become IP.
        rb, ib = s["research"]["band"], s["invention"]["band"]
        if rb is not None and ib is not None:
            if rb >= 3 and ib <= 1:
                parts.append(
                    "Research is emerging faster than it is being converted into protectable "
                    "IP. That gap is where value leaks to whoever commercialises first."
                )
            elif ib >= 3 and rb <= 1:
                parts.append(
                    "Patent activity outruns research emergence, which usually means the IP is "
                    "being generated against an established rather than a growing knowledge base."
                )

        cb, indb = s["complexity"]["band"], s["industry"]["band"]
        if cb is not None and indb is not None and cb >= 3 and indb <= 1:
            parts.append(
                "Competitiveness is high but industrial alignment is not — the capability is "
                "sophisticated and Australian industry is not currently organised to use it."
            )

    if u["subdomains"]:
        n_sub, n_dom = len(u["subdomains"]), len(u["domains"])
        best = u["subdomains"][0]
        parts.append(
            f"Built from {n_dom} domain{'s' if n_dom != 1 else ''} and {n_sub} research "
            f"cluster{'s' if n_sub != 1 else ''}, the highest-placed being "
            f"{best['name']} at {best['publishedRank']} on the source's own 1-146 ranking."
        )

    return " ".join(parts)


def market_blurb(u, demand_n):
    s = u["scores"]
    parts = []

    d = s["demand"]["value"]
    if d is None:
        parts.append("No global demand score is published at this level.")
    else:
        db = s["demand"]["band"]
        where = QUINTILE[db]
        if db >= 4:
            parts.append(
                f"Global demand scores {d:.2f}, the {where} of the {demand_n} scored rows. "
                "Demand is not the binding constraint here."
            )
        elif db == 3:
            parts.append(f"Global demand scores {d:.2f}, the {where} of {demand_n} scored rows "
                         "— above the median but not a standout.")
        elif db == 2:
            parts.append(f"Global demand scores {d:.2f}, the {where} of {demand_n} scored rows. "
                         "The pull exists but is not decisive on its own.")
        else:
            parts.append(f"Global demand scores {d:.2f}, the {where} of {demand_n} scored rows. "
                         "Any case here has to rest on something other than market pull.")

    if u["flags"]:
        parts.append(
            f"The source classifies the underlying capability {u['flags']['code']} on its "
            f"three-flag screen. {u['archetype']['text']}"
        )

    if u["size"]:
        base = u["size"].replace("†", "")
        band = TURNOVER.get(base)
        if band:
            note = (" This band was inferred by the workbook rather than sized in the original "
                    "report." if "†" in u["size"] else "")
            parts.append(
                f"Indicative annual Australian turnover at a ten-year horizon: {band}.{note}"
            )
    if u["priority"]:
        parts.append("The source places this in its priority cohort.")

    if u["level"] == "opportunity":
        parts.append("Pillar scores here are the maximum across the grouped domains, so they "
                     "read higher than any single domain would on its own.")
    elif u["level"] == "wider":
        parts.append("With no pillar scores and no size band, this row is a pointer to a market "
                     "the source thought worth naming, not a scored candidate.")

    return " ".join(parts)


def main():
    data = load_data()
    labels = {p["key"]: p["label"].lower() for p in data["pillars"]}
    scored = data["counts"]["emergence"]
    demand_n = data["counts"]["demand"]

    out = {}
    for u in data["units"]:
        out[u["id"]] = {
            "capability": {"source": "derived", "text": capability_blurb(u, labels, scored)},
            "market": {"source": "derived", "text": market_blurb(u, demand_n)},
        }

    # Preserve any AI-generated text already produced and reviewed.
    ai_path = ROOT / "content" / "ai_analysis.json"
    kept = 0
    if ai_path.exists():
        ai = json.loads(ai_path.read_text())
        for uid, blocks in ai.items():
            if uid in out:
                for k in ("capability", "market"):
                    if blocks.get(k, {}).get("text"):
                        out[uid][k] = {"source": "ai", "text": blocks[k]["text"],
                                       "reviewed": blocks[k].get("reviewed", False)}
                        kept += 1

    OUT.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    print(f"wrote {OUT} ({OUT.stat().st_size/1024:.0f} KB, {len(out)} units) "
          f"— {kept} AI blocks carried over")


if __name__ == "__main__":
    sys.exit(main())
