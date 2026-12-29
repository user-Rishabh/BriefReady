import { cn } from "@/lib/utils";

interface AppPageProps {
  narrow?: boolean;
  children: React.ReactNode;
}

/** The width and spacing of an ordinary application page. */
export function AppPage({ narrow, children }: AppPageProps) {
  return (
    <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-9">
      <div className={cn(narrow && "max-w-3xl")}>{children}</div>
    </div>
  );
}
