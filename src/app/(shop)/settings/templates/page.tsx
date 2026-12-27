"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Save,
  Star,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import {
  deletePrintTemplate,
  getPrintTemplates,
  savePrintTemplate,
  updateShopSettings,
} from "@/services/firestore-service";
import { createDefaultElements, DEFAULT_PRINT_TEMPLATES } from "@/constants/default-templates";
import { PrintTemplate, TemplateElement } from "@/types";
import { ShopLayout } from "@/components/layout/ShopLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export default function TemplateDesignerPage() {
  const { shop, refreshShop } = useAuth();
  const [templates, setTemplates] = useState<PrintTemplate[]>(DEFAULT_PRINT_TEMPLATES);
  const [activeId, setActiveId] = useState<string>("");
  const [selectedElId, setSelectedElId] = useState<string>("el-shop-name");
  const [saving, setSaving] = useState(false);
  const [previewDate, setPreviewDate] = useState("25 Dec 2026");

  useEffect(() => {
    setPreviewDate(new Date().toLocaleDateString("en-IN"));
  }, []);

  useEffect(() => {
    if (!shop?.id) return;
    getPrintTemplates(shop.id).then((list) => {
      setTemplates(list);
      const def = list.find((t) => t.isDefault) || list[0];
      if (def) setActiveId(def.id);
    });
  }, [shop?.id]);

  const activeTemplate = templates.find((t) => t.id === activeId) || templates[0];
  const selectedEl = activeTemplate?.elements.find((e) => e.id === selectedElId);

  const updateActiveTemplate = (updater: (tpl: PrintTemplate) => PrintTemplate) => {
    setTemplates((prev) => prev.map((t) => (t.id === activeTemplate.id ? updater(t) : t)));
  };

  const updateElement = (elId: string, patch: Partial<TemplateElement>) => {
    updateActiveTemplate((tpl) => ({
      ...tpl,
      elements: tpl.elements.map((e) => (e.id === elId ? { ...e, ...patch } : e)),
    }));
  };

  const moveElement = (idx: number, dir: -1 | 1) => {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= activeTemplate.elements.length) return;
    updateActiveTemplate((tpl) => {
      const next = [...tpl.elements];
      const [removed] = next.splice(idx, 1);
      next.splice(targetIdx, 0, removed);
      return { ...tpl, elements: next };
    });
  };

  const handleSave = async () => {
    if (!shop?.id || !activeTemplate) return;
    setSaving(true);
    try {
      await savePrintTemplate({ ...activeTemplate, shopId: shop.id });
      toast.success("Template saved to Firestore");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateNew = async () => {
    if (!shop?.id) return;
    const id = `${shop.id}_tpl-${Date.now()}`;
    const newTpl: PrintTemplate = {
      id,
      shopId: shop.id,
      name: `Custom Template ${templates.length + 1}`,
      paperSize: "80mm",
      widthMm: 80,
      isDefault: false,
      elements: createDefaultElements("80mm"),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await savePrintTemplate(newTpl);
    setTemplates((prev) => [...prev, newTpl]);
    setActiveId(id);
    toast.success("New template created");
  };

  const handleDuplicate = async () => {
    if (!shop?.id || !activeTemplate) return;
    const id = `${shop.id}_tpl-${Date.now()}`;
    const copy: PrintTemplate = {
      ...activeTemplate,
      id,
      name: `${activeTemplate.name} (Copy)`,
      isDefault: false,
      updatedAt: new Date().toISOString(),
    };
    await savePrintTemplate(copy);
    setTemplates((prev) => [...prev, copy]);
    setActiveId(id);
    toast.success("Template duplicated");
  };

  const handleSetDefault = async () => {
    if (!shop?.id || !activeTemplate) return;
    const updated = templates.map((t) => ({ ...t, isDefault: t.id === activeTemplate.id }));
    setTemplates(updated);
    await Promise.all(updated.map((t) => savePrintTemplate({ ...t, shopId: shop.id })));
    await updateShopSettings(shop.id, { defaultTemplateId: activeTemplate.id });
    await refreshShop();
    toast.success(`${activeTemplate.name} set as default`);
  };

  const handleRestoreDefault = () => {
    if (!activeTemplate) return;
    updateActiveTemplate((tpl) => ({
      ...tpl,
      elements: createDefaultElements(tpl.paperSize),
    }));
    toast.info("Restored default layout elements");
  };

  const handleDelete = async () => {
    if (templates.length <= 1 || !activeTemplate) {
      toast.error("Cannot delete the last template");
      return;
    }
    await deletePrintTemplate(activeTemplate.id);
    const remaining = templates.filter((t) => t.id !== activeTemplate.id);
    setTemplates(remaining);
    setActiveId(remaining[0].id);
    toast.success("Template deleted");
  };

  if (!activeTemplate) return null;

  const canvasWidthClass =
    activeTemplate.paperSize === "58mm"
      ? "w-[240px]"
      : activeTemplate.paperSize === "80mm"
      ? "w-[320px]"
      : "w-[560px]";

  return (
    <ShopLayout>
      <div className="space-y-4">
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={activeTemplate.id} onChange={(e) => setActiveId(e.target.value)} className="w-56">
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} {t.isDefault ? "★" : ""}
                </option>
              ))}
            </Select>
            <Input
              value={activeTemplate.name}
              onChange={(e) => updateActiveTemplate((t) => ({ ...t, name: e.target.value }))}
              className="w-44 h-9 text-xs"
              placeholder="Template Name"
            />
            <Select
              value={activeTemplate.paperSize}
              onChange={(e) =>
                updateActiveTemplate((t) => ({
                  ...t,
                  paperSize: e.target.value as PrintTemplate["paperSize"],
                  widthMm: e.target.value === "58mm" ? 58 : e.target.value === "80mm" ? 80 : 210,
                }))
              }
              className="w-28"
            >
              <option value="58mm">58mm</option>
              <option value="80mm">80mm</option>
              <option value="A4">A4</option>
              <option value="custom">Custom</option>
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button size="sm" variant="outline" onClick={handleCreateNew} title="New Template">
              <Plus className="h-3.5 w-3.5 mr-1" /> New
            </Button>
            <Button size="sm" variant="outline" onClick={handleDuplicate} title="Duplicate">
              <Copy className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="outline" onClick={handleRestoreDefault} title="Restore Default">
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="outline" onClick={handleSetDefault} title="Set as Default">
              <Star className={cn("h-3.5 w-3.5", activeTemplate.isDefault && "fill-amber-400 text-amber-500")} />
            </Button>
            <Button size="sm" variant="outline" onClick={handleDelete} title="Delete">
              <Trash2 className="h-3.5 w-3.5 text-red-500" />
            </Button>
            <Button size="sm" variant="accent" onClick={handleSave} disabled={saving} className="gap-1.5">
              <Save className="h-3.5 w-3.5" /> Save Template
            </Button>
          </div>
        </div>

        {/* 3-Pane Designer */}
        <div className="grid lg:grid-cols-12 gap-4">
          {/* LEFT PANEL: Available Elements & Reordering */}
          <Card className="lg:col-span-3">
            <CardHeader className="py-3 px-4 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-sm">Invoice Elements</CardTitle>
            </CardHeader>
            <CardContent className="p-2 max-h-[70vh] overflow-y-auto space-y-1">
              {activeTemplate.elements.map((el, idx) => (
                <div
                  key={el.id}
                  onClick={() => setSelectedElId(el.id)}
                  className={cn(
                    "flex items-center justify-between p-2 rounded-lg text-xs cursor-pointer border",
                    selectedElId === el.id
                      ? "bg-blue-50 dark:bg-blue-950/30 border-blue-400"
                      : "border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  )}
                >
                  <span className={cn("font-medium truncate", !el.visible && "line-through text-slate-400")}>
                    {el.label}
                  </span>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveElement(idx, -1);
                      }}
                      className="p-1 hover:bg-slate-200 rounded"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveElement(idx, 1);
                      }}
                      className="p-1 hover:bg-slate-200 rounded"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateElement(el.id, { visible: !el.visible });
                      }}
                      className="p-1 hover:bg-slate-200 rounded"
                    >
                      {el.visible ? <Eye className="h-3 w-3 text-blue-600" /> : <EyeOff className="h-3 w-3 text-slate-400" />}
                    </button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* CENTER: Live Receipt/Invoice Canvas */}
          <div className="lg:col-span-6 bg-slate-200/70 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-800 p-6 flex justify-center overflow-auto max-h-[75vh]">
            <div
              className={cn(
                "bg-white text-black shadow-md p-4 h-fit transition-all",
                canvasWidthClass
              )}
            >
              <div className="text-[10px] text-slate-400 text-center pb-2 mb-2 border-b border-dashed">
                LIVE PREVIEW ({activeTemplate.paperSize})
              </div>
              {activeTemplate.elements
                .filter((el) => el.visible)
                .map((el) => (
                  <div
                    key={el.id}
                    onClick={() => setSelectedElId(el.id)}
                    style={{
                      fontFamily: el.fontFamily,
                      fontSize: `${el.fontSize}px`,
                      fontWeight: el.fontWeight,
                      textAlign: el.textAlign,
                      marginTop: `${el.marginTop}px`,
                      marginBottom: `${el.marginBottom}px`,
                      padding: `${el.padding}px`,
                      borderTop: el.borderTop ? "1px dashed #333" : undefined,
                      borderBottom: el.borderBottom ? "1px dashed #333" : undefined,
                    }}
                    className={cn(
                      "cursor-pointer rounded-xs transition-all",
                      selectedElId === el.id ? "ring-2 ring-blue-500 bg-blue-50/40" : "hover:bg-slate-50"
                    )}
                  >
                    {el.type === "logo" && (
                      <div className="py-1 text-center text-[10px] text-slate-400 border border-dashed rounded">
                        [BUSINESS LOGO]
                      </div>
                    )}
                    {el.type === "shop_name" && (shop?.name || "WEZTRO SAMPLE STORE")}
                    {el.type === "address" && (shop?.address || "123 Market Street, City")}
                    {el.type === "phone" && `Ph: ${shop?.phone || "+91 98765 43210"}`}
                    {el.type === "gst_number" && `GSTIN: ${shop?.gstNumber || "33AABCU9603R1ZM"}`}
                    {el.type === "invoice_number" && `Invoice: ${shop?.billingConfig?.invoicePrefix || "INV-"}1001`}
                    {el.type === "date" && `Date: ${previewDate}`}
                    {el.type === "customer_info" && "Customer: Walk-in Customer"}
                    {el.type === "product_table" && (
                      <table className="w-full text-[10px] border-collapse">
                        <thead>
                          <tr className="border-b border-slate-400">
                            <th className="text-left py-1">Item</th>
                            <th className="text-center py-1">Qty</th>
                            <th className="text-right py-1">Amt</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td className="py-0.5">Sample Item A</td>
                            <td className="text-center">2</td>
                            <td className="text-right">250.00</td>
                          </tr>
                          <tr>
                            <td className="py-0.5">Sample Item B</td>
                            <td className="text-center">1</td>
                            <td className="text-right">120.00</td>
                          </tr>
                        </tbody>
                      </table>
                    )}
                    {el.type === "subtotal" && "Subtotal: ₹370.00"}
                    {el.type === "discount" && "Discount: -₹20.00"}
                    {el.type === "tax" && "Tax (GST): ₹17.50"}
                    {el.type === "grand_total" && "TOTAL: ₹350.00"}
                    {el.type === "payment_method" && "Paid via UPI"}
                    {el.type === "qr_code" && (
                      <div className="w-14 h-14 mx-auto border border-slate-400 flex items-center justify-center text-[9px]">
                        QR CODE
                      </div>
                    )}
                    {el.type === "barcode" && "*INV-1001*"}
                    {(el.type === "terms" || el.type === "footer" || el.type === "custom_text") &&
                      (el.customText || "Thank you for shopping!")}
                  </div>
                ))}
            </div>
          </div>

          {/* RIGHT PANEL: Selected Element Properties */}
          <Card className="lg:col-span-3">
            <CardHeader className="py-3 px-4 border-b border-slate-100 dark:border-slate-800">
              <CardTitle className="text-sm flex items-center justify-between">
                <span>Element Properties</span>
                {selectedEl && <Badge variant="secondary">{selectedEl.label}</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3 text-xs">
              {selectedEl ? (
                <>
                  <div className="flex items-center justify-between">
                    <Label>Visible</Label>
                    <Switch
                      checked={selectedEl.visible}
                      onCheckedChange={(v) => updateElement(selectedEl.id, { visible: v })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Font Size (px)</Label>
                    <Input
                      type="number"
                      value={selectedEl.fontSize}
                      onChange={(e) => updateElement(selectedEl.id, { fontSize: Number(e.target.value) })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Font Weight</Label>
                    <Select
                      value={selectedEl.fontWeight}
                      onChange={(e) =>
                        updateElement(selectedEl.id, {
                          fontWeight: e.target.value as TemplateElement["fontWeight"],
                        })
                      }
                    >
                      <option value="normal">Normal</option>
                      <option value="medium">Medium</option>
                      <option value="semibold">Semibold</option>
                      <option value="bold">Bold</option>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Text Alignment</Label>
                    <Select
                      value={selectedEl.textAlign}
                      onChange={(e) =>
                        updateElement(selectedEl.id, {
                          textAlign: e.target.value as TemplateElement["textAlign"],
                        })
                      }
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label>Margin Top</Label>
                      <Input
                        type="number"
                        value={selectedEl.marginTop}
                        onChange={(e) => updateElement(selectedEl.id, { marginTop: Number(e.target.value) })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Margin Bottom</Label>
                      <Input
                        type="number"
                        value={selectedEl.marginBottom}
                        onChange={(e) => updateElement(selectedEl.id, { marginBottom: Number(e.target.value) })}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <Label>Top Dashed Border</Label>
                    <Switch
                      checked={selectedEl.borderTop}
                      onCheckedChange={(v) => updateElement(selectedEl.id, { borderTop: v })}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label>Bottom Dashed Border</Label>
                    <Switch
                      checked={selectedEl.borderBottom}
                      onCheckedChange={(v) => updateElement(selectedEl.id, { borderBottom: v })}
                    />
                  </div>
                  {(selectedEl.type === "footer" ||
                    selectedEl.type === "terms" ||
                    selectedEl.type === "custom_text") && (
                    <div className="space-y-1 pt-1">
                      <Label>Custom Text</Label>
                      <Input
                        value={selectedEl.customText || ""}
                        onChange={(e) => updateElement(selectedEl.id, { customText: e.target.value })}
                      />
                    </div>
                  )}
                </>
              ) : (
                <p className="text-slate-500">Select an element on the canvas to edit properties.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </ShopLayout>
  );
}
