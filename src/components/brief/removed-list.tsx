import { Button } from "@/components/ui/button";

interface RemovedListProps {
  items: { id: string; text: string }[];
  onRestore: (id: string) => void;
}

export function RemovedList({ items, onRestore }: RemovedListProps) {
  if (items.length === 0) return null;

  return (
    <div className="mt-4">
      <p className="font-semibold">Removed by you</p>
      <ul className="mt-1">
        {items.map(({ id, text }) => (
          <li key={id} className="flex items-center justify-between gap-3 py-1">
            <span className="min-w-0 break-words text-muted-foreground line-through">{text}</span>
            <Button type="button" size="sm" variant="ghost" onClick={() => onRestore(id)}>
              Restore<span className="sr-only"> {text}</span>
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
