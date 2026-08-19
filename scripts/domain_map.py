"""Recover the Subdomains -> Domains foreign key.

`Subdomains.parent_domain_id` is a real key into `Domains`, but the id is not a
row position in either sheet and the workbook ships no lookup table. It is still
recoverable: 87 of the 146 subdomain rows are named after a domain, and those 87
rows carry ids 0-86 exactly once each. So the row whose subdomain name is also a
domain name is the head of its own group, and its parent_domain_id is that
domain's id.

Two callers share this, which is the reason it lives here rather than in either:

  build_data.py      rolls the 146 subdomains up into the opportunity set
  map_subdomains.py  writes a human-readable copy of the workbook

Both pass plain Python values, so this module needs neither pandas nor openpyxl.
"""


class MappingError(RuntimeError):
    """The id -> domain relation is not the clean bijection we rely on."""


def domain_by_id(rows, domain_names):
    """Map each parent_domain_id to its domain name.

    rows: (subdomain_name, parent_domain_id) pairs with the id as a string. Taken
    as a sequence, not an iterator: parent_of() walks it twice.
    domain_names: every name on the Domains sheet.

    Raises MappingError unless the self-naming rows cover every domain exactly
    once with ids 0..n-1 — the assumption the whole recovery rests on, so it is
    checked rather than trusted.
    """
    domains = set(domain_names)
    heads = {}
    for name, pid in rows:
        if name not in domains:
            continue
        if pid in heads:
            raise MappingError(f"id {pid} claimed by both {heads[pid]!r} and {name!r}")
        heads[pid] = name

    if len(heads) != len(domains):
        missing = sorted(domains - set(heads.values()))
        raise MappingError(
            f"{len(heads)} heads found for {len(domains)} domains; unmatched: {missing[:5]}"
        )
    ids = sorted(int(i) for i in heads)
    if ids != list(range(len(domains))):
        raise MappingError(f"ids are not 0..{len(domains) - 1}: {ids[:3]}..{ids[-3:]}")
    return heads


def parent_of(rows, domain_names):
    """Map every subdomain name to its parent domain name."""
    rows = list(rows)
    by_id = domain_by_id(rows, domain_names)
    out = {}
    for name, pid in rows:
        domain = by_id.get(pid)
        if domain is None:
            raise MappingError(f"subdomain {name!r} carries unknown parent_domain_id {pid!r}")
        out[name] = domain
    return out
