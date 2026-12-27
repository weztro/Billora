"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Building2,
  CreditCard,
  FolderKanban,
  Globe,
  LayoutDashboard,
  LogOut,
  Printer,
  ShieldCheck,
  Store,
  Users,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { SUPER_ADMIN_EMAIL } from "@/constants/business-categories";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type AdminSection =
  | "overview"
  | "shops"
  | "users"
  | "categories"
  | "subscriptions"
  | "devices"
  | "settings"
  | "logs";

const MANAGEMENT_ITEMS: { id: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "shops", label: "Shops & Clients", icon: Building2 },
  { id: "users", label: "Users & Access", icon: Users },
  { id: "logs", label: "Activity Logs", icon: Activity },
];

const CONFIG_ITEMS: { id: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "categories", label: "Business Categories", icon: FolderKanban },
  { id: "subscriptions", label: "Subscription Plans", icon: CreditCard },
  { id: "devices", label: "Devices & Print", icon: Printer },
  { id: "settings", label: "Global Settings", icon: Globe },
];

export function AdminLayout({
  children,
  activeSection = "overview",
  onSelectSection,
}: {
  children: React.ReactNode;
  activeSection?: AdminSection;
  onSelectSection?: (section: AdminSection) => void;
}) {
  const { user, profile, loading, isSuperAdmin, signOut } = useAuth();
  const router = useRouter();

  const authorized =
    isSuperAdmin &&
    user?.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
    } else if (!authorized) {
      router.replace("/dashboard");
    }
  }, [user, authorized, loading, router]);

  if (loading || !authorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <p className="text-sm text-slate-500">Verifying Super Admin privileges...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      {/* Left Configuration & Management Sidebar */}
      <aside className="w-64 bg-[#0F172A] text-slate-100 border-r border-slate-800 flex flex-col shrink-0">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-800">
          <div className="h-8 w-8 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-white">
            W
          </div>
          <div className="leading-tight">
            <p className="font-bold text-sm tracking-tight text-white">WEZTRO ADMIN</p>
            <p className="text-[11px] text-amber-300 flex items-center gap-1">
              <ShieldCheck className="h-3 w-3" /> Super Admin
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          <div>
            <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Shops &amp; Clients
            </p>
            <div className="space-y-1">
              {MANAGEMENT_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection?.(item.id)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer text-left",
                    activeSection === item.id
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Configuration
            </p>
            <div className="space-y-1">
              {CONFIG_ITEMS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectSection?.(item.id)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer text-left",
                    activeSection === item.id
                      ? "bg-blue-600 text-white shadow-xs"
                      : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </nav>

        <div className="p-3 border-t border-slate-800 space-y-2">
          <p className="px-2 text-[11px] text-slate-400 truncate">{profile?.email}</p>
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start text-slate-300 hover:text-white hover:bg-slate-800 gap-2"
            onClick={async () => {
              await signOut();
              router.push("/login");
            }}
          >
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </Button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <main className="flex-1 max-w-7xl w-full mx-auto p-6">{children}</main>
      </div>
    </div>
  );
}
