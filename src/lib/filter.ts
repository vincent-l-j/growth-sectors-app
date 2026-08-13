import type { Analysis, Cluster, SortKey, ViewState } from "./types";

export const MAX_PANES = 3;

export const EMPTY_STATE: ViewState = {
  q: "",
  sector: "",
  theme: "",
  flags: { R: false, C: false, D: false },
  sort: "rank",
  picked: [],
};

/**
 * One lowercased blob per cluster covering everything a visitor might type.
 * The narrative blurbs are included deliberately: searching "offshore" should
 * find the clusters whose analysis warns about value leaking offshore.
 */
const haystacks = new WeakMap<Cluster, string>();

export function haystack(c: Cluster, analysis: Analysis): string {
  const cached = haystacks.get(c);
  if (cached !== undefined) return cached;
  const a = analysis[c.id];
  const built = [
    c.name,
    c.definition,
    c.sector ?? "",
    c.opportunity ?? "",
    c.archetype.name,
    c.themes.join(" "),
    c.size ?? "",
    a?.capability.text ?? "",
    a?.market.text ?? "",
  ]
    .join(" \u00b7 ")
    .toLowerCase();
  haystacks.set(c, built);
  return built;
}

const SIZE_ORDER: Record<string, number> = {
  XL: 0,
  "L\u2192XL": 1,
  L: 2,
  M: 3,
  S: 4,
};

function sizeRank(size: string | null): number {
  if (!size) return 9;
  return SIZE_ORDER[size.replace("\u2020", "")] ?? 9;
}

export function compareBy(sort: SortKey): (a: Cluster, b: Cluster) => number {
  if (sort === "rank") return (a, b) => a.rank - b.rank;
  if (sort === "name") return (a, b) => a.name.localeCompare(b.name, "en-AU");
  if (sort === "size") return (a, b) => sizeRank(a.size) - sizeRank(b.size) || a.rank - b.rank;
  return (a, b) => {
    const x = a.scores[sort].value;
    const y = b.scores[sort].value;
    // Unscored clusters sink to the bottom whichever pillar you sort on,
    // rather than being treated as a zero they did not earn.
    if (x === null && y === null) return a.rank - b.rank;
    if (x === null) return 1;
    if (y === null) return -1;
    return y - x || a.rank - b.rank;
  };
}

export function filterClusters(
  all: Cluster[],
  state: ViewState,
  analysis: Analysis,
): Cluster[] {
  const terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  const out = all.filter((c) => {
    if (state.sector && c.sector !== state.sector) return false;
    if (state.theme && !c.themes.includes(state.theme)) return false;
    if (state.flags.R && !c.flags.research) return false;
    if (state.flags.C && !c.flags.capability) return false;
    if (state.flags.D && !c.flags.demand) return false;
    if (terms.length === 0) return true;
    const h = haystack(c, analysis);
    return terms.every((t) => h.includes(t));
  });
  return out.sort(compareBy(state.sort));
}

/** Selecting a fourth cluster drops the oldest rather than refusing the click. */
export function togglePick(picked: string[], id: string): string[] {
  const i = picked.indexOf(id);
  if (i >= 0) return picked.filter((p) => p !== id);
  const next = [...picked, id];
  return next.length > MAX_PANES ? next.slice(next.length - MAX_PANES) : next;
}

export function stateToParams(state: ViewState): URLSearchParams {
  const p = new URLSearchParams();
  if (state.picked.length) p.set("c", state.picked.join(","));
  if (state.q) p.set("q", state.q);
  if (state.sector) p.set("sector", state.sector);
  if (state.theme) p.set("theme", state.theme);
  if (state.sort !== "rank") p.set("sort", state.sort);
  const f = `${state.flags.R ? "R" : ""}${state.flags.C ? "C" : ""}${state.flags.D ? "D" : ""}`;
  if (f) p.set("flags", f);
  return p;
}

const SORT_KEYS: SortKey[] = [
  "rank",
  "name",
  "size",
  "research",
  "invention",
  "industry",
  "complexity",
  "demand",
];

export function paramsToState(p: URLSearchParams, validIds: Set<string>): ViewState {
  const rawSort = p.get("sort") ?? "rank";
  const sort = (SORT_KEYS as string[]).includes(rawSort) ? (rawSort as SortKey) : "rank";
  const f = p.get("flags") ?? "";
  return {
    q: p.get("q") ?? "",
    sector: p.get("sector") ?? "",
    theme: p.get("theme") ?? "",
    sort,
    flags: { R: f.includes("R"), C: f.includes("C"), D: f.includes("D") },
    picked: (p.get("c") ?? "")
      .split(",")
      .filter((id) => validIds.has(id))
      .slice(0, MAX_PANES),
  };
}
