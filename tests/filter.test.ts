import { describe, expect, it } from "vitest";
import { analysis, dataset, domainsIn, subdomainsIn, units } from "@/lib/data";
import {
  EMPTY_STATE,
  MAX_PANES,
  METRIC_KEYS,
  activeFilterCount,
  compareBy,
  filterUnits,
  paramsToState,
  reconcileHierarchy,
  stateToParams,
  togglePick,
} from "@/lib/filter";
import { emergenceReading, metricReading, percentilePhrase } from "@/lib/readings";
import type { Opportunity, ViewState } from "@/lib/types";

const base = (patch: Partial<ViewState> = {}): ViewState => ({ ...EMPTY_STATE, ...patch });
const ids = (list: { id: string }[]) => list.map((u) => u.id);
const scored = units.filter((u) => u.scores.emergence.value !== null);
const sectorOfDomain = (d: string) => dataset.domains.find((x) => x.name === d)?.sector;
const domainOfSubdomain = (s: string) => dataset.subdomains.find((x) => x.name === s)?.domain;

describe("dataset integrity", () => {
  it("carries all 90 rows of the opportunity sheet with unique ids", () => {
    expect(units).toHaveLength(90);
    expect(new Set(ids(units)).size).toBe(90);
    const byLevel = Object.fromEntries(dataset.levels.map((l) => [l.key, l.count]));
    expect(byLevel).toEqual({ opportunity: 19, domain: 62, wider: 9 });
  });

  it("scores 81 rows and leaves the wider set unranked", () => {
    expect(scored).toHaveLength(81);
    expect(dataset.counts.emergence).toBe(81);
    for (const u of units) {
      if (u.level === "wider") {
        expect(u.rank, u.name).toBeNull();
        expect(u.scores.emergence.value, u.name).toBeNull();
        expect(u.flags, u.name).toBeNull();
        expect(u.size, u.name).toBeNull();
      } else {
        expect(u.rank, u.name).not.toBeNull();
      }
    }
    expect(new Set(scored.map((u) => u.rank)).size).toBe(81);
  });

  it("computes emergence as the mean of the pillars that carry a value", () => {
    for (const u of units) {
      const got = dataset.pillars
        .map((p) => u.scores[p.key].value)
        .filter((v): v is number => v !== null);
      if (got.length === 0) {
        expect(u.scores.emergence.value, u.name).toBeNull();
        continue;
      }
      const mean = got.reduce((a, b) => a + b) / got.length;
      // Published to three decimals; assert the distance rather than reimplementing
      // the rounding, since a naive Math.round here has its own float artefacts.
      expect(Math.abs(u.scores.emergence.value! - mean), u.name).toBeLessThanOrEqual(
        0.0005 + 1e-9,
      );
    }
  });

  it("rounds a halfway emergence score up, the way a calculator does", () => {
    // 0.84 + 0.28 + 0.72 + 0.85 = 2.69, mean exactly 0.6725.
    const u = units.find((x) => x.id === "critical-minerals-green-metals")!;
    expect(u.scores.emergence.value).toBe(0.673);
  });

  it("skips a missing pillar rather than treating it as zero", () => {
    // Some rows carry no competitiveness or translation score, exactly as in the
    // reference design's "N/A — service sector" case.
    const partial = units.find(
      (u) =>
        u.scores.emergence.value !== null &&
        dataset.pillars.some((p) => u.scores[p.key].value === null),
    );
    expect(partial, "expected at least one partially scored row").toBeDefined();
    const present = dataset.pillars
      .map((p) => partial!.scores[p.key].value)
      .filter((v): v is number => v !== null);
    expect(present.length).toBeLessThan(4);
    expect(partial!.scores.emergence.value).toBeCloseTo(
      present.reduce((a, b) => a + b) / present.length,
      3,
    );
  });

  it("partitions the hierarchy: 87 domains and all 146 clusters, each in one row", () => {
    expect(dataset.domains).toHaveLength(87);
    expect(dataset.subdomains).toHaveLength(146);
    expect(dataset.sectors).toHaveLength(13);

    const domains = units.flatMap((u) => u.domains);
    expect(domains).toHaveLength(87);
    expect(new Set(domains).size).toBe(87);

    const subs = units.flatMap((u) => u.subdomains.map((s) => s.name));
    expect(subs).toHaveLength(146);
    expect(new Set(subs).size).toBe(146);

    const oneToOne = units.filter((u) => u.level === "domain");
    const grouped = units.filter((u) => u.level === "opportunity");
    expect(oneToOne.flatMap((u) => u.domains)).toHaveLength(62);
    expect(grouped.flatMap((u) => u.domains)).toHaveLength(25);
    for (const u of grouped) expect(u.domains.length, u.name).toBeGreaterThanOrEqual(1);
  });

  it("inherits flags from the domains a row is built from", () => {
    for (const u of units) {
      if (u.level === "wider") continue;
      expect(dataset.archetypes[u.flags!.code], u.flags!.code).toBeDefined();
      expect(u.archetype.name).toBe(dataset.archetypes[u.flags!.code]!.name);
    }
    // An opportunity's code is the OR of its members, matching the sheet's own
    // "max across constituent domains" basis for the pillar scores.
    const grouped = units.filter((u) => u.level === "opportunity" && u.domains.length > 1);
    expect(grouped.length).toBeGreaterThan(0);
    for (const u of grouped) {
      const members = u.domains
        .map((d) => units.find((x) => x.level === "domain" && x.name === d))
        .filter((x): x is Opportunity => x !== undefined);
      for (const m of members) {
        expect(Number(u.flags!.code), `${u.name} vs ${m.name}`).toBeGreaterThanOrEqual(0);
        for (const k of ["research", "capability", "demand"] as const) {
          if (m.flags![k]) expect(u.flags![k], `${u.name}.${k}`).toBe(true);
        }
      }
    }
  });

  it("has an analysis entry for every row", () => {
    for (const u of units) {
      expect(analysis[u.id]?.capability.text, u.id).toBeTruthy();
      expect(analysis[u.id]?.market.text, u.id).toBeTruthy();
    }
  });

  it("has a definition for every row", () => {
    for (const u of units) expect(u.definition, u.name).toBeTruthy();
  });
});

describe("filterUnits", () => {
  it("returns everything with an empty state, best emergence first", () => {
    const out = filterUnits(units, base(), analysis);
    expect(out).toHaveLength(90);
    expect(out[0]?.rank).toBe(1);
    expect(out[out.length - 1]?.rank).toBeNull();
  });

  it("reaches the hierarchy underneath a row through search", () => {
    // "perovskite" is a research cluster, not a row on this sheet.
    const out = filterUnits(units, base({ q: "perovskite" }), analysis);
    expect(out.length).toBeGreaterThan(0);
    expect(ids(out)).toContain("critical-minerals-green-metals");
  });

  it("matches a cross-cutting theme that is not a row name", () => {
    const out = filterUnits(units, base({ q: "semiconductors" }), analysis);
    expect(out.length).toBeGreaterThan(1);
  });

  it("treats multiple words as AND, not OR", () => {
    const wide = filterUnits(units, base({ q: "health" }), analysis);
    const narrow = filterUnits(units, base({ q: "health indigenous" }), analysis);
    expect(narrow.length).toBeLessThan(wide.length);
    expect(ids(narrow)).toContain("indigenous-health-community-controlled-services");
  });

  it("filters by level, sector, domain and research cluster", () => {
    const byLevel = filterUnits(units, base({ level: "opportunity" }), analysis);
    expect(byLevel).toHaveLength(19);

    const sector = "Engineering & Infrastructure";
    const bySector = filterUnits(units, base({ sector }), analysis);
    expect(bySector.length).toBeGreaterThan(0);
    expect(bySector.every((u) => u.sectors.includes(sector))).toBe(true);

    const byDomain = filterUnits(
      units,
      base({ domain: "Advancements in Battery Materials" }),
      analysis,
    );
    expect(ids(byDomain)).toEqual(["critical-minerals-green-metals"]);

    const bySub = filterUnits(
      units,
      base({ subdomain: "Perovskite Materials and Applications" }),
      analysis,
    );
    expect(ids(bySub)).toEqual(["critical-minerals-green-metals"]);
  });

  it("intersects filters rather than unioning them", () => {
    const sector = "Health & Medical Technology";
    const one = filterUnits(units, base({ sector }), analysis);
    const both = filterUnits(
      units,
      base({ sector, flags: { R: true, C: true, D: true } }),
      analysis,
    );
    expect(both.length).toBeLessThanOrEqual(one.length);
    expect(both.every((u) => u.sectors.includes(sector))).toBe(true);
    expect(both.every((u) => u.flags?.code === "111")).toBe(true);
  });

  it("excludes unscored rows while a metric range is narrowed", () => {
    const out = filterUnits(units, base({ metrics: { emergence: [0.4, 1] } }), analysis);
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((u) => (u.scores.emergence.value ?? -1) >= 0.4)).toBe(true);
    expect(out.some((u) => u.level === "wider")).toBe(false);

    const banded = filterUnits(units, base({ metrics: { demand: [0.2, 0.4] } }), analysis);
    expect(
      banded.every((u) => {
        const v = u.scores.demand.value;
        return v !== null && v >= 0.2 && v <= 0.4;
      }),
    ).toBe(true);
  });

  it("stacks two metric ranges", () => {
    const one = filterUnits(units, base({ metrics: { industry: [0.5, 1] } }), analysis);
    const two = filterUnits(
      units,
      base({ metrics: { industry: [0.5, 1], demand: [0.3, 1] } }),
      analysis,
    );
    expect(two.length).toBeLessThanOrEqual(one.length);
    expect(two.every((u) => (u.scores.demand.value ?? -1) >= 0.3)).toBe(true);
  });

  it("returns an empty list rather than throwing when nothing matches", () => {
    expect(filterUnits(units, base({ q: "zzzznotathing" }), analysis)).toEqual([]);
  });
});

describe("cascading hierarchy", () => {
  it("narrows the options at each level", () => {
    expect(domainsIn("")).toHaveLength(87);
    const inSector = domainsIn("Health & Medical Technology");
    expect(inSector.length).toBeGreaterThan(0);
    expect(inSector.length).toBeLessThan(87);

    expect(subdomainsIn("", "")).toHaveLength(146);
    const inDomain = subdomainsIn("", "Advancements in Battery Materials");
    expect(inDomain).toContain("Extraction and Separation Processes");
    expect(inDomain.length).toBeLessThan(146);
  });

  it("keeps a consistent selection and clears one that no longer fits", () => {
    const state = base({
      sector: "Engineering & Infrastructure",
      domain: "Advancements in Battery Materials",
      subdomain: "Extraction and Separation Processes",
    });
    // Restating the sector it already sits in changes nothing below.
    const kept = reconcileHierarchy(
      state,
      { sector: "Engineering & Infrastructure" },
      sectorOfDomain,
      domainOfSubdomain,
    );
    expect(kept.domain).toBeUndefined();
    expect(kept.subdomain).toBeUndefined();

    const dropped = reconcileHierarchy(
      state,
      { sector: "Agriculture & Food" },
      sectorOfDomain,
      domainOfSubdomain,
    );
    expect(dropped.domain).toBe("");
    expect(dropped.subdomain).toBe("");
  });

  it("clears a cluster when the domain above it changes", () => {
    const state = base({ subdomain: "Extraction and Separation Processes" });
    const patch = reconcileHierarchy(
      state,
      { domain: "Coral and Marine Ecosystems Studies" },
      sectorOfDomain,
      domainOfSubdomain,
    );
    expect(patch.subdomain).toBe("");

    // Its own domain leaves it alone.
    const same = reconcileHierarchy(
      state,
      { domain: "Advancements in Battery Materials" },
      sectorOfDomain,
      domainOfSubdomain,
    );
    expect(same.subdomain).toBeUndefined();
  });
});

describe("compareBy", () => {
  it("sorts a metric descending and sinks unscored rows to the bottom", () => {
    const out = [...units].sort(compareBy("demand"));
    const values = out.map((u) => u.scores.demand.value);
    const withValue = values.filter((v): v is number => v !== null);
    expect(values.findIndex((v) => v === null)).toBe(withValue.length);
    for (let i = 1; i < withValue.length; i++) {
      expect(withValue[i - 1]!).toBeGreaterThanOrEqual(withValue[i]!);
    }
  });

  it("puts XL size bands before L and unsized rows last", () => {
    const out = [...units].sort(compareBy("size"));
    expect(out[0]?.size?.startsWith("XL")).toBe(true);
    expect(out[out.length - 1]?.size).toBeNull();
  });

  it("orders by rank with the unranked wider set last", () => {
    const out = [...units].sort(compareBy("rank"));
    expect(out[0]?.rank).toBe(1);
    expect(out.slice(-9).every((u) => u.level === "wider")).toBe(true);
  });
});

describe("readings", () => {
  it("gives every scored metric a sentence and every unscored one none", () => {
    for (const u of units) {
      for (const key of METRIC_KEYS) {
        const reading = metricReading(u, key);
        if (u.scores[key].band === null) expect(reading, `${u.name}.${key}`).toBeNull();
        else expect(reading, `${u.name}.${key}`).toBeTruthy();
      }
    }
  });

  it("opens the emergence reading with the position in the field", () => {
    const top = units.find((u) => u.rank === 1)!;
    expect(emergenceReading(top)).toMatch(/^Ranked 1 of 81 — top 15%\./);
    const wider = units.find((u) => u.level === "wider")!;
    expect(emergenceReading(wider)).toBeNull();
  });

  it("buckets percentiles at the boundaries", () => {
    expect(percentilePhrase(1, 81)).toBe("top 15%");
    expect(percentilePhrase(12, 81)).toBe("top 15%");
    expect(percentilePhrase(13, 81)).toBe("top third");
    expect(percentilePhrase(27, 81)).toBe("top third");
    expect(percentilePhrase(40, 81)).toBe("middle of the field");
    expect(percentilePhrase(54, 81)).toBe("middle of the field");
    expect(percentilePhrase(60, 81)).toBe("bottom third");
    expect(percentilePhrase(81, 81)).toBe("bottom 15%");
  });
});

describe("togglePick", () => {
  it("adds, removes, and caps at three by dropping the oldest", () => {
    let picked = togglePick([], "a");
    expect(picked).toEqual(["a"]);
    picked = togglePick(picked, "a");
    expect(picked).toEqual([]);
    picked = ["a", "b", "c"];
    expect(togglePick(picked, "d")).toEqual(["b", "c", "d"]);
    expect(togglePick(picked, "d")).toHaveLength(MAX_PANES);
  });
});

describe("URL round-trip", () => {
  it("survives a full state going out and coming back", () => {
    const state = base({
      q: "battery",
      level: "opportunity",
      sector: "Engineering & Infrastructure",
      domain: "Advancements in Battery Materials",
      subdomain: "Perovskite Materials and Applications",
      theme: "Clean energy & grid",
      sort: "demand",
      flags: { R: true, C: false, D: true },
      metrics: { research: [0.2, 1], demand: [0, 0.55] },
      picked: ["critical-minerals-green-metals", "regtech"],
    });
    const back = paramsToState(stateToParams(state), new Set(ids(units)));
    expect(back).toEqual(state);
  });

  it("drops unknown ids and rejects invalid sort, level and metric params", () => {
    const p = new URLSearchParams(
      "c=made-up,regtech&sort=drop%20table&level=nonsense&m=bogus:0-1,demand:0.9-0.1,research:0.4-2",
    );
    const back = paramsToState(p, new Set(ids(units)));
    expect(back.picked).toEqual(["regtech"]);
    expect(back.sort).toBe("rank");
    expect(back.level).toBe("");
    // bogus key dropped, reversed range dropped, out-of-bounds max clamped.
    expect(back.metrics).toEqual({ research: [0.4, 1] });
  });

  it("omits defaults so a clean view has a clean URL", () => {
    expect(stateToParams(base()).toString()).toBe("");
    expect(activeFilterCount(base())).toBe(0);
  });

  it("counts what is narrowing the list", () => {
    const state = base({
      q: "x",
      sector: "Agriculture & Food",
      flags: { R: true, C: true, D: false },
      metrics: { demand: [0.5, 1] },
    });
    expect(activeFilterCount(state)).toBe(5);
  });
});
