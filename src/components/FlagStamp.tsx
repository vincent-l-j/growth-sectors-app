import type { Flags } from "@/lib/types";

/**
 * The signature element: the source workbook's own three-flag screen, drawn as
 * three filled-or-hollow squares. It appears in the list, on each card and as a
 * filter control, so the same mark means the same thing everywhere. Reading the
 * pattern is faster than reading six decimals when three cards sit side by side.
 */
export default function FlagStamp({ flags, large = false }: { flags: Flags; large?: boolean }) {
  const label =
    `Research ${flags.research ? "emerging" : "not emerging"}, ` +
    `capability ${flags.capability ? "present" : "absent"}, ` +
    `demand ${flags.demand ? "present" : "absent"} (code ${flags.code})`;
  const title = `R${flags.research ? "\u2713" : "\u2717"} C${flags.capability ? "\u2713" : "\u2717"} D${flags.demand ? "\u2713" : "\u2717"}`;
  return (
    <span
      className={`stamp${large ? " stamp--lg" : ""}`}
      role="img"
      aria-label={label}
      title={title}
    >
      <i className={flags.research ? "on" : ""} />
      <i className={flags.capability ? "on" : ""} />
      <i className={flags.demand ? "on" : ""} />
    </span>
  );
}
