"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Save, ScanBarcode } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { updateShopSettings } from "@/services/firestore-service";
import { ScannerConfig } from "@/types";
import { ShopLayout } from "@/components/layout/ShopLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

export default function DevicesSettingsPage() {
  const { shop, refreshShop } = useAuth();
  const [config, setConfig] = useState<ScannerConfig>({
    enabled: true,
    mode: "usb_hid",
    prefix: "",
    suffix: "Enter",
    autoIncrementOnDuplicate: true,
    beepOnScan: true,
  });
  const [testInput, setTestInput] = useState("");
  const [lastScanned, setLastScanned] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (shop?.scannerConfig) setConfig(shop.scannerConfig);
  }, [shop?.scannerConfig]);

  const handleSave = async () => {
    if (!shop?.id) return;
    setSaving(true);
    try {
      await updateShopSettings(shop.id, { scannerConfig: config });
      await refreshShop();
      toast.success("Scanner settings saved");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ShopLayout>
      <div className="max-w-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Barcode Scanner &amp; Devices</h1>
            <p className="text-sm text-slate-500">Configure USB/Wireless keyboard-wedge barcode scanners</p>
          </div>
          <Button onClick={handleSave} disabled={saving} className="gap-1.5">
            <Save className="h-4 w-4" /> Save Settings
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Scanner Configuration</CardTitle>
            <CardDescription>Works with any standard USB or Bluetooth HID barcode scanner</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800">
              <span className="text-sm font-medium">Enable Global POS Scanner</span>
              <Switch checked={config.enabled} onCheckedChange={(v) => setConfig({ ...config, enabled: v })} />
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Mode</Label>
                <Select
                  value={config.mode}
                  onChange={(e) => setConfig({ ...config, mode: e.target.value as ScannerConfig["mode"] })}
                >
                  <option value="usb_hid">USB HID</option>
                  <option value="wireless">Wireless</option>
                  <option value="keyboard_wedge">Keyboard Wedge</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Prefix</Label>
                <Input value={config.prefix} onChange={(e) => setConfig({ ...config, prefix: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Suffix Key</Label>
                <Select
                  value={config.suffix}
                  onChange={(e) => setConfig({ ...config, suffix: e.target.value as ScannerConfig["suffix"] })}
                >
                  <option value="Enter">Enter</option>
                  <option value="Tab">Tab</option>
                  <option value="None">None</option>
                </Select>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-dashed border-blue-300 bg-blue-50/40 dark:bg-blue-950/20 space-y-2">
              <Label className="flex items-center gap-1.5 text-blue-700">
                <ScanBarcode className="h-4 w-4" /> Test Barcode Scanner
              </Label>
              <Input
                value={testInput}
                onChange={(e) => setTestInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && testInput.trim()) {
                    e.preventDefault();
                    setLastScanned(testInput.trim());
                    setTestInput("");
                  }
                }}
                placeholder="Click here and scan a barcode..."
              />
              {lastScanned && (
                <p className="text-xs text-emerald-600 font-medium">
                  ✓ Scanned: <span className="font-mono">{lastScanned}</span>
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </ShopLayout>
  );
}
