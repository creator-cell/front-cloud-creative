import { ReactNode } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/lib/session";
import { ResizableSidebar } from "@/components/resizable-sidebar";
import { SideNav } from "@/components/side-nav";
import { DashboardTopbar } from "@/components/dashboard-topbar";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const session = await auth();
  if (!session) {
    redirect("/api/auth/signin");
  }

  if (session.requiresPlan && session.user.provider === "google") {
    redirect("/google-onboarding?next=/dashboard");
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 lg:flex-row">
      {/* Mobile sidebar */}
      <aside className="flex flex-none border-b border-slate-200 bg-white lg:hidden">
        <SideNav />
      </aside>
      {/* Desktop resizable sidebar */}
      <ResizableSidebar />
      <div className="flex flex-1 flex-col lg:h-screen lg:overflow-hidden">
        <DashboardTopbar />
        <main className="flex-1 overflow-y-auto px-4 py-3 lg:px-6">{children}</main>
      </div>
    </div>
  );
}
