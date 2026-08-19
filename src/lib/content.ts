/**
 * Fixed supporting text. Edit here — no component needs to change.
 * Kept out of the JSON data files on purpose: this is editorial copy that a
 * human writes, not something the Python builders generate.
 */

import type { MetricKey } from "./types";

export interface AboutSection {
  h: string;
  p: string;
}

/**
 * One plain-language sentence per metric per band, weakest to strongest. These
 * are what the card shows under each figure, in place of restating the decimal.
 * src/lib/readings.ts picks the sentence; nothing here knows about a unit.
 */
type BandCopy = [string, string, string, string, string];

const readings: Record<MetricKey, BandCopy> = {
  complexity: [
    "Australia has no real competitive position here. Any capability would have to be built " +
      "from a standing start.",
    "Australia's competitive position is thin. What exists is peripheral to where global value " +
      "is created.",
    "Australia has some competitive presence but it is partial — we participate in parts of " +
      "this market without anchoring any of them.",
    "Australia has a strong competitive foothold and real assets to build on. We are adjacent " +
      "to where global value is being created.",
    "Australia holds a genuinely differentiated competitive position, on capability that is " +
      "hard for others to replicate quickly.",
  ],
  research: [
    "There is almost no Australian research base here. Nothing is emerging that investment " +
      "could amplify.",
    "Australian research activity is slight and not growing quickly enough to change our " +
      "standing.",
    "Australian research activity exists but is not yet substantial. We have a presence " +
      "without being a major contributor.",
    "Australian research here is strong and visibly growing relative to world activity.",
    "Australia has deep, internationally respected research capability here. Our institutions " +
      "are genuine contributors to global knowledge in this field.",
  ],
  industry: [
    "No existing Australian industry structure fits this sector. Scaling would mean building " +
      "the industrial base first.",
    "Australian industry is poorly aligned to what this sector needs. The gap is structural, " +
      "not incremental.",
    "Australia's industry connects to this sector but the fit is not seamless. Some adaptation " +
      "would be needed to fully benefit.",
    "Australian industry is well matched to what this sector needs and could absorb growth " +
      "without being rebuilt.",
    "Australia already has the industrial base this sector runs on. Capacity, supply chains " +
      "and buyers are in place.",
  ],
  invention: [
    "Very little activity is being captured as commercial IP. Without action, the economic " +
      "value will be realised by others.",
    "Translation into protectable IP is weak. Knowledge is being produced faster than it is " +
      "being claimed.",
    "The gap between knowledge creation and commercial application is significant. Research is " +
      "not yet converting into IP at scale — the most common point where value leaks offshore.",
    "Research here converts into protectable IP at a healthy rate, with Australian parties on " +
      "the filings.",
    "Translation is a genuine strength: this sector reliably turns research into IP that " +
      "Australian parties own.",
  ],
  demand: [
    "No meaningful international demand signal. Any case here has to rest on something other " +
      "than market pull.",
    "The international demand signal is weak. Buyers exist but are neither numerous nor " +
      "growing.",
    "Moderate global demand. The pull is real but not decisive on its own.",
    "Clear and meaningful global demand. International markets are actively seeking what this " +
      "sector produces, broad enough to support sustained investment.",
    "Among the highest demand signals in the set. Major global trends are converging on what " +
      "this sector produces, and the demand is demonstrably forming now rather than " +
      "speculative.",
  ],
  emergence: [
    "Australian capability across the four pillars is weak on every side. This is not a " +
      "candidate for investment on the strength of the screen.",
    "Australian capability is limited. Investment would be creating a base rather than " +
      "building on one.",
    "Australian capability is present but not distinguished. Investment would need to build " +
      "substantial new foundations rather than amplify existing strengths.",
    "Australia has meaningful capability but is not yet in the leading tier. The foundations " +
      "exist; the question is whether they are deep enough to support a distinctive " +
      "competitive position.",
    "Australia has a well-developed, internationally active capability base. A credible " +
      "foundation for commercial or policy investment.",
  ],
};

export const content = {
  title: "Australia's Future Growth Sectors",
  tagline:
    "90 growth sectors, scored on four capability pillars and global demand. Search, filter " +
    "and compare up to three side by side.",

  readings,

  /** Prefixes the emergence reading, so a figure always arrives with its position. */
  percentile: {
    top: "top 15%",
    upper: "top third",
    middle: "middle of the field",
    lower: "bottom third",
    bottom: "bottom 15%",
  },

  about: [
    {
      h: "What this is",
      p:
        "A browsable version of a screening exercise that scored Australian research and " +
        "industrial capability against five measures — competitiveness, research foundations, " +
        "industrial alignment, commercial translation and global demand. The unit here is the " +
        "workbook's market-facing layer: 19 grouped opportunities, 62 single domains and 9 " +
        "wider-set sectors the source named without scoring.",
    },
    {
      h: "How to read a score",
      p:
        "Pillar scores are already normalised to a 0-1 range in the source, so the decimal on " +
        "its own means little. What matters is position: each score is banded into quintiles " +
        "against the other scored rows, and the band is what the bar and the label show. A " +
        "0.28 that sits in the top quintile is a strong result even though it looks middling " +
        "on a 0-1 scale.",
    },
    {
      h: "The emergence score is ours, not the report's",
      p:
        "The sector emergence score is the mean of the four supply-side pillars, computed by " +
        "this site, and it drives the ranking. The source publishes a composite only for its " +
        "146 research clusters, and that composite is not a function of the pillars — it " +
        "cannot be recovered or carried to this layer. Global demand is deliberately outside " +
        "the mean: supply-side capability and market pull answer different questions.",
    },
    {
      h: "Where the numbers come from",
      p:
        "Opportunity rows take their pillar scores as the maximum across the domains they " +
        "group, per the source's own footnote, so they read higher than any single domain " +
        "would. The three-flag screen and the constituent research clusters are inherited " +
        "through the workbook's own domain hierarchy. Size-of-prize bands are " +
        "order-of-magnitude, and most carry a dagger, meaning the workbook inferred the band " +
        "rather than taking it from the original report's sizing.",
    },
    {
      h: "Known limits",
      p:
        "Nine wider-set rows carry no pillar scores at all and cannot be ranked. Some rows " +
        "have no competitiveness or translation score, in which case the emergence score is " +
        "the mean of the pillars that do carry one. Definitions describe market structure and " +
        "are drafts pending review by someone who knows the source report. Each card surfaces " +
        "the caveats that apply to it.",
    },
  ] satisfies AboutSection[],

  provenance: {
    derived: "Written by rule from the scores on this page. No external facts, no model call.",
    ai:
      "Drafted by a language model at build time from the scores on this page, then committed " +
      "to the repository. Not generated live.",
    aiUnreviewed: "Drafted by a language model at build time. Not yet checked by a human.",
  },

  footerNote:
    "Source: Australia Future Growth Sectors workbook. Figures are reproduced as published; " +
    "the emergence score, band assignments, three-flag glosses and narrative text are added " +
    "by this site.",
} as const;
