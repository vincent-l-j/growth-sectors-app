"""Build src/data/clusters.json from the source workbook.

Unit of analysis: the 146 rows of the 'Subdomains' sheet. These are the only
rows carrying a complete six-pillar score set and a published 1-146 ranking.
The 'Domains' sheet (87 rows) is joined on exact name match to attach sector,
size-of-prize and opportunity metadata. All 87 domain names appear in the 146.

Run:  npm run data:build   (or: python scripts/build_data.py)
"""
import json
import re
import sys
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).parent))
from content_seed import DEFINITIONS, THEMES  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "Australia_Future_Growth_Sectors_Data.xlsx"
OUT = ROOT / "src" / "data" / "clusters.json"

PILLARS = [
    ("research", "bibliometric_emergence", "Research foundations",
     "Bibliometric emergence: how fast and how strongly Australian research output in this "
     "cluster is growing relative to world activity."),
    ("invention", "inventive_capability", "Commercial translation",
     "Inventive capability: the rate at which research in this cluster converts into patents "
     "and other protectable IP with Australian involvement."),
    ("industry", "industrial_strength", "Industrial alignment",
     "Industrial strength: how well existing Australian industry structure matches what this "
     "cluster would need in order to scale."),
    ("complexity", "economic_complexity", "Economic complexity",
     "How sophisticated and hard-to-replicate the productive capability behind this cluster is. "
     "High complexity is associated with durable comparative advantage."),
    ("demand", "global_demand", "Global demand horizon",
     "The strength and direction of international demand signals for what this cluster produces."),
]

COMPOSITE = ("attractiveness", "attractiveness", "Overall attractiveness",
             "The source report's composite of the five pillars. It drives the 1-146 ranking. "
             "26 clusters have a rank but no composite score in the source.")

BANDS = ["Very weak", "Weak", "Moderate", "Strong", "Very strong"]

# Decoded from 'capability_demand_category_oct'. Each row carries three binary
# flags. Group means confirm the reading: digit 1 tracks bibliometric emergence
# (0.05 vs 0.25), digit 2 tracks inventive capability and industrial strength
# (0.20 vs 0.62), digit 3 tracks global demand (0.11 vs 0.38).
ARCHETYPES = {
    "111": ("Scale", "Emerging research, existing industrial capability and global demand all "
            "register. This is the only combination where the case does not depend on fixing "
            "something first."),
    "110": ("Hold and watch", "Research is emerging and the industrial base exists, but the "
            "demand signal has not arrived. Capability is worth maintaining; capital deployment "
            "is not yet justified by the pull."),
    "101": ("Build the base", "Research is emerging and demand exists, but the industrial and IP "
            "base does not. Value will be captured offshore unless the capability gap closes "
            "first."),
    "100": ("Early stage", "Research is emerging on its own. Neither industry structure nor "
            "demand supports investment yet. Monitor rather than fund."),
    "011": ("Commercialise now", "Industrial capability and demand are both present, but research "
            "is not emerging. The window depends on existing assets, not on new discovery."),
    "010": ("Defend", "An industrial base exists without emerging research or demand growth. The "
            "question is retention, not expansion."),
    "001": ("Partner or import", "Demand exists with no domestic research or industrial base "
            "behind it. Meeting it locally means building from nothing."),
    "000": ("No current case", "None of the three signals registers. Included for completeness "
            "and to show what the screen excluded."),
}


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def band_index(value, cuts):
    """Quintile band, computed against the distribution of all 146 clusters."""
    if value is None:
        return None
    for i, c in enumerate(cuts):
        if value <= c:
            return i
    return 4


def clean(v):
    if pd.isna(v):
        return None
    if isinstance(v, str):
        v = v.strip()
        if v in ("", "-", "\u2013", "\u2014"):
            return None
        try:
            return float(v)
        except ValueError:
            return None
    return float(v)


def main():
    xl = pd.ExcelFile(SRC)
    sub = xl.parse("Subdomains")
    dom = xl.parse("Domains")
    opp = xl.parse("Opportunities-SizeOfPrize")
    tshirt = xl.parse("T-shirt Size Definitions")

    dom_by_name = {r["domain"]: r for _, r in dom.iterrows()}

    # Size-of-prize band definitions
    size_defs = {}
    for _, r in tshirt.iterrows():
        b = str(r["band"]).strip()
        if len(b) <= 4 and not pd.isna(r["annual_AU_turnover_indicative"]):
            size_defs[b] = {
                "turnover": str(r["annual_AU_turnover_indicative"]),
                "reading": str(r["reading"]),
            }

    # Opportunity groupings, keyed by the domain named in parentheses
    opp_rows = opp[opp["level"].str.startswith("opportunity")]
    opp_meta = {}
    for _, r in opp_rows.iterrows():
        label = str(r["opportunity_or_domain"])
        m = re.match(r"^(.*?)\s*\((.*)\)\s*$", label)
        if m:
            opp_meta[m.group(1).strip()] = {
                "name": m.group(1).strip(),
                "members": [x.strip() for x in m.group(2).split(";")],
                "size": None if pd.isna(r["opportunity_size_tshirt"]) else str(r["opportunity_size_tshirt"]),
            }

    wider = [str(r["opportunity_or_domain"])
             for _, r in opp[opp["level"].str.startswith("wider")].iterrows()]

    # Quintile cut points per pillar across all 146
    cuts = {}
    for key, col, _, _ in PILLARS + [COMPOSITE]:
        s = sub[col].dropna()
        cuts[key] = [float(s.quantile(q)) for q in (0.2, 0.4, 0.6, 0.8)]

    # Reverse theme index
    theme_of = {}
    for theme, members in THEMES.items():
        for m in members:
            theme_of.setdefault(m, []).append(theme)

    unknown = [m for ms in THEMES.values() for m in ms if m not in set(sub["subdomain"])]
    if unknown:
        print("WARNING theme members not found in data:", unknown)
    missing_defs = [n for n in sub["subdomain"] if n not in DEFINITIONS]
    if missing_defs:
        print("WARNING clusters with no definition:", missing_defs)

    records = []
    for _, r in sub.iterrows():
        name = r["subdomain"]
        d = dom_by_name.get(name)

        scores = {}
        for key, col, _, _ in PILLARS + [COMPOSITE]:
            v = clean(r[col])
            scores[key] = {
                "value": None if v is None else round(v, 3),
                "band": band_index(v, cuts[key]),
                "rank": None,  # filled below
            }

        code = str(int(r["capability_demand_category_oct"])).zfill(3)
        arch_name, arch_text = ARCHETYPES[code]

        rec = {
            "id": slug(name),
            "name": name,
            "rank": int(r["rank"]),
            "definition": DEFINITIONS.get(name, ""),
            "themes": theme_of.get(name, []),
            "scores": scores,
            "flags": {
                "code": code,
                "research": code[0] == "1",
                "capability": code[1] == "1",
                "demand": code[2] == "1",
            },
            "archetype": {"name": arch_name, "text": arch_text},
            "priority": bool(r["core_priority_flag"]),
            "dataNote": None if pd.isna(r["data_note"]) else str(r["data_note"]),
            "sector": None,
            "size": None,
            "opportunity": None,
            "inDomainTaxonomy": d is not None,
            "domainScores": None,
        }

        if d is not None:
            rec["sector"] = str(d["major_sector"])
            rec["size"] = str(d["opportunity_size_tshirt"])
            if not pd.isna(d["mapped_opportunity"]):
                rec["opportunity"] = str(d["mapped_opportunity"])
            rec["domainScores"] = {
                "research": clean(d["sector_emergence_score_research"]),
                "invention": clean(d["inventive_capability"]),
                "industry": clean(d["industrial_strength"]),
                "complexity": clean(d["economic_complexity"]),
                "demand": clean(d["global_demand_horizon"]),
                "basis": str(d["score_basis"]),
            }

        records.append(rec)

    # Per-pillar ranks (1 = strongest), computed over non-null values
    for key, _, _, _ in PILLARS + [COMPOSITE]:
        vals = [(rec["scores"][key]["value"], rec["id"]) for rec in records
                if rec["scores"][key]["value"] is not None]
        vals.sort(key=lambda t: -t[0])
        pos = {rid: i + 1 for i, (_, rid) in enumerate(vals)}
        for rec in records:
            rec["scores"][key]["rank"] = pos.get(rec["id"])
        cuts[key + "_n"] = len(vals)

    sectors = sorted({r["sector"] for r in records if r["sector"]})

    payload = {
        "generated": pd.Timestamp.now('UTC').strftime("%Y-%m-%d"),
        "clusters": records,
        "pillars": [{"key": k, "label": lab, "help": h} for k, _, lab, h in PILLARS],
        "composite": {"key": COMPOSITE[0], "label": COMPOSITE[2], "help": COMPOSITE[3]},
        "bands": BANDS,
        "cuts": {k: [round(x, 3) for x in v] for k, v in cuts.items() if not k.endswith("_n")},
        "counts": {k[:-2]: v for k, v in cuts.items() if k.endswith("_n")},
        "sectors": sectors,
        "themes": sorted(THEMES.keys()),
        "sizeDefs": size_defs,
        "opportunities": opp_meta,
        "widerSet": wider,
        "archetypes": {k: {"name": v[0], "text": v[1]} for k, v in ARCHETYPES.items()},
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, indent=1, ensure_ascii=False) + "\n")
    print(f"wrote {OUT} ({OUT.stat().st_size/1024:.0f} KB, {len(records)} clusters, "
          f"{len(sectors)} sectors, {len(THEMES)} themes)")


if __name__ == "__main__":
    main()
