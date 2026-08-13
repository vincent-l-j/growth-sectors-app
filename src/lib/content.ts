/**
 * Fixed supporting text. Edit here — no component needs to change.
 * Kept out of the JSON data files on purpose: this is editorial copy that a
 * human writes, not something the Python builders generate.
 */

export interface AboutSection {
  h: string;
  p: string;
}

export const content = {
  title: "Australia's Future Growth Sectors",
  tagline:
    "146 research clusters, scored on five pillars. Search, sort, and compare up to three side by side.",

  about: [
    {
      h: "What this is",
      p:
        "A browsable version of a screening exercise that scored 146 Australian research " +
        "clusters against five pillars — research emergence, commercial translation, industrial " +
        "alignment, economic complexity and global demand — and ranked them on a composite. " +
        "Every number shown here comes from the source workbook. Nothing on this site is an " +
        "estimate produced by the site itself.",
    },
    {
      h: "How to read a score",
      p:
        "Pillar scores are already normalised to a 0-1 range in the source, so the decimal on " +
        "its own means little. What matters is position: each score is banded into quintiles " +
        "against the other clusters in this set, and the band is what the bar and the label " +
        "show. A 0.55 that sits in the top quintile is a strong result even though it looks " +
        "middling on a 0-1 scale.",
    },
    {
      h: "The three-flag screen",
      p:
        "The source assigns every cluster three binary flags: is research emerging (R), does " +
        "an industrial and IP capability already exist (C), and is there a global demand " +
        "signal (D). Eight combinations are possible and each implies a different question. " +
        "The flags come from the source; the short reading attached to each combination is " +
        "this site's plain-language gloss, not the source's wording.",
    },
    {
      h: "Two levels of data, and where they disagree",
      p:
        "The workbook holds two scorings of the same clusters — a 146-row set and an 87-row " +
        "set with sector and size-of-prize metadata attached. They rank clusters almost " +
        "identically on research and industry, but they disagree materially on some rows, " +
        "and on global demand they diverge more broadly. This site uses the 146-row scoring " +
        "throughout, because it is the only one that covers every cluster and carries the " +
        "published ranking. Where an 87-row figure exists and differs, the card shows it.",
    },
    {
      h: "Known limits",
      p:
        "Size-of-prize bands are order-of-magnitude, not dollar-exact, and most are marked " +
        "with a dagger, meaning the workbook inferred them rather than taking them from the " +
        "original report's own market sizing. 26 clusters carry a rank but no composite score. " +
        "Two rows are flagged in the source for a possible column-alignment error. 59 clusters " +
        "sit outside the 87-domain taxonomy and so have no sector or size band. Each card " +
        "surfaces the caveats that apply to it.",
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
    "band assignments, three-flag glosses and narrative text are added by this site.",
} as const;
