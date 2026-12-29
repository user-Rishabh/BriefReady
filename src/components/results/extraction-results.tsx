import { RequirementItem } from "@/components/results/requirement-item";
import { WarningList } from "@/components/results/warning-list";
import { extractionSections, type ExtractionResult } from "@/types/extraction";

interface ExtractionResultsProps {
  message: string;
  result: ExtractionResult;
}

/** Every extracted point, grouped by topic. */
export function ExtractionResults({ message, result }: ExtractionResultsProps) {
  return (
    <>
      {extractionSections.map(({ key, title }) => (
        <section key={key} aria-labelledby={`section-${key}`} className="mt-8 first:mt-6">
          <h4 id={`section-${key}`} className="text-lg font-semibold">
            {title}
          </h4>
          {result[key].length > 0 ? (
            <ul className="mt-3 divide-y rounded-lg border bg-card px-4 sm:px-5">
              {result[key].map((item) => (
                <li key={item.id}>
                  <RequirementItem item={item} message={message} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-muted-foreground">Nothing found in this message.</p>
          )}
        </section>
      ))}
      <WarningList title="Left out by automatic checks" warnings={result.extraction_warnings} />
    </>
  );
}
