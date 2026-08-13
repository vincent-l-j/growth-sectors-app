"""Build src/data/analysis.json — the two per-cluster narrative blurbs.

Two sources are supported and the site labels them differently:

  source "derived"  – written here, purely by reading the numbers. Deterministic,
                      free, reviewable, and cannot invent a fact that is not in
                      the workbook. This is what ships by default.
  source "ai"       – written by generate_ai_analysis.py against the Anthropic
                      API, run once at build time, output committed to the repo
                      and reviewed before publishing.

There is deliberately no runtime API call. See README.

Run:  npm run data:build   (or: python scripts/build_analysis.py)
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "src" / "data"
OUT = DATA / "analysis.json"


def load_data():
    return json.loads((DATA / "clusters.json").read_text())


BANDW = ["very weak", "weak", "moderate", "strong", "very strong"]
LABELS = {"research": "research foundations", "invention": "commercial translation",
          "industry": "industrial alignment", "complexity": "economic complexity",
          "demand": "global demand"}


def ordinal_band(b):
    return BANDW[b] if b is not None else "unscored"


def capability_blurb(c, n):
    s = c["scores"]
    got = {k: s[k]["value"] for k in LABELS if s[k]["value"] is not None}
    parts = []

    rank = c["rank"]
    if rank <= 15:
        parts.append(f"Ranked {rank} of {n} on the composite — top of the field.")
    elif rank <= n * 0.25:
        parts.append(f"Ranked {rank} of {n} — upper quartile.")
    elif rank <= n * 0.6:
        parts.append(f"Ranked {rank} of {n} — mid-field.")
    else:
        parts.append(f"Ranked {rank} of {n} — lower part of the field.")

    if got:
        hi = max(got, key=got.get)
        lo = min(got, key=got.get)
        parts.append(
            f"Its strongest pillar is {LABELS[hi]} at {got[hi]:.2f}, which is "
            f"{ordinal_band(s[hi]['band'])} relative to the rest of the set — note that these "
            f"scores are already normalised, so read the position, not the decimal. Its weakest "
            f"is {LABELS[lo]} at {got[lo]:.2f}"
            + (f", though that is still {ordinal_band(s[lo]['band'])} relative to the set."
               if (s[lo]['band'] or 0) >= 3
               else f" ({ordinal_band(s[lo]['band'])}).")
        )

    # The gap that matters most in this dataset: research that does not become IP.
    r, i = s["research"]["value"], s["invention"]["value"]
    if r is not None and i is not None:
        if s["research"]["band"] is not None and s["invention"]["band"] is not None:
            if s["research"]["band"] >= 3 and s["invention"]["band"] <= 1:
                parts.append(
                    "Research is emerging faster than it is being converted into protectable IP. "
                    "That gap is where value leaks to whoever commercialises first."
                )
            elif s["invention"]["band"] >= 3 and s["research"]["band"] <= 1:
                parts.append(
                    "Patent activity outruns research emergence, which usually means the IP is "
                    "being generated against an established rather than a growing knowledge base."
                )

    ind, cx = s["industry"]["value"], s["complexity"]["value"]
    if ind is not None and cx is not None and s["complexity"]["band"] is not None:
        if s["complexity"]["band"] >= 3 and s["industry"]["band"] is not None and s["industry"]["band"] <= 1:
            parts.append(
                "Economic complexity is high but industrial alignment is not — the capability is "
                "sophisticated and Australian industry is not currently organised to use it."
            )

    if c["scores"]["attractiveness"]["value"] is None:
        parts.append(
            "No composite score is published for this cluster in the source, so its rank is not "
            "backed by the same calculation as the others. Treat the position as indicative."
        )
    if c["dataNote"]:
        parts.append("The source flags a column-alignment problem in this row; verify before use.")
    if not c["inDomainTaxonomy"]:
        parts.append(
            "This cluster sits outside the 87-domain taxonomy, so it carries no sector "
            "classification or size-of-prize band."
        )

    return " ".join(parts)


def market_blurb(c):
    s = c["scores"]
    f = c["flags"]
    parts = []

    d = s["demand"]["value"]
    if d is None:
        parts.append("No global demand score is published for this cluster.")
    else:
        db = s["demand"]["band"]
        where = ["bottom quintile", "second quintile", "middle quintile",
                 "fourth quintile", "top quintile"][db]
        if db >= 4:
            parts.append(
                f"Global demand scores {d:.2f}, the {where} of the 136 clusters that carry a "
                "demand score. Demand is not the binding constraint here."
            )
        elif db == 3:
            parts.append(f"Global demand scores {d:.2f}, the {where} of 136 scored clusters — "
                         "above the median but not a standout.")
        elif db == 2:
            parts.append(f"Global demand scores {d:.2f}, the {where} of 136 scored clusters. "
                         "The pull exists but is not decisive on its own.")
        else:
            parts.append(f"Global demand scores {d:.2f}, the {where} of 136 scored clusters. "
                         "Any case here has to rest on something other than market pull.")

    arch = c["archetype"]
    parts.append("The source classifies this cluster " + c["flags"]["code"] +
                 " on its three-flag screen. " + arch["text"])

    if c["size"]:
        base = c["size"].replace("\u2020", "")
        dagger = "\u2020" in c["size"]
        band = {"S": "under A$1bn", "M": "about A$1-5bn", "L": "about A$5-15bn",
                "XL": "above A$15bn", "L\u2192XL": "straddling A$5-15bn and A$15bn+"}.get(base)
        if band:
            note = (" This band was inferred by the workbook rather than sized in the original "
                    "report." if dagger else "")
            parts.append(f"Indicative annual Australian turnover at a ten-year horizon: {band}.{note}")

    if c["opportunity"]:
        parts.append(f"Mapped to the '{c['opportunity']}' opportunity, where pillar scores are "
                     "taken as the maximum across grouped clusters.")

    return " ".join(parts)


def main():
    data = load_data()
    n = len(data["clusters"])
    out = {}
    for c in data["clusters"]:
        out[c["id"]] = {
            "capability": {"source": "derived", "text": capability_blurb(c, n)},
            "market": {"source": "derived", "text": market_blurb(c)},
        }

    # Preserve any AI-generated text already produced and reviewed.
    ai_path = ROOT / "content" / "ai_analysis.json"
    kept = 0
    if ai_path.exists():
        ai = json.loads(ai_path.read_text())
        for cid, blocks in ai.items():
            if cid in out:
                for k in ("capability", "market"):
                    if blocks.get(k, {}).get("text"):
                        out[cid][k] = {"source": "ai", "text": blocks[k]["text"],
                                       "reviewed": blocks[k].get("reviewed", False)}
                        kept += 1

    OUT.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    print(f"wrote {OUT} ({OUT.stat().st_size/1024:.0f} KB) — {kept} AI blocks carried over")


if __name__ == "__main__":
    sys.exit(main())
