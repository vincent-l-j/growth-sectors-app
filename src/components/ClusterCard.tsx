import Link from "next/link";
import FlagStamp from "./FlagStamp";
import ScoreRow from "./ScoreRow";
import { analysis, bandClass, bandLabel, dataset, fmtScore } from "@/lib/data";
import { content } from "@/lib/content";
import type { Blurb, Cluster } from "@/lib/types";

const DAGGER = "\u2020";

/** Every caveat that applies to this specific cluster, in one place. */
function caveats(c: Cluster): string[] {
  const notes: string[] = [];
  if (c.scores.attractiveness.value === null) {
    notes.push(
      "Ranked, but no composite score is published for this cluster. Its position is not " +
        "backed by the same calculation as the others.",
    );
  }
  if (c.dataNote) notes.push(c.dataNote);
  if (!c.inDomainTaxonomy) {
    notes.push(
      "Outside the 87-domain taxonomy: no sector classification and no size-of-prize band.",
    );
  }
  if (c.size?.includes(DAGGER)) {
    notes.push(
      "Size band marked with a dagger: inferred by the workbook from market evidence, not " +
        "taken from the original report's own sizing.",
    );
  }
  if (c.domainScores?.basis.startsWith("opportunity-max")) {
    notes.push(
      "The 87-row scoring for this cluster takes the maximum across grouped clusters, so it " +
        "reads higher than the cluster on its own would.",
    );
  }
  return notes;
}

/**
 * The workbook scores these clusters twice and the two scorings disagree. Rather
 * than picking one silently, show the gap wherever it is big enough to change a
 * reading. 0.08 is roughly half a quintile on most pillars.
 */
const DIVERGENCE_THRESHOLD = 0.08;

function divergences(c: Cluster): string[] {
  if (!c.domainScores) return [];
  const d = c.domainScores;
  return dataset.pillars.flatMap((p) => {
    const mine = c.scores[p.key].value;
    const theirs = d[p.key];
    if (mine === null || theirs === null) return [];
    if (Math.abs(mine - theirs) < DIVERGENCE_THRESHOLD) return [];
    return [`${p.label} ${fmtScore(mine)} \u2192 ${theirs.toFixed(2)}`];
  });
}

function provenanceFor(blurb: Blurb): string {
  if (blurb.source !== "ai") return content.provenance.derived;
  return blurb.reviewed ? content.provenance.ai : content.provenance.aiUnreviewed;
}

function Narrative({ blurb, eyebrow }: { blurb: Blurb | undefined; eyebrow: string }) {
  if (!blurb?.text) return null;
  return (
    <div className="sec">
      <p className="eyebrow">{eyebrow}</p>
      <p className="prose">{blurb.text}</p>
      <p className="srcline">{provenanceFor(blurb)}</p>
    </div>
  );
}

export default function ClusterCard({
  cluster,
  onClose,
  linkToPage = true,
}: {
  cluster: Cluster;
  onClose?: () => void;
  linkToPage?: boolean;
}) {
  const c = cluster;
  const composite = c.scores.attractiveness;
  const blurbs = analysis[c.id];
  const notes = caveats(c);
  const diffs = divergences(c);
  const sizeDef = c.size ? dataset.sizeDefs[c.size.replace(DAGGER, "")] : undefined;

  return (
    <article className="card">
      <div className="card-head">
        <div className="card-title">
          <h2>
            {linkToPage ? (
              <Link href={`/cluster/${c.id}/`} className="card-link">
                {c.name}
              </Link>
            ) : (
              c.name
            )}
          </h2>
          {onClose && (
            <button
              className="close"
              type="button"
              onClick={onClose}
              aria-label={`Remove ${c.name} from the comparison`}
            >
              ×
            </button>
          )}
        </div>
        <div className="tags">
          <span className="tag tag--arch">
            <FlagStamp flags={c.flags} large />
            {c.archetype.name}
          </span>
          <span className="tag tag--rank">
            Ranked {c.rank} of {dataset.clusters.length}
          </span>
          {c.sector && <span className="tag">{c.sector}</span>}
          {c.size && (
            <span
              className="tag"
              title={sizeDef ? `${sizeDef.turnover} — ${sizeDef.reading}` : undefined}
            >
              Size {c.size}
            </span>
          )}
          {c.priority && <span className="tag">Priority cohort</span>}
          {c.themes.map((t) => (
            <span className="tag tag--theme" key={t}>
              {t}
            </span>
          ))}
        </div>
      </div>

      {c.definition && (
        <div className="sec">
          <p className="eyebrow">What this cluster covers</p>
          <p className="defn">{c.definition}</p>
        </div>
      )}

      <div className="sec">
        <p className="eyebrow">Overall attractiveness</p>
        <div className="composite">
          <span className={`bignum${composite.value === null ? " na" : ""}`}>
            {composite.value === null ? "n/a" : fmtScore(composite.value)}
          </span>
          <div className="composite-meta">
            <span className={`band ${bandClass(composite.band)}`}>
              {bandLabel(composite.band)}
            </span>
            <p className="srcline">
              {composite.rank !== null
                ? `Rank ${composite.rank} of ${dataset.counts.attractiveness} scored clusters. `
                : ""}
              {dataset.composite.help}
            </p>
          </div>
        </div>
      </div>

      <div className="sec">
        <p className="eyebrow">The five pillars</p>
        <ul className="pillars">
          {dataset.pillars.map((p) => (
            <ScoreRow key={p.key} cluster={c} pillar={p} />
          ))}
        </ul>
        <p className="srcline">
          Bars show the raw 0–1 score. Vertical ticks mark the quintile boundaries for that
          pillar across this set.
        </p>
      </div>

      <div className="sec">
        <p className="eyebrow">Three-flag screen · {c.flags.code}</p>
        <p className="prose">
          <strong>{c.archetype.name}.</strong> {c.archetype.text}
        </p>
      </div>

      <Narrative blurb={blurbs?.capability} eyebrow="Reading the numbers" />
      <Narrative blurb={blurbs?.market} eyebrow="The market ahead" />

      {diffs.length > 0 && c.domainScores && (
        <div className="sec">
          <p className="eyebrow">Where the 87-row scoring differs</p>
          <p className="altscores">
            {diffs.map((d) => (
              <span key={d}>
                {d}
                <br />
              </span>
            ))}
          </p>
          <p className="srcline">
            Basis: {c.domainScores.basis}. The site uses the 146-row figure on the left of each
            pair.
          </p>
        </div>
      )}

      {notes.length > 0 && (
        <div className="sec">
          <p className="eyebrow eyebrow--warn">Handle with care</p>
          <ul className="notes">
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}
