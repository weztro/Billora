"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Printer, Save, Usb } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { updateShopSettings } from "@/services/firestore-service";
import { getWebUsbAndSerialSupport, printSaleInvoice } from "@/services/printing-service";
import { DEFAULT_PRINT_TEMPLATES } from "@/constants/default-templates";
import { PrinterConfig, Sale } from "@/types";
import { ShopLayout } from "@/components/layout/ShopLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";

export default function PrinterSettingsPage() {
  const { shop, refreshShop } = useAuth();
  const [config, setConfig] = useState<PrinterConfig>({
    printerType: "thermal",
    paperSize: "80mm",
    copies: 1,
    autoPrintAfterPayment: false,
    headerText: "",
    footerText: "Thank you for shopping with us!",
    connectionMode: "browser",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (shop?.printerConfig) {
      setConfig(shop.printerConfig);
    }
  }, [shop?.printerConfig]);

  const support = getWebUsbAndSerialSupport();

  const handleSave = async () => {
    if (!shop?.id) return;
    setSaving(true);
    try {
      await updateShopSettings(shop.id, { printerConfig: config });
      await refreshShop();
      toast.success("Printer settings saved");
    } finally {
      setSaving(false);
    }
  };

  const handleTestPrint = () => {
    if (!shop) return;
    const sampleSale: Sale = {
      id: "test",
      shopId: shop.id,
      invoiceNumber: `${shop.billingConfig.invoicePrefix}TEST-001`,
      customerName: "Test Customer",
      cashierUid: "test",
      cashierName: "Admin",
      items: [
        {
          productId: "1",
          name: "Test Sample Product",
          sku: "TST-1",
          barcode: "8901234567890",
          unit: "pcs",
          quantity: 1,
          unitPrice: 100,
          mrp: 100,
          taxRate: 0,
          discountPercent: 0,
          discountAmount: 0,
          taxAmount: 0,
          lineTotal: 100,
          maxStock: 10,
        },
      ],
      subtotal: 100,
      itemDiscountTotal: 0,
      invoiceDiscountPercent: 0,
      invoiceDiscountAmount: 0,
      taxTotal: 0,
      roundOff: 0,
      grandTotal: 100,
      paymentMethod: "cash",
      paymentBreakdown: { cash: 100, upi: 0, card: 0 },
      amountTendered: 100,
      changeGiven: 0,
      status: "completed",
      shopSnapshot: {
        name: shop.name,
        address: shop.address,
        phone: shop.phone,
        gstNumber: shop.gstNumber,
        logoUrl: shop.logoUrl,
      },
      createdAt: new Date().toISOString(),
    };

    const tpl =
      DEFAULT_PRINT_TEMPLATES.find((t) => t.paperSize === config.paperSize) ||
      DEFAULT_PRINT_TEMPLATES[0];
    printSaleInvoice(sampleSale, shop, tpl, config).then((res) => {
      if (!res.success && res.error) toast.error(res.error);
    });
  };

  return (
    <ShopLayout>
      <div className="max-w-3xl space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Printer Configuration</h1>
            <p className="text-sm text-slate-500">
              Configure 58mm/80mm thermal receipts, A4 printers, PDF export, and print bridges
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleTestPrint} className="gap-1.5">
              <Printer className="h-4 w-4" /> Test Print
            </Button>
            <Button onClick={handleSave} disabled={saving} className="gap-1.5">
              <Save className="h-4 w-4" /> Save Settings
            </Button>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Printer &amp; Paper Preferences</CardTitle>
            <CardDescription>Choose how invoices are formatted and dispatched</CardDescription>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Printer Type</Label>
              <Select
                value={config.printerType}
                onChange={(e) =>
                  setConfig({ ...config, printerType: e.target.value as PrinterConfig["printerType"] })
                }
              >
                <option value="thermal">Thermal Receipt (ESC/POS)</option>
                <option value="normal">Normal A4 Printer</option>
                <option value="pdf">PDF Download Only</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Paper Size</Label>
              <Select
                value={config.paperSize}
                onChange={(e) =>
                  setConfig({ ...config, paperSize: e.target.value as PrinterConfig["paperSize"] })
                }
              >
                <option value="58mm">Thermal 58mm</option>
                <option value="80mm">Thermal 80mm</option>
                <option value="A4">A4 Standard</option>
                <option value="custom">Custom Paper Size</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Connection Mode</Label>
              <Select
                value={config.connectionMode}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    connectionMode: e.target.value as PrinterConfig["connectionMode"],
                  })
                }
              >
                <option value="browser">Browser Print Dialog (Universal)</option>
                <option value="webusb">WebUSB Direct Thermal (Chrome/Edge)</option>
                <option value="webserial">WebSerial Port (COM/USB)</option>
                <option value="qz_tray">QZ Tray Local Print Bridge</option>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Print Copies</Label>
              <Input
                type="number"
                min={1}
                max={5}
                value={config.copies}
                onChange={(e) => setConfig({ ...config, copies: Number(e.target.value) || 1 })}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label>Receipt Footer Message</Label>
              <Input
                value={config.footerText || ""}
                onChange={(e) => setConfig({ ...config, footerText: e.target.value })}
              />
            </div>

            <div className="sm:col-span-2 flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800">
              <div>
                <p className="text-sm font-medium">Auto-Print After Payment</p>
                <p className="text-xs text-slate-500">Automatically open print dialog when a POS sale completes</p>
              </div>
              <Switch
                checked={config.autoPrintAfterPayment}
                onCheckedChange={(v) => setConfig({ ...config, autoPrintAfterPayment: v })}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Usb className="h-4 w-4 text-blue-600" /> Browser Hardware Capability Check
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span>Browser Print &amp; PDF Export</span>
              <Badge variant="success">Supported</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>WebUSB Direct ESC/POS</span>
              <Badge variant={support.webUsb ? "success" : "secondary"}>
                {support.webUsb ? "Available" : "Use Browser Print or QZ Tray"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span>WebSerial Port</span>
              <Badge variant={support.webSerial ? "success" : "secondary"}>
                {support.webSerial ? "Available" : "Unavailable in this browser"}
              </Badge>
            </div>
            <p className="text-slate-500 pt-2">
              <CheckCircle2 className="h-3.5 w-3.5 inline mr-1 text-blue-600" />
              For silent background thermal printing without a browser popup, install QZ Tray locally or use Chrome WebUSB.
            </p>
          </CardContent>
        </Card>
      </div>
    </ShopLayout>
  );
}
