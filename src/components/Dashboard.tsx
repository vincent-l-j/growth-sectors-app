"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ClusterList, Controls } from "./Controls";
import ClusterCard from "./ClusterCard";
import { analysis, clusters, getCluster } from "@/lib/data";
import {
  EMPTY_STATE,
  filterClusters,
  paramsToState,
  stateToParams,
  togglePick,
} from "@/lib/filter";
import type { ViewState } from "@/lib/types";

const VALID_IDS = new Set(clusters.map((c) => c.id));

function EmptyPane() {
  return (
    <div className="blank">
      <h2>Pick a cluster to begin</h2>
      <p>Choose up to three from the list and they open side by side, aligned row for row.</p>
      <ul>
        <li>
          Search matches names, definitions, sectors and cross-cutting themes — typing{" "}
          <em>semiconductors</em> returns the clusters tagged to it, even though no cluster is
          called that.
        </li>
        <li>
          The three squares are the source&rsquo;s own screen: research emerging, capability
          present, demand present. Filter on any combination.
        </li>
        <li>Sort by rank, by any single pillar, or by size of prize.</li>
      </ul>
    </div>
  );
}

export default function Dashboard() {
  const [state, setState] = useState<ViewState>(EMPTY_STATE);

  // The page is prerendered to static HTML, so window does not exist during the
  // build. Reading the URL in an effect keeps server and first client render
  // identical and avoids a hydration mismatch; the shareable link is restored
  // one frame later.
  useEffect(() => {
    setState(paramsToState(new URLSearchParams(window.location.search), VALID_IDS));
  }, []);

  useEffect(() => {
    const qs = stateToParams(state).toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  }, [state]);

  const patch = useCallback((p: Partial<ViewState>) => setState((s) => ({ ...s, ...p })), []);
  const reset = useCallback(() => setState(EMPTY_STATE), []);
  const toggle = useCallback(
    (id: string) => setState((s) => ({ ...s, picked: togglePick(s.picked, id) })),
    [],
  );

  const rows = useMemo(() => filterClusters(clusters, state, analysis), [state]);
  const panes = state.picked.map(getCluster).filter((c) => c !== undefined);

  return (
    <>
      <Controls state={state} onChange={patch} onReset={reset} />
      <main className="shell">
        <ClusterList rows={rows} picked={state.picked} onToggle={toggle} />
        <section className="compare" aria-label="Comparison">
          <div className="panes" data-n={panes.length}>
            {panes.length === 0 ? (
              <EmptyPane />
            ) : (
              panes.map((c) => (
                <ClusterCard key={c.id} cluster={c} onClose={() => toggle(c.id)} />
              ))
            )}
          </div>
        </section>
      </main>
    </>
  );
}
