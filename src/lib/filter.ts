import type {
  Analysis,
  Level,
  MetricKey,
  MetricRange,
  Opportunity,
  SortKey,
  ViewState,
} from "./types";

export const MAX_PANES = 3;

/** Every metric a range filter or a sort can address. */
export const METRIC_KEYS: MetricKey[] = [
  "complexity",
  "research",
  "industry",
  "invention",
  "demand",
  "emergence",
];

const LEVELS: Level[] = ["opportunity", "domain", "wider"];

export const EMPTY_STATE: ViewState = {
  q: "",
  level: "",
  sector: "",
  domain: "",
  subdomain: "",
  theme: "",
  flags: { R: false, C: false, D: false },
  metrics: {},
  sort: "rank",
  picked: [],
};

/**
 * One lowercased blob per row covering everything a visitor might type. The
 * constituent domain and cluster names are in here deliberately: the hierarchy
 * is what people know the workbook by, so searching "perovskite" finds the
 * opportunity that contains it even though no row is called that. So are the
 * narrative blurbs, so searching "offshore" finds the rows whose analysis warns
 * about value leaking offshore.
 */
const haystacks = new WeakMap<Opportunity, string>();

export function haystack(u: Opportunity, analysis: Analysis): string {
  const cached = haystacks.get(u);
  if (cached !== undefined) return cached;
  const a = analysis[u.id];
  const built = [
    u.name,
    u.definition,
    u.level,
    u.sectors.join(" "),
    u.domains.join(" "),
    u.subdomains.map((s) => s.name).join(" "),
    u.archetype.name,
    u.themes.join(" "),
    u.size ?? "",
    u.scoreBasis ?? "",
    a?.capability.text ?? "",
    a?.market.text ?? "",
  ]
    .join(" · ")
    .toLowerCase();
  haystacks.set(u, built);
  return built;
}

const SIZE_ORDER: Record<string, number> = {
  XL: 0,
  "L→XL": 1,
  L: 2,
  M: 3,
  S: 4,
};

function sizeRank(size: string | null): number {
  if (!size) return 9;
  return SIZE_ORDER[size.replace("†", "")] ?? 9;
}

function byRank(a: Opportunity, b: Opportunity): number {
  if (a.rank === null && b.rank === null) return a.name.localeCompare(b.name, "en-AU");
  if (a.rank === null) return 1;
  if (b.rank === null) return -1;
  return a.rank - b.rank;
}

export function compareBy(sort: SortKey): (a: Opportunity, b: Opportunity) => number {
  if (sort === "name") return (a, b) => a.name.localeCompare(b.name, "en-AU");
  if (sort === "size") return (a, b) => sizeRank(a.size) - sizeRank(b.size) || byRank(a, b);
  if (sort === "rank") return byRank;
  return (a, b) => {
    const x = a.scores[sort].value;
    const y = b.scores[sort].value;
    // Unscored rows sink to the bottom whichever metric you sort on, rather than
    // being treated as a zero they did not earn.
    if (x === null && y === null) return byRank(a, b);
    if (x === null) return 1;
    if (y === null) return -1;
    return y - x || byRank(a, b);
  };
}

/**
 * A range excludes unscored rows. Filtering on "emergence 0.4 and up" and still
 * being shown rows with no emergence score would be worse than losing them from
 * the list, and the control says so.
 */
function inRange(value: number | null, [min, max]: MetricRange): boolean {
  if (value === null) return false;
  return value >= min && value <= max;
}

export function filterUnits(
  all: Opportunity[],
  state: ViewState,
  analysis: Analysis,
): Opportunity[] {
  const terms = state.q.toLowerCase().split(/\s+/).filter(Boolean);
  const out = all.filter((u) => {
    if (state.level && u.level !== state.level) return false;
    if (state.sector && !u.sectors.includes(state.sector)) return false;
    if (state.domain && !u.domains.includes(state.domain)) return false;
    if (state.subdomain && !u.subdomains.some((s) => s.name === state.subdomain)) return false;
    if (state.theme && !u.themes.includes(state.theme)) return false;
    if (state.flags.R && !u.flags?.research) return false;
    if (state.flags.C && !u.flags?.capability) return false;
    if (state.flags.D && !u.flags?.demand) return false;
    for (const key of METRIC_KEYS) {
      const range = state.metrics[key];
      if (range && !inRange(u.scores[key].value, range)) return false;
    }
    if (terms.length === 0) return true;
    const h = haystack(u, analysis);
    return terms.every((t) => h.includes(t));
  });
  return out.sort(compareBy(state.sort));
}

/**
 * Narrowing one level of the hierarchy clears anything below it that no longer
 * fits, so the three selects can never describe an empty intersection.
 */
export function reconcileHierarchy(
  state: ViewState,
  patch: Partial<ViewState>,
  sectorOfDomain: (domain: string) => string | undefined,
  domainOfSubdomain: (subdomain: string) => string | undefined,
): Partial<ViewState> {
  const next = { ...patch };
  const sector = next.sector ?? state.sector;
  const domain = next.domain ?? state.domain;
  const subdomain = next.subdomain ?? state.subdomain;

  if (domain && sector && sectorOfDomain(domain) !== sector) next.domain = "";
  const keptDomain = next.domain ?? domain;

  if (subdomain) {
    const parent = domainOfSubdomain(subdomain);
    if (keptDomain) {
      if (parent !== keptDomain) next.subdomain = "";
    } else if (sector && (!parent || sectorOfDomain(parent) !== sector)) {
      next.subdomain = "";
    }
  }
  return next;
}

/** Selecting a fourth row drops the oldest rather than refusing the click. */
export function togglePick(picked: string[], id: string): string[] {
  const i = picked.indexOf(id);
  if (i >= 0) return picked.filter((p) => p !== id);
  const next = [...picked, id];
  return next.length > MAX_PANES ? next.slice(next.length - MAX_PANES) : next;
}

function round(n: number): string {
  return String(Math.round(n * 1000) / 1000);
}

function clamp(n: number): number {
  return Math.min(1, Math.max(0, n));
}

/** "research:0.2-1,industry:0.55-1" — compact enough to stay readable in a URL. */
function metricsToParam(metrics: ViewState["metrics"]): string {
  return METRIC_KEYS.filter((k) => metrics[k])
    .map((k) => {
      const [min, max] = metrics[k] as MetricRange;
      return `${k}:${round(min)}-${round(max)}`;
    })
    .join(",");
}

function paramToMetrics(raw: string): ViewState["metrics"] {
  const out: ViewState["metrics"] = {};
  for (const part of raw.split(",").filter(Boolean)) {
    const [key, span] = part.split(":");
    if (!key || !span || !(METRIC_KEYS as string[]).includes(key)) continue;
    const [min, max] = span.split("-").map(Number);
    if (min === undefined || max === undefined) continue;
    if (!Number.isFinite(min) || !Number.isFinite(max) || min > max) continue;
    out[key as MetricKey] = [clamp(min), clamp(max)];
  }
  return out;
}

export function stateToParams(state: ViewState): URLSearchParams {
  const p = new URLSearchParams();
  if (state.picked.length) p.set("c", state.picked.join(","));
  if (state.q) p.set("q", state.q);
  if (state.level) p.set("level", state.level);
  if (state.sector) p.set("sector", state.sector);
  if (state.domain) p.set("domain", state.domain);
  if (state.subdomain) p.set("sub", state.subdomain);
  if (state.theme) p.set("theme", state.theme);
  if (state.sort !== "rank") p.set("sort", state.sort);
  const f = `${state.flags.R ? "R" : ""}${state.flags.C ? "C" : ""}${state.flags.D ? "D" : ""}`;
  if (f) p.set("flags", f);
  const m = metricsToParam(state.metrics);
  if (m) p.set("m", m);
  return p;
}

const SORT_KEYS: SortKey[] = ["rank", "name", "size", ...METRIC_KEYS];

export function paramsToState(p: URLSearchParams, validIds: Set<string>): ViewState {
  const rawSort = p.get("sort") ?? "rank";
  const sort = (SORT_KEYS as string[]).includes(rawSort) ? (rawSort as SortKey) : "rank";
  const rawLevel = p.get("level") ?? "";
  const level = (LEVELS as string[]).includes(rawLevel) ? (rawLevel as Level) : "";
  const f = p.get("flags") ?? "";
  return {
    q: p.get("q") ?? "",
    level,
    sector: p.get("sector") ?? "",
    domain: p.get("domain") ?? "",
    subdomain: p.get("sub") ?? "",
    theme: p.get("theme") ?? "",
    sort,
    flags: { R: f.includes("R"), C: f.includes("C"), D: f.includes("D") },
    metrics: paramToMetrics(p.get("m") ?? ""),
    picked: (p.get("c") ?? "")
      .split(",")
      .filter((id) => validIds.has(id))
      .slice(0, MAX_PANES),
  };
}

/** How many filters are active. Drives the chip row and the Clear button. */
export function activeFilterCount(state: ViewState): number {
  return (
    (state.q ? 1 : 0) +
    (state.level ? 1 : 0) +
    (state.sector ? 1 : 0) +
    (state.domain ? 1 : 0) +
    (state.subdomain ? 1 : 0) +
    (state.theme ? 1 : 0) +
    Number(state.flags.R) +
    Number(state.flags.C) +
    Number(state.flags.D) +
    METRIC_KEYS.filter((k) => state.metrics[k]).length
  );
}
