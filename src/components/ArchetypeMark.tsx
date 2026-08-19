import type { Flags } from "@/lib/types";

/**
 * One glyph per three-flag code, so the prescription reads as a mark before it
 * reads as words. The icon never carries meaning on its own — the archetype name
 * always sits next to it — so it is aria-hidden.
 */
const PATHS: Record<string, React.ReactNode> = {
  // Scale — trending up
  "111": (
    <>
      <path d="M2 11.5 6 7l3 2.5 5-6" />
      <path d="M10.5 3.5H14V7" />
    </>
  ),
  // Hold and watch — an eye
  "110": (
    <>
      <path d="M1.5 8S3.9 4.5 8 4.5 14.5 8 14.5 8 12.1 11.5 8 11.5 1.5 8 1.5 8Z" />
      <circle cx="8" cy="8" r="1.6" />
    </>
  ),
  // Build the base — stacked layers
  "101": (
    <>
      <path d="M8 2 14 5l-6 3-6-3 6-3Z" />
      <path d="M2 9.5l6 3 6-3" />
    </>
  ),
  // Early stage — a seedling
  "100": (
    <>
      <path d="M8 13.5V7" />
      <path d="M8 7C8 4.8 6.4 3 4.2 3 4.2 5.2 5.8 7 8 7Z" />
      <path d="M8 7c0-2.2 1.6-4 3.8-4C11.8 5.2 10.2 7 8 7Z" />
    </>
  ),
  // Commercialise now — straight ahead
  "011": (
    <>
      <path d="M2.5 8h10" />
      <path d="M9.5 5l3 3-3 3" />
    </>
  ),
  // Defend — a shield
  "010": <path d="M8 2.2l5 1.8v4c0 2.6-2 4.6-5 5.8-3-1.2-5-3.2-5-5.8V4l5-1.8Z" />,
  // Partner or import — two ways
  "001": (
    <>
      <path d="M2.5 6h11M11 3.5 13.5 6 11 8.5" />
      <path d="M13.5 11h-11M5 8.5 2.5 11 5 13.5" />
    </>
  ),
  // No current case — nothing to act on
  "000": <path d="M3.5 8h9" />,
};

/** Wider-set rows carry no code at all. */
const UNSCREENED = (
  <>
    <circle cx="8" cy="8" r="5.5" />
    <path d="M5.5 8h5" />
  </>
);

/** Colour families, so the pill reads before it is read. */
const TONE: Record<string, string> = {
  "111": "go",
  "011": "build",
  "101": "build",
  "110": "hold",
  "010": "hold",
};

export function archetypeTone(flags: Flags | null): string {
  return flags ? (TONE[flags.code] ?? "flat") : "flat";
}

export default function ArchetypeMark({ flags }: { flags: Flags | null }) {
  return (
    <svg className="amark" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      {flags ? (PATHS[flags.code] ?? UNSCREENED) : UNSCREENED}
    </svg>
  );
}
