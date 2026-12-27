"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  BarChart3,
  Boxes,
  ChevronRight,
  CreditCard,
  FileSpreadsheet,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  Printer,
  Receipt,
  Settings,
  ShieldAlert,
  ShoppingBag,
  ShoppingCart,
  Sun,
  Truck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ShopEnabledModules } from "@/types";

const NAV_ITEMS: {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  moduleKey: keyof ShopEnabledModules;
  highlight?: boolean;
}[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard, moduleKey: "settings" },
  { label: "POS Billing", href: "/pos", icon: ShoppingCart, moduleKey: "pos", highlight: true },
  { label: "Products", href: "/products", icon: Package, moduleKey: "products" },
  { label: "Categories", href: "/categories", icon: FolderTree, moduleKey: "products" },
  { label: "Inventory", href: "/inventory", icon: Boxes, moduleKey: "inventory" },
  { label: "Sales & Invoices", href: "/sales", icon: Receipt, moduleKey: "sales" },
  { label: "Customers", href: "/customers", icon: Users, moduleKey: "customers" },
  { label: "Suppliers", href: "/suppliers", icon: Truck, moduleKey: "suppliers" },
  { label: "Purchases", href: "/purchases", icon: ShoppingBag, moduleKey: "inventory" },
  { label: "Expenses", href: "/expenses", icon: Wallet, moduleKey: "expenses" },
  { label: "Reports", href: "/reports", icon: BarChart3, moduleKey: "reports" },
  { label: "Print Templates", href: "/settings/templates", icon: FileSpreadsheet, moduleKey: "printTemplates" },
  { label: "Printer Setup", href: "/settings/printer", icon: Printer, moduleKey: "printerConfig" },
  { label: "Settings", href: "/settings", icon: Settings, moduleKey: "settings" },
];

export function ShopLayout({ children }: { children: React.ReactNode }) {
  const { user, profile, shop, loading, isSuperAdmin, signOut } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (isSuperAdmin) {
      router.replace("/admin");
      return;
    }
    if ((!shop || !shop.onboardingCompleted) && pathname !== "/onboarding") {
      router.replace("/onboarding");
    }
  }, [user, shop, loading, isSuperAdmin, pathname, router]);

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    document.documentElement.classList.toggle("dark", next);
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#1E3A8A] text-white font-bold flex items-center justify-center animate-pulse">
            W
          </div>
          <p className="text-xs text-slate-500">Loading WEZTRO BILLING...</p>
        </div>
      </div>
    );
  }

  if (!isSuperAdmin && (profile?.isActive === false || (shop && shop.status !== "active"))) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center space-y-4 shadow-sm">
          <div className="h-12 w-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {profile?.isActive === false ? "Account Deactivated" : "Shop Suspended / Inactive"}
          </h2>
          <p className="text-sm text-slate-500">
            Access has been temporarily disabled by the platform administrator. Please contact
            WEZTRO BILLING support to reactivate your account.
          </p>
          <Button
            variant="outline"
            onClick={async () => {
              await signOut();
              router.push("/login");
            }}
          >
            Sign Out
          </Button>
        </div>
      </div>
    );
  }

  const isModuleEnabled = (key: keyof ShopEnabledModules) => {
    if (!shop?.enabledModules) return true;
    return shop.enabledModules[key] !== false;
  };

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => item.href === "/dashboard" || isModuleEnabled(item.moduleKey)
  );

  const matchedNavItem = NAV_ITEMS.find(
    (item) =>
      item.href !== "/dashboard" &&
      (pathname === item.href || (item.href !== "/settings" && pathname.startsWith(item.href)))
  );
  const currentRouteDisabled =
    matchedNavItem && !isModuleEnabled(matchedNavItem.moduleKey);

  const segments = pathname.split("/").filter(Boolean);

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/60 lg:hidden"
        />
      )}

      {/* Dark Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 bg-[#0F172A] text-slate-100 flex flex-col border-r border-slate-800/80 transition-transform duration-200 lg:static lg:translate-x-0 no-print",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800/80">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-base shadow-sm">
              W
            </div>
            <div className="leading-tight">
              <p className="font-bold text-sm tracking-tight text-white">WEZTRO BILLING</p>
              <p className="text-[11px] text-slate-400 truncate max-w-[140px]">
                {shop?.name || "Retail POS"}
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNavItems.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/settings" &&
                item.href !== "/dashboard" &&
                pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                  active
                    ? "bg-blue-600 text-white shadow-xs"
                    : item.highlight
                    ? "bg-blue-950/60 text-blue-300 hover:bg-blue-900/60 hover:text-white"
                    : "text-slate-300 hover:bg-slate-800/80 hover:text-white"
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}

          {isSuperAdmin && (
            <div className="pt-3 mt-3 border-t border-slate-800">
              <Link
                href="/admin"
                className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-amber-300 hover:bg-slate-800"
              >
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>Super Admin Panel</span>
              </Link>
            </div>
          )}
        </nav>

        <div className="p-3 border-t border-slate-800/80 space-y-2">
          <div className="px-3 py-2 rounded-lg bg-slate-900/90 border border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-400">Plan</span>
              <Badge variant="default" className="text-[10px] capitalize bg-blue-500/20 text-blue-300">
                {shop?.subscriptionPlan || "free"}
              </Badge>
            </div>
            <p className="text-xs font-medium text-slate-200 mt-1 truncate">
              {profile?.displayName}
            </p>
            <p className="text-[11px] text-slate-400 truncate capitalize">
              {profile?.role?.replace("_", " ")}
            </p>
          </div>
          <button
            type="button"
            onClick={async () => {
              await signOut();
              router.push("/login");
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 lg:px-6 flex items-center justify-between sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>
            <nav className="flex items-center gap-1.5 text-xs text-slate-500">
              <Link href="/dashboard" className="hover:text-slate-900 dark:hover:text-white">
                Home
              </Link>
              {segments.map((seg, i) => (
                <React.Fragment key={seg + i}>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                  <span className="capitalize font-medium text-slate-800 dark:text-slate-200">
                    {seg.replace("-", " ")}
                  </span>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {pathname !== "/pos" && (
              <Link href="/pos">
                <Button size="sm" variant="accent" className="gap-1.5">
                  <CreditCard className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Open POS</span>
                </Button>
              </Link>
            )}
            <button
              type="button"
              onClick={toggleDarkMode}
              title="Toggle theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">
          {currentRouteDisabled ? (
            <div className="max-w-md mx-auto mt-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center space-y-3 shadow-xs">
              <ShieldAlert className="h-8 w-8 text-amber-500 mx-auto" />
              <h2 className="text-base font-bold">Section Disabled</h2>
              <p className="text-xs text-slate-500">
                This module has been disabled for your shop by the platform administrator.
              </p>
              <Link href="/dashboard">
                <Button size="sm" variant="outline">Back to Dashboard</Button>
              </Link>
            </div>
          ) : (
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.15 }}
            >
              {children}
            </motion.div>
          )}
        </main>
      </div>
    </div>
  );
}
