import Link from "next/link";
import ArchetypeMark, { archetypeTone } from "./ArchetypeMark";
import FlagStamp from "./FlagStamp";
import MetricPanel from "./MetricPanel";
import { analysis, dataset, levelLabel } from "@/lib/data";
import { content } from "@/lib/content";
import { caveats } from "@/lib/readings";
import type { Blurb, Opportunity } from "@/lib/types";

function provenanceFor(blurb: Blurb): string {
  if (blurb.source !== "ai") return content.provenance.derived;
  return blurb.reviewed ? content.provenance.ai : content.provenance.aiUnreviewed;
}

function Narrative({ blurb, eyebrow }: { blurb: Blurb | undefined; eyebrow: string }) {
  if (!blurb?.text) return null;
  return (
    <div className="sub">
      <p className="eyebrow eyebrow--sub">{eyebrow}</p>
      <p className="prose">{blurb.text}</p>
      <p className="srcline">{provenanceFor(blurb)}</p>
    </div>
  );
}

export default function UnitCard({
  unit,
  onClose,
  linkToPage = true,
}: {
  unit: Opportunity;
  onClose?: () => void;
  linkToPage?: boolean;
}) {
  const u = unit;
  const blurbs = analysis[u.id];
  const notes = caveats(u);
  const sizeDef = u.size ? dataset.sizeDefs[u.size.replace("†", "")] : undefined;
  const scored = dataset.counts.emergence;

  return (
    <article className="card">
      <div className="card-head">
        <div className="card-title">
          <h2>
            {linkToPage ? (
              <Link href={`/unit/${u.id}/`} className="card-link">
                {u.name}
              </Link>
            ) : (
              u.name
            )}
          </h2>
          {onClose && (
            <button
              className="close"
              type="button"
              onClick={onClose}
              aria-label={`Remove ${u.name} from the comparison`}
            >
              ×
            </button>
          )}
        </div>
        <div className="tags">
          <span className={`tag tag--arch tone-${archetypeTone(u.flags)}`}>
            <ArchetypeMark flags={u.flags} />
            {u.archetype.name}
          </span>
          {u.rank !== null && (
            <span className="tag tag--rank">
              Ranked #{u.rank} of {scored}
            </span>
          )}
          {u.sectors.map((s) => (
            <span className="tag" key={s} title={s}>
              {s}
            </span>
          ))}
          {u.size && (
            <span
              className="tag"
              title={sizeDef ? `${sizeDef.turnover} — ${sizeDef.reading}` : undefined}
            >
              Size {u.size}
            </span>
          )}
          {u.priority && <span className="tag">Priority cohort</span>}
          <span className="tag tag--level">{levelLabel(u.level)}</span>
          {u.themes.map((t) => (
            <span className="tag tag--theme" key={t} title={t}>
              {t}
            </span>
          ))}
        </div>
      </div>

      {u.definition && (
        <div className="sec">
          <p className="eyebrow">Sector definition</p>
          <p className="defn">{u.definition}</p>
        </div>
      )}

      <div className="sec">
        <p className="eyebrow">Supply &amp; demand profile</p>
        <div className="panels">
          <MetricPanel unit={u} metric={dataset.emergence} subPillars />
          <MetricPanel unit={u} metric={dataset.demand} />
        </div>
      </div>

      <div className="sec">
        <p className="eyebrow">Policy prescription</p>
        <div className={`presc tone-${archetypeTone(u.flags)}`}>
          <ArchetypeMark flags={u.flags} />
          <div>
            <p className="presc-name">
              {u.archetype.name}
              <FlagStamp flags={u.flags} />
            </p>
            <p className="prose">{u.archetype.text}</p>
          </div>
        </div>
      </div>

      {(u.domains.length > 0 || u.subdomains.length > 0) && (
        <div className="sec">
          <p className="eyebrow">Constituent domains &amp; research clusters</p>
          {u.domains.length > 0 && <p className="prose">{u.domains.join(" · ")}</p>}
          {u.subdomains.length > 0 && (
            <ul className="members">
              {u.subdomains.map((s) => (
                <li key={s.name}>
                  <span className="mnum">#{s.publishedRank}</span>
                  {s.name}
                </li>
              ))}
            </ul>
          )}
          <p className="srcline">
            Numbers are each cluster&rsquo;s place in the source&rsquo;s own 1&ndash;146 ranking
            of research clusters, which is a different unit from the sectors ranked here.
          </p>
        </div>
      )}

      {(blurbs?.capability.text || blurbs?.market.text) && (
        <div className="sec">
          <p className="eyebrow">Analysis</p>
          <Narrative blurb={blurbs?.capability} eyebrow="Capability assessment" />
          <Narrative blurb={blurbs?.market} eyebrow="Demand drivers" />
        </div>
      )}

      {notes.length > 0 && (
        <div className="sec">
          <p className="eyebrow eyebrow--warn">Data sensitivities</p>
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
