/** One colour for each meaning, so that readings that mean the same look the same. */
export const readingColours = [
  "border-primary/40 bg-primary-surface",
  "border-unclear/40 bg-unclear-surface",
  "border-missing/40 bg-card",
] as const;

/** Three lines from the client's words down to the three readings. */
export function Branches() {
  return (
    <>
      <svg viewBox="0 0 300 36" preserveAspectRatio="none" aria-hidden="true" className="my-1 h-7 w-full animate-[branch_450ms_ease-out_both] max-sm:hidden">
        {["M150 0 C150 22 50 12 50 36", "M150 0 V36", "M150 0 C150 22 250 12 250 36"].map((path) => (
          <path
            key={path}
            d={path}
            fill="none"
            stroke="var(--input)"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <span aria-hidden="true" className="mx-auto my-1.5 block h-3 w-0.5 bg-input sm:hidden" />
    </>
  );
}
