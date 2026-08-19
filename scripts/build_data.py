"""Build src/data/opportunities.json from the source workbook.

Unit of analysis: the 90 rows of the 'Opportunities-SizeOfPrize' sheet. This is
the market-facing layer — the only one carrying size of prize — and it comes in
three levels:

  opportunity  19 rows, each grouping 2+ domains. Pillar scores are the maximum
               across the grouped domains, per the source's own footnote.
  domain       62 rows, 1:1 with a domain.
  wider        9 rows outside the 87-domain taxonomy, with no pillar scores.

The other sheets are joined in as supporting structure rather than as the unit:

  Domains      87 rows -> major_sector, and mapped_opportunity, which is the
               authoritative membership of each of the 19 opportunities (the
               parenthetical in the opportunity's own label abbreviates the
               names and cannot be joined on).
  Subdomains   146 rows -> rolled up through parent_domain_id (see domain_map.py)
               so every unit knows its constituent research clusters, and so the
               site can filter by sector, domain or subdomain. Their names, their
               published 1-146 rank and their three-flag screen come across;
               their pillar scores do not, because the site no longer shows them.

The emergence score is computed here, not published: it is the mean of the four
supply-side pillars, skipping nulls. The source's own `attractiveness` composite
exists only at subdomain level and is not a function of the pillars — the best
least-squares fit over the 120 scored rows still misses by 0.20 with weights
summing to 0.39 — so it cannot be carried to this unit and is not used.

Run:  npm run data:build   (or: python scripts/build_data.py)
"""
import json
import re
import sys
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).parent))
from content_seed import DEFINITIONS, THEMES, UNIT_DEFINITIONS  # noqa: E402
from domain_map import parent_of  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "Australia_Future_Growth_Sectors_Data.xlsx"
OUT = ROOT / "src" / "data" / "opportunities.json"

# The four supply-side pillars. Demand is deliberately not one of them: it is
# reported alongside the emergence score, not folded into it.
PILLARS = [
    ("complexity", "complexity", "Competitiveness",
     "Economic complexity: how sophisticated and hard-to-replicate the productive capability "
     "behind this sector is. High complexity is associated with durable comparative advantage."),
    ("research", "research", "Research foundations",
     "Bibliometric emergence: how fast and how strongly Australian research output here is "
     "growing relative to world activity."),
    ("industry", "industry", "Industrial alignment",
     "Industrial strength: how well existing Australian industry structure matches what this "
     "sector would need in order to scale."),
    ("invention", "invention", "Commercial translation",
     "Inventive capability: the rate at which research here converts into patents and other "
     "protectable IP with Australian involvement."),
]

DEMAND = ("demand", "demand", "Global demand horizon",
          "The strength and direction of international demand signals for what this sector "
          "produces.")

EMERGENCE = ("emergence", "Sector emergence score",
             "The mean of the four supply-side pillars, computed by this site. The source "
             "publishes no composite at this level, so this score and the ranking it drives "
             "are this site's own arithmetic, not the report's.")

BANDS = ["Very weak", "Weak", "Moderate", "Strong", "Very strong"]

LEVELS = [
    ("opportunity", "Opportunity", "Groups two or more domains. Pillar scores are the maximum "
                                   "across the grouped domains."),
    ("domain", "Domain", "One of the 87 domains, scored on its own."),
    ("wider", "Wider set", "Named by the source as a growth area but left outside the "
                           "87-domain taxonomy, so it carries no pillar scores."),
]

# Decoded from 'capability_demand_category_oct' on the Subdomains sheet. Each row
# carries three binary flags. Group means confirm the reading: digit 1 tracks
# bibliometric emergence (0.05 vs 0.25), digit 2 tracks inventive capability and
# industrial strength (0.20 vs 0.62), digit 3 tracks global demand (0.11 vs 0.38).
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

NOT_SCREENED = ("Not screened", "This row sits outside the 87-domain taxonomy, so the source "
                                "never put it through the three-flag screen and no prescription "
                                "follows from the numbers.")

METRIC_KEYS = [p[0] for p in PILLARS] + [DEMAND[0], EMERGENCE[0]]


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def base_name(label):
    """'Critical minerals & green metals (Battery Materials; ...)' -> the part before the ('."""
    m = re.match(r"^(.*?)\s*\((.*)\)\s*$", str(label))
    return m.group(1).strip() if m else str(label).strip()


def band_index(value, cuts):
    """Quintile band, computed against the distribution across the scored units."""
    if value is None:
        return None
    for i, c in enumerate(cuts):
        if value <= c:
            return i
    return 4


def clean(v):
    if v is None or pd.isna(v):
        return None
    if isinstance(v, str):
        v = v.strip()
        if v in ("", "-", "–", "—"):
            return None
        try:
            return float(v)
        except ValueError:
            return None
    return float(v)


def text(v):
    if v is None or pd.isna(v):
        return None
    s = str(v).strip()
    return s or None


def round3(value):
    """Half up, not Python's half-to-even.

    An emergence score of exactly 0.6725 should publish as 0.673, because that is
    what anyone checking the mean on a calculator will get. round() would give
    0.672 and the difference is not worth explaining on the card.
    """
    if value is None:
        return None
    return float(Decimal(repr(value)).quantize(Decimal("0.001"), rounding=ROUND_HALF_UP))


def mean_or_none(values):
    got = [v for v in values if v is not None]
    return sum(got) / len(got) if got else None


def level_of(raw):
    raw = str(raw)
    for key, _, _ in LEVELS:
        if raw.startswith(key):
            return key
    raise ValueError(f"unrecognised level: {raw!r}")


def main():
    xl = pd.ExcelFile(SRC)
    sub = xl.parse("Subdomains")
    dom = xl.parse("Domains")
    opp = xl.parse("Opportunities-SizeOfPrize")
    tshirt = xl.parse("T-shirt Size Definitions")

    # ---- supporting structure -------------------------------------------------
    sector_of = {str(r["domain"]): str(r["major_sector"]) for _, r in dom.iterrows()}
    opportunity_of_domain = {
        str(r["domain"]): text(r["mapped_opportunity"]) for _, r in dom.iterrows()
    }
    domains_of_opportunity = {}
    for domain, opportunity in opportunity_of_domain.items():
        if opportunity:
            domains_of_opportunity.setdefault(opportunity, []).append(domain)

    parent = parent_of(
        ((str(r["subdomain"]), str(r["parent_domain_id"]).strip()) for _, r in sub.iterrows()),
        sector_of,
    )
    subdomains_of_domain = {}
    for name, domain in parent.items():
        subdomains_of_domain.setdefault(domain, []).append(name)

    published_rank = {str(r["subdomain"]): int(r["rank"]) for _, r in sub.iterrows()}
    flag_code_of = {
        str(r["subdomain"]): str(int(r["capability_demand_category_oct"])).zfill(3)
        for _, r in sub.iterrows()
        if not pd.isna(r["capability_demand_category_oct"])
    }

    theme_of = {}
    for theme, members in THEMES.items():
        for m in members:
            theme_of.setdefault(m, []).append(theme)
    unknown = [m for ms in THEMES.values() for m in ms if m not in set(sub["subdomain"])]
    if unknown:
        print("WARNING theme members not found in data:", unknown)

    size_defs = {}
    for _, r in tshirt.iterrows():
        b = str(r["band"]).strip()
        if len(b) <= 4 and not pd.isna(r["annual_AU_turnover_indicative"]):
            size_defs[b] = {
                "turnover": str(r["annual_AU_turnover_indicative"]),
                "reading": str(r["reading"]),
            }

    # ---- the 90 units --------------------------------------------------------
    raw_units = []
    for _, r in opp.iterrows():
        label = str(r["opportunity_or_domain"])
        name = base_name(label)
        level = level_of(r["level"])

        if level == "opportunity":
            member_domains = sorted(domains_of_opportunity.get(name, []))
            if not member_domains:
                print(f"WARNING opportunity with no mapped domains: {name}")
        elif level == "domain":
            member_domains = [name] if name in sector_of else []
            if not member_domains:
                print(f"WARNING domain row not found on the Domains sheet: {name}")
        else:
            member_domains = []

        member_subs = sorted(
            (s for d in member_domains for s in subdomains_of_domain.get(d, [])),
            key=lambda s: published_rank[s],
        )

        values = {key: clean(r[col]) for key, col, _, _ in PILLARS}
        values[DEMAND[0]] = clean(r[DEMAND[1]])
        values[EMERGENCE[0]] = mean_or_none([values[p[0]] for p in PILLARS])

        codes = [flag_code_of[s] for s in member_domains if s in flag_code_of]
        code = None
        if codes:
            # OR across members, which is the same "max across constituent
            # domains" basis the sheet already uses for the pillar scores.
            code = "".join("1" if any(c[i] == "1" for c in codes) else "0" for i in range(3))

        definition = (
            DEFINITIONS.get(name) if level == "domain" else UNIT_DEFINITIONS.get(name)
        ) or ""
        if not definition:
            print(f"WARNING no definition for {level} {name!r}")

        raw_units.append({
            "id": slug(name),
            "name": name,
            "level": level,
            "definition": definition,
            "values": values,
            "size": text(r["opportunity_size_tshirt"]),
            "priority": bool(clean(r["in_priority_cohort"])),
            "scoreBasis": text(r["score_basis_note"]),
            "sectors": sorted({sector_of[d] for d in member_domains}),
            "domains": member_domains,
            "subdomains": [
                {"name": s, "publishedRank": published_rank[s]} for s in member_subs
            ],
            "themes": sorted({t for s in member_subs for t in theme_of.get(s, [])}),
            "code": code,
        })

    # ---- quintile cuts, bands and ranks, across the scored units -------------
    cuts, counts = {}, {}
    for key in METRIC_KEYS:
        series = pd.Series([u["values"][key] for u in raw_units]).dropna()
        cuts[key] = [round(float(series.quantile(q)), 3) for q in (0.2, 0.4, 0.6, 0.8)]
        counts[key] = int(series.size)

    ranks = {}
    for key in METRIC_KEYS:
        scored = [(u["values"][key], u["id"]) for u in raw_units if u["values"][key] is not None]
        scored.sort(key=lambda t: (-t[0], t[1]))
        ranks[key] = {uid: i + 1 for i, (_, uid) in enumerate(scored)}

    units = []
    for u in raw_units:
        values = u.pop("values")
        code = u.pop("code")
        name, text_ = ARCHETYPES[code] if code else NOT_SCREENED
        units.append({
            **u,
            "rank": ranks[EMERGENCE[0]].get(u["id"]),
            "scores": {
                key: {
                    "value": round3(values[key]),
                    "band": band_index(values[key], cuts[key]),
                    "rank": ranks[key].get(u["id"]),
                }
                for key in METRIC_KEYS
            },
            "flags": None if code is None else {
                "code": code,
                "research": code[0] == "1",
                "capability": code[1] == "1",
                "demand": code[2] == "1",
            },
            "archetype": {"name": name, "text": text_},
        })

    units.sort(key=lambda u: (u["rank"] is None, u["rank"] or 0, u["name"]))

    covered = {s["name"] for u in units for s in u["subdomains"]}
    if len(covered) != len(parent):
        print(f"WARNING {len(parent) - len(covered)} subdomains roll up into no unit")

    payload = {
        "generated": pd.Timestamp.now("UTC").strftime("%Y-%m-%d"),
        "units": units,
        "pillars": [{"key": k, "label": lab, "help": h} for k, _, lab, h in PILLARS],
        "demand": {"key": DEMAND[0], "label": DEMAND[2], "help": DEMAND[3]},
        "emergence": {"key": EMERGENCE[0], "label": EMERGENCE[1], "help": EMERGENCE[2]},
        "bands": BANDS,
        "cuts": cuts,
        "counts": counts,
        "levels": [
            {
                "key": k,
                "label": lab,
                "help": h,
                "count": sum(1 for u in units if u["level"] == k),
            }
            for k, lab, h in LEVELS
        ],
        "sectors": sorted(set(sector_of.values())),
        "domains": [
            {"name": d, "sector": sector_of[d]} for d in sorted(sector_of)
        ],
        "subdomains": [
            {"name": s, "domain": parent[s], "publishedRank": published_rank[s]}
            for s in sorted(parent, key=lambda s: published_rank[s])
        ],
        "themes": sorted(THEMES.keys()),
        "sizeDefs": size_defs,
        "archetypes": {k: {"name": v[0], "text": v[1]} for k, v in ARCHETYPES.items()},
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, indent=1, ensure_ascii=False) + "\n")
    by_level = {k: sum(1 for u in units if u["level"] == k) for k, _, _ in LEVELS}
    print(
        f"wrote {OUT} ({OUT.stat().st_size / 1024:.0f} KB, {len(units)} units "
        f"({by_level['opportunity']} opportunities, {by_level['domain']} domains, "
        f"{by_level['wider']} wider set), {counts[EMERGENCE[0]]} scored, "
        f"{len(payload['sectors'])} sectors, {len(payload['domains'])} domains, "
        f"{len(payload['subdomains'])} subdomains)"
    )


if __name__ == "__main__":
    main()
