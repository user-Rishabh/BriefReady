import { cn } from "@/lib/utils";

interface SiteWithHolesProps {
  activeId: string;
  onSelect: (id: string) => void;
}

interface BlockProps extends SiteWithHolesProps {
  id: string;
  solid?: boolean;
  className?: string;
  children: React.ReactNode;
}

function Block({ id, solid = false, activeId, onSelect, className, children }: BlockProps) {
  return (
    <button
      type="button"
      aria-pressed={activeId === id}
      onClick={() => onSelect(id)}
      className={cn(
        "flex items-center justify-center rounded-md px-3 py-3 text-center text-[0.9375rem] leading-snug transition-shadow",
        solid
          ? "bg-foreground font-semibold text-background"
          : "border-2 border-dashed border-input text-muted-foreground hover:border-foreground hover:text-foreground",
        activeId === id && "ring-2 ring-foreground ring-offset-2 ring-offset-card",
        activeId === id && !solid && "text-foreground",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function SiteWithHoles(props: SiteWithHolesProps) {
  return (
    <div className="mt-4 grid grid-cols-2 gap-3">
      <Block {...props} id="pages" solid className="col-span-2 justify-start gap-6 px-5 sm:gap-8">
        <span>Home</span>
        <span>Menu</span>
        <span>Contact</span>
      </Block>
      <Block {...props} id="photos" solid className="min-h-32 sm:min-h-40">
        Photos from the client
      </Block>
      <Block {...props} id="copy">
        Who writes this text?
      </Block>
      <Block {...props} id="ordering" className="col-span-2 min-h-24">
        Order cakes, but how?
      </Block>
      <Block {...props} id="style">
        Which style?
      </Block>
      <Block {...props} id="deadline">
        Launch on what date?
      </Block>
      <Block {...props} id="budget" className="col-span-2">
        25k in which currency?
      </Block>
    </div>
  );
}
