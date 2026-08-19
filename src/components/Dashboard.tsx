"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Controls, FilterChips, UnitList } from "./Controls";
import UnitCard from "./UnitCard";
import { analysis, dataset, getUnit, units } from "@/lib/data";
import {
  EMPTY_STATE,
  filterUnits,
  paramsToState,
  reconcileHierarchy,
  stateToParams,
  togglePick,
} from "@/lib/filter";
import type { ViewState } from "@/lib/types";

const VALID_IDS = new Set(units.map((u) => u.id));
const SECTOR_OF_DOMAIN = new Map(dataset.domains.map((d) => [d.name, d.sector]));
const DOMAIN_OF_SUBDOMAIN = new Map(dataset.subdomains.map((s) => [s.name, s.domain]));

function EmptyPane() {
  return (
    <div className="blank">
      <h2>Pick a sector to begin</h2>
      <p>Choose up to three from the list and they open side by side, aligned row for row.</p>
      <ul>
        <li>
          The unit here is the workbook&rsquo;s market-facing layer: 19 grouped opportunities,
          62 single domains, and 9 wider-set sectors the source named without scoring.
        </li>
        <li>
          Search reaches the hierarchy underneath — typing <em>perovskite</em> finds the
          opportunity that contains it, even though no sector is called that.
        </li>
        <li>
          Filter by sector, domain or research cluster, or narrow any metric to a range. Sort by
          emergence rank, by any single metric, or by size of prize.
        </li>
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

  const patch = useCallback(
    (p: Partial<ViewState>) =>
      setState((s) => ({
        ...s,
        ...reconcileHierarchy(
          s,
          p,
          (d) => SECTOR_OF_DOMAIN.get(d),
          (sub) => DOMAIN_OF_SUBDOMAIN.get(sub),
        ),
      })),
    [],
  );
  const reset = useCallback(() => setState(EMPTY_STATE), []);
  const toggle = useCallback(
    (id: string) => setState((s) => ({ ...s, picked: togglePick(s.picked, id) })),
    [],
  );

  const rows = useMemo(() => filterUnits(units, state, analysis), [state]);
  const panes = state.picked.map(getUnit).filter((u) => u !== undefined);

  return (
    <>
      <Controls
        state={state}
        onChange={patch}
        onReset={reset}
        shown={rows.length}
        total={units.length}
      />
      <FilterChips state={state} onChange={patch} onReset={reset} />
      <main className="shell">
        <UnitList rows={rows} picked={state.picked} onToggle={toggle} total={units.length} />
        <section className="compare" aria-label="Comparison">
          <div className="panes" data-n={panes.length}>
            {panes.length === 0 ? (
              <EmptyPane />
            ) : (
              panes.map((u) => <UnitCard key={u.id} unit={u} onClose={() => toggle(u.id)} />)
            )}
          </div>
        </section>
      </main>
    </>
  );
}
