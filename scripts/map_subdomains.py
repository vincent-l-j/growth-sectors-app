"""Write a copy of the workbook with each subdomain's parent domain resolved.

`Subdomains.parent_domain_id` is a real foreign key into `Domains`, but the id
is not the row position in either sheet, and the workbook ships no lookup
table. domain_map.py recovers it; this script only writes the result out in a
form a human can read in Excel.

The copy adds `parent_domain` and `major_sector` to the Subdomains sheet,
immediately after parent_domain_id. Every other sheet and cell is untouched.

Run:  python3 scripts/map_subdomains.py
"""

import shutil
import sys
from copy import copy
from pathlib import Path

import openpyxl

sys.path.insert(0, str(Path(__file__).parent))
from domain_map import MappingError, domain_by_id  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "Australia_Future_Growth_Sectors_Data.xlsx"
OUT = ROOT / "data" / "Australia_Future_Growth_Sectors_Data_mapped.xlsx"

ID_COL = 3  # parent_domain_id, 1-indexed


def header_index(ws):
    return {c.value: i + 1 for i, c in enumerate(ws[1])}


def main() -> int:
    shutil.copyfile(SRC, OUT)
    wb = openpyxl.load_workbook(OUT)
    sub, dom = wb["Subdomains"], wb["Domains"]

    d = header_index(dom)
    sector_of = {
        dom.cell(r, d["domain"]).value: dom.cell(r, d["major_sector"]).value
        for r in range(2, dom.max_row + 1)
        if dom.cell(r, d["domain"]).value
    }

    s = header_index(sub)
    if s["parent_domain_id"] != ID_COL:
        print("Unexpected column layout in Subdomains", file=sys.stderr)
        return 1

    rows = [
        (r, sub.cell(r, s["subdomain"]).value, str(sub.cell(r, ID_COL).value).strip())
        for r in range(2, sub.max_row + 1)
        if sub.cell(r, s["subdomain"]).value
    ]

    try:
        domain_of_id = domain_by_id(((name, pid) for _, name, pid in rows), sector_of)
    except MappingError as exc:
        print(f"parent_domain_id is not a clean bijection: {exc}", file=sys.stderr)
        return 1

    sub.insert_cols(ID_COL + 1, 2)
    header_font = copy(sub.cell(1, ID_COL).font)
    for offset, label in ((1, "parent_domain"), (2, "major_sector")):
        sub.cell(1, ID_COL + offset, label).font = copy(header_font)

    for r, _, pid in rows:
        domain = domain_of_id[pid]
        sub.cell(r, ID_COL + 1, domain)
        sub.cell(r, ID_COL + 2, sector_of[domain])

    wb.save(OUT)
    print(
        f"wrote {OUT.relative_to(ROOT)} — {len(rows)} subdomains mapped to "
        f"{len(domain_of_id)} domains across {len(set(sector_of.values()))} sectors"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
