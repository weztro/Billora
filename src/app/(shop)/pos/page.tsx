"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Grid,
  List,
  Minus,
  PauseCircle,
  Plus,
  Printer,
  RotateCcw,
  ScanBarcode,
  Search,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useBarcodeScanner } from "@/hooks/useBarcodeScanner";
import {
  createSaleTransaction,
  getCustomers,
  getPrintTemplates,
  getProducts,
  getSales,
  saveCustomer,
} from "@/services/firestore-service";
import { downloadSalePdf, printSaleInvoice } from "@/services/printing-service";
import { CartItem, Customer, PaymentBreakdown, PrintTemplate, Product, Sale } from "@/types";
import { ShopLayout } from "@/components/layout/ShopLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn, formatCurrency, roundCurrency } from "@/lib/utils";
import { DEFAULT_PRINT_TEMPLATES } from "@/constants/default-templates";

export default function PosPage() {
  const { shop, user, profile, hasPermission, refreshShop } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [heldSales, setHeldSales] = useState<Sale[]>([]);
  const [templates, setTemplates] = useState<PrintTemplate[]>(DEFAULT_PRINT_TEMPLATES);

  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  // Cart & Invoice State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCartIdx, setSelectedCartIdx] = useState<number | null>(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [invoiceDiscountPercent, setInvoiceDiscountPercent] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "upi" | "card" | "split">("cash");
  const [splitBreakdown, setSplitBreakdown] = useState<PaymentBreakdown>({ cash: 0, upi: 0, card: 0 });
  const [amountTendered, setAmountTendered] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);

  // Dialogs
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [newCustomerForm, setNewCustomerForm] = useState({ name: "", phone: "", gstNumber: "" });
  const [heldModalOpen, setHeldModalOpen] = useState(false);
  const [completedSale, setCompletedSale] = useState<Sale | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const customerSelectRef = useRef<HTMLSelectElement>(null);

  const currency = shop?.billingConfig?.currencySymbol || "₹";
  const taxInclusive = shop?.billingConfig?.taxInclusive ?? true;
  const gstEnabled = shop?.billingConfig?.gstEnabled ?? true;
  const roundOffEnabled = shop?.billingConfig?.roundOffEnabled ?? true;

  const loadPosData = useCallback(async () => {
    if (!shop?.id) return;
    const [prods, custs, allSales, tpls] = await Promise.all([
      getProducts(shop.id),
      getCustomers(shop.id),
      getSales(shop.id, 60),
      getPrintTemplates(shop.id),
    ]);
    setProducts(prods);
    setCustomers(custs);
    setHeldSales(allSales.filter((s) => s.status === "held"));
    setTemplates(tpls);
    if (shop.posConfig?.defaultView) {
      setViewMode(shop.posConfig.defaultView);
    }
  }, [shop?.id, shop?.posConfig?.defaultView]);

  useEffect(() => {
    loadPosData();
  }, [loadPosData]);

  const recalcCartItem = useCallback(
    (item: CartItem): CartItem => {
      const gross = roundCurrency(item.unitPrice * item.quantity);
      const discountAmount = roundCurrency((gross * item.discountPercent) / 100);
      const net = roundCurrency(gross - discountAmount);
      let taxAmount = 0;
      if (gstEnabled && item.taxRate > 0) {
        if (taxInclusive) {
          taxAmount = roundCurrency(net - net / (1 + item.taxRate / 100));
        } else {
          taxAmount = roundCurrency((net * item.taxRate) / 100);
        }
      }
      const lineTotal = taxInclusive ? net : roundCurrency(net + taxAmount);
      return { ...item, discountAmount, taxAmount, lineTotal };
    },
    [gstEnabled, taxInclusive]
  );

  const addProductToCart = useCallback(
    (product: Product) => {
      setCart((prev) => {
        const existingIdx = prev.findIndex((i) => i.productId === product.id);
        if (existingIdx >= 0) {
          const updated = [...prev];
          const curr = updated[existingIdx];
          updated[existingIdx] = recalcCartItem({
            ...curr,
            quantity: curr.quantity + 1,
          });
          setSelectedCartIdx(existingIdx);
          return updated;
        }
        const newItem = recalcCartItem({
          productId: product.id,
          name: product.name,
          sku: product.sku || "",
          barcode: product.barcode || "",
          unit: product.unit || "pcs",
          quantity: 1,
          unitPrice: product.sellingPrice,
          mrp: product.mrp || product.sellingPrice,
          taxRate: gstEnabled ? product.taxRate || 0 : 0,
          discountPercent: 0,
          discountAmount: 0,
          taxAmount: 0,
          lineTotal: product.sellingPrice,
          maxStock: product.stock,
        });
        setSelectedCartIdx(prev.length);
        return [...prev, newItem];
      });
    },
    [gstEnabled, recalcCartItem]
  );

  // Global USB/Wireless Barcode Scanner listener
  const handleBarcodeScan = useCallback(
    (code: string) => {
      const match = products.find(
        (p) => p.barcode?.toLowerCase() === code.toLowerCase() || p.sku?.toLowerCase() === code.toLowerCase()
      );
      if (match) {
        addProductToCart(match);
        toast.success(`Scanned: ${match.name}`, { duration: 1500 });
      } else {
        toast.error(`Unknown barcode: ${code}`);
      }
    },
    [products, addProductToCart]
  );

  useBarcodeScanner({
    enabled: shop?.scannerConfig?.enabled ?? true,
    prefix: shop?.scannerConfig?.prefix || "",
    suffix: shop?.scannerConfig?.suffix || "Enter",
    onScan: handleBarcodeScan,
  });

  // Totals Calculation
  const totals = useMemo(() => {
    const subtotal = roundCurrency(cart.reduce((s, i) => s + i.unitPrice * i.quantity, 0));
    const itemDiscountTotal = roundCurrency(cart.reduce((s, i) => s + i.discountAmount, 0));
    const afterItemDiscount = roundCurrency(subtotal - itemDiscountTotal);
    const invoiceDiscountAmount = roundCurrency((afterItemDiscount * invoiceDiscountPercent) / 100);
    const taxTotal = roundCurrency(cart.reduce((s, i) => s + i.taxAmount, 0));
    const rawTotal = roundCurrency(
      afterItemDiscount - invoiceDiscountAmount + (taxInclusive ? 0 : taxTotal)
    );
    const grandTotal = roundOffEnabled ? Math.round(rawTotal) : rawTotal;
    const roundOff = roundCurrency(grandTotal - rawTotal);

    return {
      subtotal,
      itemDiscountTotal,
      invoiceDiscountAmount,
      taxTotal,
      roundOff,
      grandTotal,
    };
  }, [cart, invoiceDiscountPercent, taxInclusive, roundOffEnabled]);

  useEffect(() => {
    setAmountTendered(totals.grandTotal);
  }, [totals.grandTotal]);

  const handleCompleteSale = useCallback(
    async (status: "completed" | "held" = "completed") => {
      if (!shop?.id || !user) return;
      if (cart.length === 0) {
        toast.error("Cart is empty");
        return;
      }

      setSubmitting(true);
      try {
        const cust = customers.find((c) => c.id === selectedCustomerId);
        const breakdown: PaymentBreakdown =
          paymentMethod === "split"
            ? splitBreakdown
            : {
                cash: paymentMethod === "cash" ? totals.grandTotal : 0,
                upi: paymentMethod === "upi" ? totals.grandTotal : 0,
                card: paymentMethod === "card" ? totals.grandTotal : 0,
              };

        const sale = await createSaleTransaction({
          shopId: shop.id,
          customerId: cust?.id,
          customerName: cust?.name || "Walk-in Customer",
          customerPhone: cust?.phone,
          customerGst: cust?.gstNumber,
          cashierUid: user.uid,
          cashierName: profile?.displayName || user.email || "Cashier",
          items: cart,
          invoiceDiscountPercent,
          invoiceDiscountAmount: totals.invoiceDiscountAmount,
          paymentMethod,
          paymentBreakdown: breakdown,
          amountTendered: paymentMethod === "cash" ? amountTendered : totals.grandTotal,
          changeGiven:
            paymentMethod === "cash" ? Math.max(0, roundCurrency(amountTendered - totals.grandTotal)) : 0,
          status,
        });

        if (status === "held") {
          toast.info(`Invoice held (${sale.invoiceNumber})`);
        } else {
          toast.success(`Invoice ${sale.invoiceNumber} completed!`);
          setCompletedSale(sale);
          if (shop.printerConfig?.autoPrintAfterPayment) {
            const activeTpl =
              templates.find((t) => t.isDefault) || templates[0] || DEFAULT_PRINT_TEMPLATES[0];
            printSaleInvoice(sale, shop, activeTpl, shop.printerConfig);
          }
        }

        setCart([]);
        setInvoiceDiscountPercent(0);
        setSelectedCustomerId("");
        await Promise.all([loadPosData(), refreshShop()]);
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Failed to complete sale");
      } finally {
        setSubmitting(false);
      }
    },
    [
      shop,
      user,
      cart,
      customers,
      selectedCustomerId,
      profile,
      invoiceDiscountPercent,
      totals,
      paymentMethod,
      splitBreakdown,
      amountTendered,
      templates,
      loadPosData,
      refreshShop,
    ]
  );

  // Keyboard shortcuts: F2, F4, F8, Delete, Esc
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === "F4") {
        e.preventDefault();
        customerSelectRef.current?.focus();
      } else if (e.key === "F8") {
        e.preventDefault();
        handleCompleteSale("completed");
      } else if (e.key === "Delete" && selectedCartIdx !== null) {
        const activeTag = (document.activeElement as HTMLElement)?.tagName;
        if (activeTag !== "INPUT" && activeTag !== "TEXTAREA") {
          e.preventDefault();
          setCart((prev) => prev.filter((_, idx) => idx !== selectedCartIdx));
          setSelectedCartIdx(null);
        }
      } else if (e.key === "Escape") {
        setCompletedSale(null);
        setCustomerModalOpen(false);
        setHeldModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleCompleteSale, selectedCartIdx]);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(products.map((p) => p.categoryName).filter(Boolean)))],
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = search.toLowerCase();
    return products.filter((p) => {
      const matchCat = selectedCategory === "All" || p.categoryName === selectedCategory;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.barcode?.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [products, selectedCategory, search]);

  const activeTemplate =
    templates.find((t) => t.isDefault) || templates[0] || DEFAULT_PRINT_TEMPLATES[0];

  return (
    <ShopLayout>
      <div className="grid lg:grid-cols-12 gap-4 h-[calc(100vh-5.5rem)]">
        {/* LEFT SECTION: Product & Barcode Search + Catalog */}
        <div className="lg:col-span-7 flex flex-col bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  ref={searchInputRef}
                  data-barcode-input="true"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && search.trim()) {
                      const exact = products.find(
                        (p) =>
                          p.barcode?.toLowerCase() === search.trim().toLowerCase() ||
                          p.sku?.toLowerCase() === search.trim().toLowerCase()
                      );
                      if (exact) {
                        e.preventDefault();
                        addProductToCart(exact);
                        setSearch("");
                      }
                    }
                  }}
                  placeholder="Search product or scan barcode... (F2)"
                  className="pl-9 pr-24 h-10"
                />
                <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 text-[11px] text-slate-400">
                  <ScanBarcode className="h-3.5 w-3.5" /> Scanner Ready
                </span>
              </div>

              <div className="flex border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={cn(
                    "p-2 cursor-pointer",
                    viewMode === "grid" ? "bg-blue-600 text-white" : "text-slate-500"
                  )}
                >
                  <Grid className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={cn(
                    "p-2 cursor-pointer",
                    viewMode === "list" ? "bg-blue-600 text-white" : "text-slate-500"
                  )}
                >
                  <List className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={cn(
                    "px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap cursor-pointer transition-colors",
                    selectedCategory === cat
                      ? "bg-[#1E3A8A] text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                  )}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {viewMode === "grid" ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
                {filteredProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addProductToCart(p)}
                    className="text-left p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 hover:shadow-xs transition-all bg-white dark:bg-slate-950/40 cursor-pointer flex flex-col justify-between"
                  >
                    <div>
                      {shop?.posConfig?.showProductImages !== false && p.imageUrl && (
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          className="h-20 w-full object-cover rounded-lg mb-2"
                        />
                      )}
                      <p className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2">
                        {p.name}
                      </p>
                      {shop?.posConfig?.showSku !== false && p.sku && (
                        <p className="text-[10px] text-slate-400 font-mono mt-0.5">{p.sku}</p>
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-sm font-bold text-blue-700 dark:text-blue-400">
                        {formatCurrency(p.sellingPrice, currency)}
                      </span>
                      <Badge variant={p.stock <= p.minStock ? "destructive" : "secondary"} className="text-[10px] px-1.5">
                        {p.stock} {p.unit}
                      </Badge>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addProductToCart(p)}
                    className="w-full flex items-center justify-between py-2.5 px-2 hover:bg-slate-50 dark:hover:bg-slate-800/40 text-left cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-medium">{p.name}</p>
                      <p className="text-xs text-slate-400 font-mono">{p.barcode || p.sku}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="secondary">{p.stock} {p.unit}</Badge>
                      <span className="font-bold text-sm text-blue-700">
                        {formatCurrency(p.sellingPrice, currency)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-3 text-[11px] text-slate-500">
            <span><kbd className="px-1 py-0.5 bg-white border rounded">F2</kbd> Search</span>
            <span><kbd className="px-1 py-0.5 bg-white border rounded">F4</kbd> Customer</span>
            <span><kbd className="px-1 py-0.5 bg-white border rounded">F8</kbd> Pay</span>
            <span><kbd className="px-1 py-0.5 bg-white border rounded">Del</kbd> Remove Item</span>
          </div>
        </div>

        {/* RIGHT SECTION: Current Invoice & Payment */}
        <div className="lg:col-span-5 flex flex-col bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
            <Users className="h-4 w-4 text-slate-400 shrink-0" />
            <Select
              ref={customerSelectRef}
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="flex-1 h-9 text-xs"
            >
              <option value="">Walk-in Customer (F4)</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.phone})
                </option>
              ))}
            </Select>
            <Button size="icon" variant="outline" onClick={() => setCustomerModalOpen(true)} title="Quick Add Customer">
              <UserPlus className="h-4 w-4" />
            </Button>
            {heldSales.length > 0 && (
              <Button size="sm" variant="secondary" onClick={() => setHeldModalOpen(true)} className="gap-1 text-xs">
                <Clock className="h-3.5 w-3.5" /> Held ({heldSales.length})
              </Button>
            )}
          </div>

          {/* Cart Items */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 p-6 text-center">
                <ScanBarcode className="h-10 w-10 mb-2 opacity-40" />
                <p className="text-sm font-medium">Cart is empty</p>
                <p className="text-xs">Click a product or scan a barcode to start billing</p>
              </div>
            ) : (
              cart.map((item, idx) => (
                <div
                  key={item.productId}
                  onClick={() => setSelectedCartIdx(idx)}
                  className={cn(
                    "p-3 flex items-center justify-between gap-2 cursor-pointer",
                    selectedCartIdx === idx && "bg-blue-50/60 dark:bg-blue-950/20"
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold truncate">{item.name}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <input
                        type="number"
                        disabled={!hasPermission("pos.price_override")}
                        value={item.unitPrice}
                        onChange={(e) => {
                          const price = Math.max(0, Number(e.target.value));
                          setCart((prev) =>
                            prev.map((c, i) => (i === idx ? recalcCartItem({ ...c, unitPrice: price }) : c))
                          );
                        }}
                        className="w-16 h-6 text-xs border rounded px-1.5 bg-white dark:bg-slate-800"
                        title="Unit Price"
                      />
                      <span className="text-[11px] text-slate-400">
                        Disc%
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={item.discountPercent}
                        onChange={(e) => {
                          const disc = Math.min(100, Math.max(0, Number(e.target.value)));
                          setCart((prev) =>
                            prev.map((c, i) => (i === idx ? recalcCartItem({ ...c, discountPercent: disc }) : c))
                          );
                        }}
                        className="w-12 h-6 text-xs border rounded px-1 bg-white dark:bg-slate-800"
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCart((prev) =>
                          prev
                            .map((c, i) => (i === idx ? recalcCartItem({ ...c, quantity: c.quantity - 1 }) : c))
                            .filter((c) => c.quantity > 0)
                        );
                      }}
                      className="h-7 w-7 rounded border flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-7 text-center text-xs font-semibold">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCart((prev) =>
                          prev.map((c, i) => (i === idx ? recalcCartItem({ ...c, quantity: c.quantity + 1 }) : c))
                        );
                      }}
                      className="h-7 w-7 rounded border flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>

                  <div className="text-right min-w-[70px]">
                    <p className="text-xs font-bold">{formatCurrency(item.lineTotal, currency)}</p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCart((prev) => prev.filter((_, i) => i !== idx));
                      }}
                      className="text-[11px] text-red-500 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Totals & Payment Footer */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatCurrency(totals.subtotal, currency)}</span>
              </div>
              <div className="flex justify-between items-center text-slate-600">
                <span>Bill Discount (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={invoiceDiscountPercent}
                  onChange={(e) => setInvoiceDiscountPercent(Math.min(100, Math.max(0, Number(e.target.value))))}
                  className="w-16 h-6 text-right border rounded px-1.5 bg-white dark:bg-slate-900"
                />
              </div>
              {gstEnabled && (
                <div className="flex justify-between text-slate-600">
                  <span>Tax (GST {taxInclusive ? "Incl." : "Excl."})</span>
                  <span>{formatCurrency(totals.taxTotal, currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-slate-900 dark:text-white pt-1.5 border-t border-slate-200 dark:border-slate-800">
                <span>Grand Total</span>
                <span className="text-blue-700 dark:text-blue-400">
                  {formatCurrency(totals.grandTotal, currency)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {(["cash", "upi", "card", "split"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={cn(
                    "py-1.5 rounded-lg text-xs font-semibold uppercase border cursor-pointer",
                    paymentMethod === m
                      ? "bg-[#1E3A8A] text-white border-[#1E3A8A]"
                      : "bg-white dark:bg-slate-900 text-slate-600 border-slate-200 dark:border-slate-700"
                  )}
                >
                  {m}
                </button>
              ))}
            </div>

            {paymentMethod === "cash" && (
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">Tendered:</span>
                  <Input
                    type="number"
                    value={amountTendered}
                    onChange={(e) => setAmountTendered(Number(e.target.value))}
                    className="h-7 w-24 text-xs"
                  />
                </div>
                <span className="font-medium text-emerald-600">
                  Change: {formatCurrency(Math.max(0, amountTendered - totals.grandTotal), currency)}
                </span>
              </div>
            )}

            {paymentMethod === "split" && (
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <Label className="text-[10px]">Cash</Label>
                  <Input
                    type="number"
                    value={splitBreakdown.cash}
                    onChange={(e) => setSplitBreakdown({ ...splitBreakdown, cash: Number(e.target.value) })}
                    className="h-7 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[10px]">UPI</Label>
                  <Input
                    type="number"
                    value={splitBreakdown.upi}
                    onChange={(e) => setSplitBreakdown({ ...splitBreakdown, upi: Number(e.target.value) })}
                    className="h-7 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[10px]">Card</Label>
                  <Input
                    type="number"
                    value={splitBreakdown.card}
                    onChange={(e) => setSplitBreakdown({ ...splitBreakdown, card: Number(e.target.value) })}
                    className="h-7 text-xs"
                  />
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setCart([]);
                  setInvoiceDiscountPercent(0);
                }}
                title="Clear Bill"
              >
                <Trash2 className="h-4 w-4 text-red-500" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={cart.length === 0 || submitting}
                onClick={() => handleCompleteSale("held")}
                className="gap-1"
              >
                <PauseCircle className="h-4 w-4" /> Hold
              </Button>
              <Button
                type="button"
                variant="accent"
                className="flex-1 gap-2 font-semibold"
                disabled={cart.length === 0 || submitting}
                onClick={() => handleCompleteSale("completed")}
              >
                <CreditCard className="h-4 w-4" />
                Complete Payment (F8)
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Add Customer Modal */}
      <Dialog open={customerModalOpen} onOpenChange={setCustomerModalOpen}>
        <DialogContent onClose={() => setCustomerModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>Quick Add Customer</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1">
              <Label>Name *</Label>
              <Input
                value={newCustomerForm.name}
                onChange={(e) => setNewCustomerForm({ ...newCustomerForm, name: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Phone *</Label>
              <Input
                value={newCustomerForm.phone}
                onChange={(e) => setNewCustomerForm({ ...newCustomerForm, phone: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>GSTIN (Optional)</Label>
              <Input
                value={newCustomerForm.gstNumber}
                onChange={(e) => setNewCustomerForm({ ...newCustomerForm, gstNumber: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCustomerModalOpen(false)}>Cancel</Button>
            <Button
              onClick={async () => {
                if (!shop?.id || !newCustomerForm.name || !newCustomerForm.phone) return;
                const id = await saveCustomer(shop.id, newCustomerForm);
                await loadPosData();
                setSelectedCustomerId(id);
                setCustomerModalOpen(false);
                setNewCustomerForm({ name: "", phone: "", gstNumber: "" });
                toast.success("Customer added & selected");
              }}
            >
              Save &amp; Select
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Held Invoices Modal */}
      <Dialog open={heldModalOpen} onOpenChange={setHeldModalOpen}>
        <DialogContent onClose={() => setHeldModalOpen(false)}>
          <DialogHeader>
            <DialogTitle>Resume Held Invoice</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            {heldSales.map((hs) => (
              <div key={hs.id} className="p-3 border rounded-lg flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">{hs.invoiceNumber}</p>
                  <p className="text-xs text-slate-500">
                    {hs.customerName} • {hs.items.length} items • {formatCurrency(hs.grandTotal, currency)}
                  </p>
                </div>
                <Button
                  size="sm"
                  onClick={() => {
                    setCart(hs.items);
                    setInvoiceDiscountPercent(hs.invoiceDiscountPercent || 0);
                    setHeldModalOpen(false);
                    toast.success("Held invoice restored to cart");
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5 mr-1" /> Resume
                </Button>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Payment Completion Dialog */}
      <Dialog open={!!completedSale} onOpenChange={() => setCompletedSale(null)}>
        <DialogContent onClose={() => setCompletedSale(null)}>
          <div className="text-center space-y-3 py-2">
            <div className="h-12 w-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h3 className="text-lg font-bold">Payment Completed!</h3>
            <p className="text-sm text-slate-500">
              Invoice <span className="font-mono font-semibold text-slate-900">{completedSale?.invoiceNumber}</span>
            </p>
            <p className="text-2xl font-bold text-blue-700">
              {formatCurrency(completedSale?.grandTotal || 0, currency)}
            </p>
            {completedSale && completedSale.changeGiven > 0 && (
              <p className="text-xs text-emerald-600 font-medium">
                Change to return: {formatCurrency(completedSale.changeGiven, currency)}
              </p>
            )}
          </div>
          <DialogFooter className="sm:justify-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                if (completedSale && shop) {
                  printSaleInvoice(completedSale, shop, activeTemplate, shop.printerConfig);
                }
              }}
              className="gap-1.5"
            >
              <Printer className="h-4 w-4" /> Print Receipt
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                if (completedSale && shop) {
                  downloadSalePdf(completedSale, shop, activeTemplate);
                }
              }}
              className="gap-1.5"
            >
              <Download className="h-4 w-4" /> Download PDF
            </Button>
            <Button onClick={() => setCompletedSale(null)}>New Bill</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </ShopLayout>
  );
}
