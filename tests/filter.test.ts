import { describe, expect, it } from "vitest";
import { analysis, clusters, dataset } from "@/lib/data";
import {
  EMPTY_STATE,
  MAX_PANES,
  compareBy,
  filterClusters,
  paramsToState,
  stateToParams,
  togglePick,
} from "@/lib/filter";
import type { ViewState } from "@/lib/types";

const base = (patch: Partial<ViewState> = {}): ViewState => ({ ...EMPTY_STATE, ...patch });
const ids = (list: { id: string }[]) => list.map((c) => c.id);

describe("dataset integrity", () => {
  it("carries every cluster with a unique id", () => {
    expect(clusters).toHaveLength(146);
    expect(new Set(ids(clusters)).size).toBe(146);
  });

  it("has an analysis entry for every cluster", () => {
    for (const c of clusters) {
      expect(analysis[c.id]?.capability.text, c.id).toBeTruthy();
      expect(analysis[c.id]?.market.text, c.id).toBeTruthy();
    }
  });

  it("only uses flag codes the archetype table knows about", () => {
    for (const c of clusters) {
      expect(dataset.archetypes[c.flags.code], c.flags.code).toBeDefined();
    }
  });
});

describe("filterClusters", () => {
  it("returns everything with an empty state, ordered by rank", () => {
    const out = filterClusters(clusters, base(), analysis);
    expect(out).toHaveLength(146);
    expect(out[0]?.rank).toBe(1);
  });

  it("matches a cross-cutting theme that is not a cluster name", () => {
    // The whole point of the theme layer: "semiconductors" is not a cluster.
    const out = filterClusters(clusters, base({ q: "semiconductors" }), analysis);
    expect(out.length).toBeGreaterThan(1);
    expect(ids(out)).toContain("photonic-and-optical-devices");
    expect(ids(out)).not.toContain("neonatal-respiratory-health-research");
  });

  it("treats multiple words as AND, not OR", () => {
    const wide = filterClusters(clusters, base({ q: "health" }), analysis);
    const narrow = filterClusters(clusters, base({ q: "health indigenous" }), analysis);
    expect(narrow.length).toBeLessThan(wide.length);
    expect(ids(narrow)).toContain("indigenous-health-education-and-rights");
  });

  it("intersects filters rather than unioning them", () => {
    const sector = filterClusters(
      clusters,
      base({ sector: "Health & Medical Technology" }),
      analysis,
    );
    const both = filterClusters(
      clusters,
      base({ sector: "Health & Medical Technology", flags: { R: true, C: true, D: true } }),
      analysis,
    );
    expect(both.length).toBeLessThanOrEqual(sector.length);
    expect(both.every((c) => c.sector === "Health & Medical Technology")).toBe(true);
    expect(both.every((c) => c.flags.code === "111")).toBe(true);
  });

  it("returns an empty list rather than throwing when nothing matches", () => {
    expect(filterClusters(clusters, base({ q: "zzzznotathing" }), analysis)).toEqual([]);
  });
});

describe("compareBy", () => {
  it("sorts a pillar descending and sinks unscored clusters to the bottom", () => {
    const out = [...clusters].sort(compareBy("demand"));
    const values = out.map((c) => c.scores.demand.value);
    const scored = values.filter((v): v is number => v !== null);
    const firstNullAt = values.findIndex((v) => v === null);
    expect(firstNullAt).toBe(scored.length);
    for (let i = 1; i < scored.length; i++) {
      expect(scored[i - 1]!).toBeGreaterThanOrEqual(scored[i]!);
    }
  });

  it("puts XL size bands before L and unsized clusters last", () => {
    const out = [...clusters].sort(compareBy("size"));
    expect(out[0]?.size?.startsWith("XL")).toBe(true);
    expect(out[out.length - 1]?.size).toBeNull();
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
      sector: "Engineering & Infrastructure",
      theme: "Clean energy & grid",
      sort: "demand",
      flags: { R: true, C: false, D: true },
      picked: ["advancements-in-battery-materials", "microgrid-control-and-optimization"],
    });
    const back = paramsToState(stateToParams(state), new Set(ids(clusters)));
    expect(back).toEqual(state);
  });

  it("drops unknown cluster ids and rejects an invalid sort key", () => {
    const p = new URLSearchParams(
      "c=made-up,advancements-in-battery-materials&sort=drop%20table",
    );
    const back = paramsToState(p, new Set(ids(clusters)));
    expect(back.picked).toEqual(["advancements-in-battery-materials"]);
    expect(back.sort).toBe("rank");
  });

  it("omits defaults so a clean view has a clean URL", () => {
    expect(stateToParams(base()).toString()).toBe("");
  });
});
