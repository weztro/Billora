"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Save } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { updateShopSettings } from "@/services/firestore-service";
import { CURRENCIES } from "@/constants/business-categories";
import { BillingConfig } from "@/types";
import { ShopLayout } from "@/components/layout/ShopLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

export default function BillingSettingsPage() {
  const { shop, refreshShop } = useAuth();
  const [config, setConfig] = useState<BillingConfig | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (shop?.billingConfig) {
      setConfig(shop.billingConfig);
    }
  }, [shop?.billingConfig]);

  if (!config) return <ShopLayout><div /></ShopLayout>;

  const handleSave = async () => {
    if (!shop?.id) return;
    setSaving(true);
    try {
      await updateShopSettings(shop.id, { billingConfig: config });
      await refreshShop();
      toast.success("Billing settings saved");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ShopLayout>
      <div className="max-w-3xl space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Billing &amp; Tax Settings</h1>
            <p className="text-sm text-slate-500">Configure GST, pricing mode, invoice prefix, and round-off</p>
          </div>
          <Button onClick={handleSave} disabled={saving} className="gap-1.5">
            <Save className="h-4 w-4" /> Save Settings
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Tax &amp; Invoice Rules</CardTitle>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-4">
            <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800">
              <span className="text-sm font-medium">Enable GST / Tax</span>
              <Switch checked={config.gstEnabled} onCheckedChange={(v) => setConfig({ ...config, gstEnabled: v })} />
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800">
              <span className="text-sm font-medium">Tax Inclusive Pricing</span>
              <Switch checked={config.taxInclusive} onCheckedChange={(v) => setConfig({ ...config, taxInclusive: v })} />
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800">
              <span className="text-sm font-medium">Round-off Grand Total</span>
              <Switch checked={config.roundOffEnabled} onCheckedChange={(v) => setConfig({ ...config, roundOffEnabled: v })} />
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800">
              <span className="text-sm font-medium">Allow Discounts</span>
              <Switch checked={config.allowDiscounts} onCheckedChange={(v) => setConfig({ ...config, allowDiscounts: v })} />
            </div>
            <div className="space-y-1.5">
              <Label>Currency</Label>
              <Select
                value={config.currency}
                onChange={(e) => {
                  const c = CURRENCIES.find((x) => x.code === e.target.value);
                  setConfig({ ...config, currency: e.target.value, currencySymbol: c?.symbol || "₹" });
                }}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.name}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Invoice Prefix</Label>
              <Input
                value={config.invoicePrefix}
                onChange={(e) => setConfig({ ...config, invoicePrefix: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </ShopLayout>
  );
}
