import { AppHeader, AppSidebar } from "@/components/layout/app-navigation";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 flex-col has-data-project:[&>header]:hidden lg:flex-row">
      <AppHeader />
      <AppSidebar />
      <main id="main" className="min-w-0 flex-1">
        {children}
      </main>
    </div>
  );
}
