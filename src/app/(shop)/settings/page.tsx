"use client";

import Link from "next/link";
import { Building2, FileSpreadsheet, Printer, Receipt, ScanBarcode } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { ShopEnabledModules } from "@/types";
import { ShopLayout } from "@/components/layout/ShopLayout";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const SETTINGS_CARDS: {
  title: string;
  desc: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  moduleKey: keyof ShopEnabledModules;
}[] = [
  {
    title: "Business Profile",
    desc: "Shop name, owner details, address, GSTIN, and business logo",
    href: "/settings/business",
    icon: Building2,
    moduleKey: "settings",
  },
  {
    title: "Billing & Product Fields",
    desc: "GST rules, invoice numbering, currency, discounts, and custom product fields",
    href: "/settings/billing",
    icon: Receipt,
    moduleKey: "settings",
  },
  {
    title: "Barcode Scanner & Devices",
    desc: "USB/wireless scanner mode, prefix/suffix, and live scanner test",
    href: "/settings/devices",
    icon: ScanBarcode,
    moduleKey: "barcodeScanner",
  },
  {
    title: "Printer Configuration",
    desc: "Thermal 58/80mm, A4, WebUSB, QZ Tray, and auto-print preferences",
    href: "/settings/printer",
    icon: Printer,
    moduleKey: "printerConfig",
  },
  {
    title: "Print Template Designer",
    desc: "Visual drag-and-drop invoice & receipt layout editor",
    href: "/settings/templates",
    icon: FileSpreadsheet,
    moduleKey: "printTemplates",
  },
];

export default function SettingsHubPage() {
  const { shop } = useAuth();
  const visibleCards = SETTINGS_CARDS.filter(
    (c) => !shop?.enabledModules || shop.enabledModules[c.moduleKey] !== false
  );

  return (
    <ShopLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="text-sm text-slate-500">
            Configure your shop profile, billing rules, hardware devices, and invoice templates
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleCards.map((c) => (
            <Link key={c.href} href={c.href}>
              <Card className="h-full hover:border-blue-500 transition-colors cursor-pointer">
                <CardHeader>
                  <div className="h-9 w-9 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center mb-2">
                    <c.icon className="h-5 w-5" />
                  </div>
                  <CardTitle className="text-base">{c.title}</CardTitle>
                  <CardDescription>{c.desc}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </ShopLayout>
  );
}
