"use client";

import { Suspense, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { doc, setDoc, updateDoc, collection } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { toast } from "sonner";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  ScanBarcode,
  Sparkles,
  Store,
  Trash2,
  Upload,
} from "lucide-react";
import { db, storage } from "@/lib/firebase/config";
import { useAuth } from "@/hooks/useAuth";
import { CURRENCIES, DEFAULT_BUSINESS_CATEGORIES, DEFAULT_SUBSCRIPTION_PLANS } from "@/constants/business-categories";
import { DEFAULT_PRINT_TEMPLATES } from "@/constants/default-templates";
import { getSubscriptionPlans, seedDemoShopData } from "@/services/firestore-service";
import {
  BillingConfig,
  PosScreenConfig,
  PrinterConfig,
  ProductFieldConfig,
  ScannerConfig,
  Shop,
  SubscriptionPlan,
  SubscriptionPlanId,
} from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STEPS = [
  "Business Info",
  "Category",
  "Billing & Tax",
  "Product Fields",
  "Printer Setup",
  "Barcode Scanner",
  "POS Screen",
  "Template",
  "Review",
  "Complete",
];

function OnboardingWizardContent() {
  const { user, profile, loading, refreshProfile } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const planIdParam = (searchParams.get("plan") as SubscriptionPlanId) || "free";
  const cycleParam = searchParams.get("cycle") || "monthly";

  const [activePlan, setActivePlan] = useState<SubscriptionPlan>(
    DEFAULT_SUBSCRIPTION_PLANS.find((p) => p.id === planIdParam) || DEFAULT_SUBSCRIPTION_PLANS[0]
  );
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [seedDemo, setSeedDemo] = useState(true);

  useEffect(() => {
    getSubscriptionPlans().then((list) => {
      const found = list.find((p) => p.id === planIdParam);
      if (found) setActivePlan(found);
    });
  }, [planIdParam]);

  // Step 1
  const [shopName, setShopName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [gstNumber, setGstNumber] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // Step 2
  const [categoryId, setCategoryId] = useState("grocery");

  // Step 3
  const [billingConfig, setBillingConfig] = useState<BillingConfig>({
    gstEnabled: true,
    taxInclusive: true,
    defaultTaxRate: 5,
    allowDiscounts: true,
    maxDiscountPercent: 25,
    roundOffEnabled: true,
    currency: "INR",
    currencySymbol: "₹",
    invoicePrefix: "GRO-",
    invoiceStartNumber: 1001,
    currentInvoiceNumber: 1000,
    paymentMethods: ["cash", "upi", "card", "split"],
  });

  // Step 4
  const [productFields, setProductFields] = useState<ProductFieldConfig[]>(
    DEFAULT_BUSINESS_CATEGORIES[0].defaultProductFields
  );
  const [customFieldName, setCustomFieldName] = useState("");

  // Step 5
  const [printerConfig, setPrinterConfig] = useState<PrinterConfig>({
    printerType: "thermal",
    paperSize: "80mm",
    copies: 1,
    autoPrintAfterPayment: false,
    headerText: "",
    footerText: "Thank you for shopping with us!",
    connectionMode: "browser",
  });

  // Step 6
  const [scannerConfig, setScannerConfig] = useState<ScannerConfig>({
    enabled: true,
    mode: "usb_hid",
    prefix: "",
    suffix: "Enter",
    autoIncrementOnDuplicate: true,
    beepOnScan: true,
  });
  const [scannerTestValue, setScannerTestValue] = useState("");
  const [scannerLastResult, setScannerLastResult] = useState("");

  // Step 7
  const [posConfig, setPosConfig] = useState<PosScreenConfig>({
    defaultView: "grid",
    showProductImages: true,
    showSku: true,
    showBarcode: true,
    enableQuickSearch: true,
    enableCustomerSelection: true,
    enableDiscounts: true,
    enableMultiplePayments: true,
  });

  // Step 8
  const [selectedTemplateId, setSelectedTemplateId] = useState("tpl-thermal-80");

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
    if (profile) {
      setOwnerName((prev) => prev || profile.displayName || "");
      setEmail((prev) => prev || profile.email || "");
      setPhone((prev) => prev || profile.phone || "");
    }
  }, [user, profile, loading, router]);

  const handleSelectCategory = (catId: string) => {
    setCategoryId(catId);
    const cat = DEFAULT_BUSINESS_CATEGORIES.find((c) => c.id === catId);
    if (cat) {
      setProductFields(cat.defaultProductFields);
      setBillingConfig((prev) => ({
        ...prev,
        ...cat.defaultBillingConfig,
      }));
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingLogo(true);
    try {
      const storageRef = ref(storage, `shops/${user.uid}/logo-${Date.now()}-${file.name}`);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      setLogoUrl(url);
      toast.success("Logo uploaded");
    } catch {
      toast.error("Logo upload failed. You can paste a URL or skip for now.");
    } finally {
      setUploadingLogo(false);
    }
  };

  const addCustomField = () => {
    const label = customFieldName.trim();
    if (!label) return;
    const key = label.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    if (productFields.some((f) => f.key === key)) {
      toast.error("Field already exists");
      return;
    }
    setProductFields([
      ...productFields,
      { key, label, type: "text", enabled: true, required: false, isCustom: true },
    ]);
    setCustomFieldName("");
  };

  const handleCompleteSetup = async () => {
    if (!user) return;
    if (!shopName.trim()) {
      toast.error("Please enter your shop name in Step 1");
      setStep(0);
      return;
    }

    setSaving(true);
    try {
      const shopRef = doc(collection(db, "shops"));
      const now = new Date().toISOString();
      const cat = DEFAULT_BUSINESS_CATEGORIES.find((c) => c.id === categoryId);
      const days = cycleParam === "yearly" ? 365 : 30;
      const expiresAt = new Date(Date.now() + days * 86400000).toISOString();

      const newShop: Shop = {
        id: shopRef.id,
        name: shopName.trim(),
        ownerName: ownerName.trim() || "Owner",
        ownerUid: user.uid,
        email: email.trim(),
        phone: phone.trim(),
        address: address.trim(),
        gstNumber: gstNumber.trim(),
        logoUrl,
        categoryId,
        categoryName: cat?.name || "Retail",
        status: "active",
        onboardingCompleted: true,
        subscriptionPlan: activePlan.id,
        subscriptionStatus: activePlan.priceMonthly > 0 ? "active" : "trial",
        subscriptionExpiresAt: expiresAt,
        billingConfig: { ...billingConfig, gstNumber: gstNumber.trim() },
        productFields,
        printerConfig,
        scannerConfig,
        posConfig,
        enabledModules: activePlan.enabledModules,
        defaultTemplateId: selectedTemplateId,
        createdAt: now,
        updatedAt: now,
      };

      await setDoc(shopRef, newShop);
      await updateDoc(doc(db, "users", user.uid), {
        shopId: shopRef.id,
        updatedAt: now,
      });

      // Save default print templates for this shop
      for (const tpl of DEFAULT_PRINT_TEMPLATES) {
        const tplId = `${shopRef.id}_${tpl.id}`;
        await setDoc(doc(db, "printTemplates", tplId), {
          ...tpl,
          id: tplId,
          shopId: shopRef.id,
          isDefault: tpl.id === selectedTemplateId,
          createdAt: now,
          updatedAt: now,
        });
      }

      if (seedDemo) {
        await seedDemoShopData(shopRef.id, categoryId);
      }

      // Sync custom claims on backend
      const token = await user.getIdToken();
      await fetch("/api/auth/sync-claims", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => null);

      await refreshProfile();
      toast.success("Your shop is configured and ready!");
      router.push("/dashboard");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save shop setup");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-8 px-4">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-[#1E3A8A] text-white font-bold flex items-center justify-center">
              W
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">
                WEZTRO BILLING — Shop Setup Wizard
              </h1>
              <p className="text-xs text-slate-500">
                Step {step + 1} of {STEPS.length}: {STEPS[step]}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="default">{activePlan.name}</Badge>
            <Badge variant="secondary">Guided Setup</Badge>
          </div>
        </div>

        {/* Stepper progress bar */}
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
          {STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => idx <= step && setStep(idx)}
              className={cn(
                "flex flex-col items-center gap-1 p-1.5 rounded-lg text-[10px] font-medium transition-colors cursor-pointer",
                idx === step
                  ? "bg-blue-600 text-white"
                  : idx < step
                  ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                  : "bg-white dark:bg-slate-900 text-slate-400 border border-slate-200 dark:border-slate-800"
              )}
            >
              <span className="font-bold">{idx < step ? "✓" : idx + 1}</span>
              <span className="truncate w-full text-center hidden sm:block">{label}</span>
            </button>
          ))}
        </div>

        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>{STEPS[step]}</CardTitle>
            <CardDescription>
              You can change any of these settings later from the Settings menu.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {step === 0 && (
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Shop Name *</Label>
                  <Input
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="e.g. Sri Lakshmi Supermart"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Owner Name</Label>
                  <Input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Business Email</Label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Phone Number</Label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label>Shop Address</Label>
                  <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="123 Main Road, City, State" />
                </div>
                <div className="space-y-1.5">
                  <Label>GST / Tax Number (Optional)</Label>
                  <Input value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} placeholder="33AABCU9603R1ZM" />
                </div>
                <div className="space-y-1.5">
                  <Label>Business Logo</Label>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50">
                      {uploadingLogo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                      Upload Logo
                      <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                    </label>
                    {logoUrl && <Badge variant="success">Uploaded</Badge>}
                  </div>
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {DEFAULT_BUSINESS_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectCategory(cat.id)}
                    className={cn(
                      "text-left p-4 rounded-xl border transition-all cursor-pointer space-y-1.5",
                      categoryId === cat.id
                        ? "border-blue-600 bg-blue-50/70 dark:bg-blue-950/30 ring-2 ring-blue-500/20"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <Store className="h-4 w-4 text-blue-600" />
                      {categoryId === cat.id && <Check className="h-4 w-4 text-blue-600" />}
                    </div>
                    <p className="font-semibold text-sm">{cat.name}</p>
                    <p className="text-[11px] text-slate-500 line-clamp-2">{cat.description}</p>
                  </button>
                ))}
              </div>
            )}

            {step === 2 && (
              <div className="grid sm:grid-cols-2 gap-5">
                <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div>
                    <p className="text-sm font-medium">Enable GST / Tax</p>
                    <p className="text-xs text-slate-500">Calculate tax on invoices</p>
                  </div>
                  <Switch
                    checked={billingConfig.gstEnabled}
                    onCheckedChange={(v) => setBillingConfig({ ...billingConfig, gstEnabled: v })}
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div>
                    <p className="text-sm font-medium">Tax Inclusive Pricing</p>
                    <p className="text-xs text-slate-500">Selling price already includes tax</p>
                  </div>
                  <Switch
                    checked={billingConfig.taxInclusive}
                    onCheckedChange={(v) => setBillingConfig({ ...billingConfig, taxInclusive: v })}
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div>
                    <p className="text-sm font-medium">Round-off Grand Total</p>
                    <p className="text-xs text-slate-500">Round invoice total to nearest integer</p>
                  </div>
                  <Switch
                    checked={billingConfig.roundOffEnabled}
                    onCheckedChange={(v) => setBillingConfig({ ...billingConfig, roundOffEnabled: v })}
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div>
                    <p className="text-sm font-medium">Allow Discounts</p>
                    <p className="text-xs text-slate-500">Enable item &amp; bill discounts</p>
                  </div>
                  <Switch
                    checked={billingConfig.allowDiscounts}
                    onCheckedChange={(v) => setBillingConfig({ ...billingConfig, allowDiscounts: v })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Currency</Label>
                  <Select
                    value={billingConfig.currency}
                    onChange={(e) => {
                      const c = CURRENCIES.find((x) => x.code === e.target.value);
                      setBillingConfig({
                        ...billingConfig,
                        currency: e.target.value,
                        currencySymbol: c?.symbol || "₹",
                      });
                    }}
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name} ({c.symbol})
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Invoice Prefix</Label>
                    <Input
                      value={billingConfig.invoicePrefix}
                      onChange={(e) => setBillingConfig({ ...billingConfig, invoicePrefix: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Start Number</Label>
                    <Input
                      type="number"
                      value={billingConfig.invoiceStartNumber}
                      onChange={(e) =>
                        setBillingConfig({
                          ...billingConfig,
                          invoiceStartNumber: Number(e.target.value),
                          currentInvoiceNumber: Number(e.target.value) - 1,
                        })
                      }
                    />
                  </div>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {productFields.map((field, idx) => (
                    <div
                      key={field.key}
                      className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800"
                    >
                      <div>
                        <p className="text-sm font-medium">{field.label}</p>
                        <p className="text-[11px] text-slate-500">
                          Type: {field.type} {field.required ? "• Required" : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={field.enabled}
                          onCheckedChange={(checked) => {
                            const updated = [...productFields];
                            updated[idx] = { ...field, enabled: checked };
                            setProductFields(updated);
                          }}
                        />
                        {field.isCustom && (
                          <button
                            type="button"
                            onClick={() =>
                              setProductFields(productFields.filter((f) => f.key !== field.key))
                            }
                            className="text-red-500 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex gap-2 pt-2">
                  <Input
                    value={customFieldName}
                    onChange={(e) => setCustomFieldName(e.target.value)}
                    placeholder="Add custom product field (e.g. Rack No, Warranty)"
                  />
                  <Button type="button" variant="outline" onClick={addCustomField} className="gap-1.5">
                    <Plus className="h-4 w-4" /> Add Field
                  </Button>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Printer Type</Label>
                  <Select
                    value={printerConfig.printerType}
                    onChange={(e) =>
                      setPrinterConfig({
                        ...printerConfig,
                        printerType: e.target.value as PrinterConfig["printerType"],
                      })
                    }
                  >
                    <option value="thermal">Thermal Receipt Printer</option>
                    <option value="normal">Normal Laser / Inkjet Printer</option>
                    <option value="pdf">PDF Only</option>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Paper Size</Label>
                  <Select
                    value={printerConfig.paperSize}
                    onChange={(e) =>
                      setPrinterConfig({
                        ...printerConfig,
                        paperSize: e.target.value as PrinterConfig["paperSize"],
                      })
                    }
                  >
                    <option value="58mm">Thermal 58mm</option>
                    <option value="80mm">Thermal 80mm</option>
                    <option value="A4">A4 Standard</option>
                    <option value="custom">Custom Size</option>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Copies per Invoice</Label>
                  <Input
                    type="number"
                    min={1}
                    max={5}
                    value={printerConfig.copies}
                    onChange={(e) =>
                      setPrinterConfig({ ...printerConfig, copies: Number(e.target.value) || 1 })
                    }
                  />
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div>
                    <p className="text-sm font-medium">Auto-Print After Payment</p>
                    <p className="text-xs text-slate-500">Trigger print dialog automatically</p>
                  </div>
                  <Switch
                    checked={printerConfig.autoPrintAfterPayment}
                    onCheckedChange={(v) =>
                      setPrinterConfig({ ...printerConfig, autoPrintAfterPayment: v })
                    }
                  />
                </div>
              </div>
            )}

            {step === 5 && (
              activePlan.enabledModules?.barcodeScanner === false ? (
                <div className="p-6 rounded-xl border border-amber-200 bg-amber-50/50 text-center space-y-2">
                  <p className="font-semibold text-sm text-amber-900">
                    Barcode Scanner is not included in {activePlan.name}
                  </p>
                  <p className="text-xs text-amber-700">
                    You can still search products manually in POS. Click Next to continue.
                  </p>
                </div>
              ) : (
              <div className="space-y-4">
                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label>Scanner Mode</Label>
                    <Select
                      value={scannerConfig.mode}
                      onChange={(e) =>
                        setScannerConfig({
                          ...scannerConfig,
                          mode: e.target.value as ScannerConfig["mode"],
                        })
                      }
                    >
                      <option value="usb_hid">USB Scanner</option>
                      <option value="wireless">Wireless 2.4GHz / Bluetooth</option>
                      <option value="keyboard_wedge">Keyboard-Wedge Mode</option>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Prefix (Optional)</Label>
                    <Input
                      value={scannerConfig.prefix}
                      onChange={(e) => setScannerConfig({ ...scannerConfig, prefix: e.target.value })}
                      placeholder="None"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Suffix Key</Label>
                    <Select
                      value={scannerConfig.suffix}
                      onChange={(e) =>
                        setScannerConfig({
                          ...scannerConfig,
                          suffix: e.target.value as ScannerConfig["suffix"],
                        })
                      }
                    >
                      <option value="Enter">Enter Key (Default)</option>
                      <option value="Tab">Tab Key</option>
                      <option value="None">None</option>
                    </Select>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-dashed border-blue-300 bg-blue-50/40 dark:bg-blue-950/20 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-blue-800 dark:text-blue-300">
                    <ScanBarcode className="h-4 w-4" /> Live Scanner Test Box
                  </div>
                  <p className="text-xs text-slate-500">
                    Click inside the box below and scan any product barcode with your USB/wireless scanner.
                  </p>
                  <Input
                    value={scannerTestValue}
                    onChange={(e) => setScannerTestValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && scannerTestValue.trim()) {
                        e.preventDefault();
                        setScannerLastResult(scannerTestValue.trim());
                        setScannerTestValue("");
                      }
                    }}
                    placeholder="Focus here and scan a barcode..."
                  />
                  {scannerLastResult && (
                    <p className="text-xs text-emerald-600 font-medium">
                      ✓ Detected Barcode: <span className="font-mono">{scannerLastResult}</span>
                    </p>
                  )}
                </div>
              </div>
              )
            )}

            {step === 6 && (
              <div className="grid sm:grid-cols-2 gap-3">
                {[
                  { key: "showProductImages", label: "Show Product Images" },
                  { key: "showSku", label: "Show SKU on Product Cards" },
                  { key: "showBarcode", label: "Show Barcode on Cards" },
                  { key: "enableQuickSearch", label: "Enable Quick Search (F2)" },
                  { key: "enableCustomerSelection", label: "Enable Customer Selection (F4)" },
                  { key: "enableDiscounts", label: "Enable Bill & Item Discounts" },
                  { key: "enableMultiplePayments", label: "Enable Cash / UPI / Card / Split" },
                ].map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800"
                  >
                    <span className="text-sm font-medium">{item.label}</span>
                    <Switch
                      checked={Boolean(posConfig[item.key as keyof PosScreenConfig])}
                      onCheckedChange={(v) => setPosConfig({ ...posConfig, [item.key]: v })}
                    />
                  </div>
                ))}
              </div>
            )}

            {step === 7 && (
              <div className="grid sm:grid-cols-3 gap-4">
                {DEFAULT_PRINT_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setSelectedTemplateId(tpl.id)}
                    className={cn(
                      "text-left p-4 rounded-xl border transition-all cursor-pointer space-y-2",
                      selectedTemplateId === tpl.id
                        ? "border-blue-600 bg-blue-50/70 dark:bg-blue-950/30 ring-2 ring-blue-500/20"
                        : "border-slate-200 dark:border-slate-800"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant="secondary">{tpl.paperSize}</Badge>
                      {selectedTemplateId === tpl.id && <Check className="h-4 w-4 text-blue-600" />}
                    </div>
                    <p className="font-semibold text-sm">{tpl.name}</p>
                    <p className="text-xs text-slate-500">
                      {tpl.elements.filter((e) => e.visible).length} active invoice sections
                    </p>
                  </button>
                ))}
              </div>
            )}

            {step === 8 && (
              <div className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 space-y-1">
                    <p className="text-xs text-slate-500">Shop &amp; Category</p>
                    <p className="font-semibold">{shopName || "Unnamed Shop"}</p>
                    <p className="text-xs">{DEFAULT_BUSINESS_CATEGORIES.find((c) => c.id === categoryId)?.name}</p>
                  </div>
                  <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-800/50 space-y-1">
                    <p className="text-xs text-slate-500">Billing &amp; Printer</p>
                    <p className="font-semibold">
                      {billingConfig.currency} ({billingConfig.currencySymbol}) • Prefix {billingConfig.invoicePrefix}
                    </p>
                    <p className="text-xs">
                      {printerConfig.printerType.toUpperCase()} ({printerConfig.paperSize})
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between p-4 rounded-xl border border-blue-200 bg-blue-50/50 dark:bg-blue-950/20">
                  <div className="flex items-center gap-3">
                    <Sparkles className="h-5 w-5 text-blue-600" />
                    <div>
                      <p className="text-sm font-medium">Load Sample Demo Products</p>
                      <p className="text-xs text-slate-500">
                        Pre-populate a few products for your category so you can test POS billing immediately
                      </p>
                    </div>
                  </div>
                  <Switch checked={seedDemo} onCheckedChange={setSeedDemo} />
                </div>
              </div>
            )}

            {step === 9 && (
              <div className="text-center py-6 space-y-3">
                <div className="h-14 w-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                  <Check className="h-7 w-7" />
                </div>
                <h3 className="text-lg font-bold">Ready to Launch {shopName || "Your Shop"}!</h3>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  Click &ldquo;Complete Setup&rdquo; below to create your isolated shop workspace,
                  save your print templates, and open your dashboard.
                </p>
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
              <Button
                type="button"
                variant="outline"
                disabled={step === 0 || saving}
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="gap-1.5"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </Button>

              {step < STEPS.length - 1 ? (
                <Button
                  type="button"
                  onClick={() => {
                    if (step === 0 && !shopName.trim()) {
                      toast.error("Please enter your shop name");
                      return;
                    }
                    setStep((s) => Math.min(STEPS.length - 1, s + 1));
                  }}
                  className="gap-1.5"
                >
                  Next <ChevronRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="accent"
                  disabled={saving}
                  onClick={handleCompleteSetup}
                  className="gap-2"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Complete Setup
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function OnboardingWizardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
          Loading Shop Setup Wizard...
        </div>
      }
    >
      <OnboardingWizardContent />
    </Suspense>
  );
}
