import type { Flags } from "@/lib/types";

/**
 * The source workbook's own three-flag screen, drawn as three filled-or-hollow
 * squares. It sits inside the policy prescription and doubles as the filter
 * control, so the same mark means the same thing in both places. Reading the
 * pattern is faster than reading the code.
 *
 * Wider-set rows were never put through the screen, hence the null case.
 */
export default function FlagStamp({
  flags,
  large = false,
}: {
  flags: Flags | null;
  large?: boolean;
}) {
  if (!flags) return null;
  const label =
    `Research ${flags.research ? "emerging" : "not emerging"}, ` +
    `capability ${flags.capability ? "present" : "absent"}, ` +
    `demand ${flags.demand ? "present" : "absent"} (code ${flags.code})`;
  const title =
    `R${flags.research ? "✓" : "✗"} ` +
    `C${flags.capability ? "✓" : "✗"} ` +
    `D${flags.demand ? "✓" : "✗"}`;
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
