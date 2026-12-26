
"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  PlusSquare,
  Package,
  KeyRound,
  Settings,
  Images,
  Menu,
  X,
  ChevronLeft,
  LogOut,
  Loader2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const navigation = [
  {
    name: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "New Production",
    href: "/production/new",
    icon: PlusSquare,
  },
  {
    name: "Production History",
    href: "/jobs",
    icon: Package,
  },
  {
    name: "Activation Codes",
    href: "/activation-codes",
    icon: KeyRound,
  },
  {
    name: "Settings",
    href: "/settings",
    icon: Settings,
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);

    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error("Logout failed:", error.message);
      setLoggingOut(false);
      return;
    }

    router.replace("/");
    router.refresh();
  }

  const SidebarContent = ({ mobile = false }) => (
    <>
      {/* Logo */}
      <div className="flex h-20 shrink-0 items-center gap-3 border-b border-gray-100 px-5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gray-900 text-white">
          <Images size={21} />
        </div>

        {(!collapsed || mobile) && (
          <div className="min-w-0">
            <h1 className="font-semibold text-gray-900">
              PhotoStudio
            </h1>
            <p className="text-xs text-gray-500">
              Production Admin
            </p>
          </div>
        )}

        {mobile && (
          <button
            onClick={() => setMobileOpen(false)}
            className="ml-auto rounded-lg p-2 text-gray-500 hover:bg-gray-100"
          >
            <X size={20} />
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-6">
        {(!collapsed || mobile) && (
          <p className="mb-4 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
            Workspace
          </p>
        )}

        {navigation.map((item) => {
          const Icon = item.icon;

          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" &&
              pathname.startsWith(item.href));

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              title={collapsed && !mobile ? item.name : ""}
              className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-gray-900 text-white"
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
              }`}
            >
              <Icon size={19} className="shrink-0" />

              {(!collapsed || mobile) && (
                <span className="truncate">{item.name}</span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="shrink-0 space-y-3 border-t border-gray-100 p-3">

        {/* Admin Information */}
        <div className="rounded-lg bg-gray-50 p-3">
          {(!collapsed || mobile) ? (
            <>
              <p className="text-sm font-medium text-gray-800">
                Admin Account
              </p>
              <p className="mt-1 text-xs text-gray-500">
                Production Manager
              </p>
            </>
          ) : (
            <div className="flex justify-center">
              <Settings size={19} className="text-gray-500" />
            </div>
          )}
        </div>

        {/* Logout Button */}
        <button
          onClick={handleLogout}
          disabled={loggingOut}
          title={collapsed && !mobile ? "Logout" : ""}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loggingOut ? (
            <Loader2 size={19} className="shrink-0 animate-spin" />
          ) : (
            <LogOut size={19} className="shrink-0" />
          )}

          {(!collapsed || mobile) && (
            <span>
              {loggingOut ? "Signing out..." : "Logout"}
            </span>
          )}
        </button>

      </div>
    </>
  );

  return (
    <>
      {/* Mobile Header */}
      <header className="fixed left-0 right-0 top-0 z-40 flex h-16 items-center justify-between border-b border-gray-200 bg-white px-4 md:hidden">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gray-900 text-white">
            <Images size={19} />
          </div>

          <span className="font-semibold text-gray-900">
            PhotoStudio
          </span>
        </div>

        <button
          onClick={() => setMobileOpen(true)}
          className="rounded-lg p-2 text-gray-700 hover:bg-gray-100"
          aria-label="Open navigation"
        >
          <Menu size={23} />
        </button>
      </header>

      {/* Tablet / Desktop Sidebar */}
      <aside
        className={`relative hidden min-h-screen shrink-0 flex-col border-r border-gray-200 bg-white transition-all duration-300 md:flex ${
          collapsed ? "w-20" : "w-64"
        }`}
      >
        <SidebarContent />

        {/* Collapse Button */}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="absolute bottom-24 right-0 hidden translate-x-1/2 items-center justify-center rounded-full border border-gray-200 bg-white p-2 text-gray-500 shadow-sm hover:bg-gray-50 md:flex"
          aria-label="Toggle sidebar"
        >
          <ChevronLeft
            size={17}
            className={`transition-transform ${
              collapsed ? "rotate-180" : ""
            }`}
          />
        </button>
      </aside>

      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <div className="absolute inset-0 bg-black/40" />

          <aside
            className="absolute bottom-0 left-0 top-0 flex w-[280px] max-w-[85vw] flex-col bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <SidebarContent mobile />
          </aside>
        </div>
      )}
    </>
  );
}
