const CONTEXT_LENGTH = 90;

interface SourceQuoteProps {
  message: string;
  sourceText: string;
}

/** Moves forward to the next word, so that the excerpt never begins inside one. */
function wordStart(message: string, position: number, limit: number) {
  const space = message.slice(position, limit).search(/\s/);
  return space < 0 ? limit : position + space + 1;
}

/** Moves back to the end of the previous word. */
function wordEnd(message: string, position: number, limit: number) {
  const kept = message.slice(limit, position).replace(/\s+\S*$/, "");
  return limit + kept.length;
}

/** Shows the client's words with a little of the message around them. */
export function SourceQuote({ message, sourceText }: SourceQuoteProps) {
  const start = message.indexOf(sourceText);
  const end = start + sourceText.length;
  const from = start <= CONTEXT_LENGTH ? 0 : wordStart(message, start - CONTEXT_LENGTH, start);
  const to =
    end + CONTEXT_LENGTH >= message.length ? message.length : wordEnd(message, end + CONTEXT_LENGTH, end);

  return (
    <blockquote className="leading-relaxed break-words whitespace-pre-line text-muted-foreground">
      {start < 0 ? (
        <mark className="rounded-sm bg-highlight px-1 text-foreground">{sourceText}</mark>
      ) : (
        <>
          {from > 0 && "…"}
          {message.slice(from, start)}
          <mark className="rounded-sm bg-highlight box-decoration-clone px-1 text-foreground">
            {sourceText}
          </mark>
          {message.slice(end, to)}
          {to < message.length && " …"}
        </>
      )}
    </blockquote>
  );
}
