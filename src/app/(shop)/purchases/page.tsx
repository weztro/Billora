"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, ShoppingBag } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import {
  createPurchaseTransaction,
  getProducts,
  getPurchases,
  getSuppliers,
} from "@/services/firestore-service";
import { Product, Purchase, PurchaseItem, Supplier } from "@/types";
import { ShopLayout } from "@/components/layout/ShopLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function PurchasesPage() {
  const { shop, user, profile } = useAuth();
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [open, setOpen] = useState(false);

  const [supplierId, setSupplierId] = useState("");
  const [productId, setProductId] = useState("");
  const [qty, setQty] = useState(10);
  const [unitCost, setUnitCost] = useState(0);
  const [items, setItems] = useState<PurchaseItem[]>([]);

  const currency = shop?.billingConfig?.currencySymbol || "₹";

  const load = async () => {
    if (!shop?.id) return;
    const [pur, sup, prod] = await Promise.all([
      getPurchases(shop.id),
      getSuppliers(shop.id),
      getProducts(shop.id),
    ]);
    setPurchases(pur);
    setSuppliers(sup);
    setProducts(prod);
  };

  useEffect(() => {
    load();
  }, [shop?.id]);

  const addItem = () => {
    const p = products.find((x) => x.id === productId);
    if (!p || qty <= 0) return;
    setItems((prev) => [
      ...prev,
      {
        productId: p.id,
        productName: p.name,
        quantity: qty,
        unitCost: unitCost || p.purchasePrice || 0,
        taxRate: p.taxRate || 0,
        lineTotal: qty * (unitCost || p.purchasePrice || 0),
      },
    ]);
    setProductId("");
    setQty(10);
    setUnitCost(0);
  };

  const handleSavePurchase = async () => {
    if (!shop?.id || !user || items.length === 0) {
      toast.error("Add at least one product to the purchase entry");
      return;
    }
    const sup = suppliers.find((s) => s.id === supplierId);
    const total = items.reduce((s, i) => s + i.lineTotal, 0);

    await createPurchaseTransaction(
      shop.id,
      {
        shopId: shop.id,
        purchaseNumber: `PUR-${Date.now().toString().slice(-6)}`,
        supplierId: sup?.id || "direct",
        supplierName: sup?.name || "Direct Purchase",
        items,
        subtotal: total,
        taxTotal: 0,
        grandTotal: total,
        paidAmount: total,
        paymentStatus: "paid",
        createdByUid: user.uid,
      },
      profile?.displayName || "Owner"
    );

    toast.success("Purchase recorded & stock updated");
    setItems([]);
    setOpen(false);
    load();
  };

  return (
    <ShopLayout>
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Purchases &amp; Stock-In</h1>
            <p className="text-sm text-slate-500">Record supplier invoices and automatically increment inventory</p>
          </div>
          <Button size="sm" onClick={() => setOpen(true)} className="gap-1.5">
            <Plus className="h-3.5 w-3.5" /> New Purchase Entry
          </Button>
        </div>

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Purchase #</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {purchases.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs font-semibold">{p.purchaseNumber}</TableCell>
                  <TableCell className="text-xs">{formatDate(p.createdAt)}</TableCell>
                  <TableCell>{p.supplierName}</TableCell>
                  <TableCell>{p.items.length} items</TableCell>
                  <TableCell className="font-semibold">{formatCurrency(p.grandTotal, currency)}</TableCell>
                  <TableCell>
                    <Badge variant="success">{p.paymentStatus}</Badge>
                  </TableCell>
                </TableRow>
              ))}
              {purchases.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-slate-500">
                    <ShoppingBag className="h-6 w-6 mx-auto mb-1 text-slate-300" />
                    No purchase entries yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-w-xl" onClose={() => setOpen(false)}>
            <DialogHeader>
              <DialogTitle>Record Purchase Entry</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Supplier</Label>
                <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                  <option value="">Direct / Walk-in Supplier</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </Select>
              </div>

              <div className="grid grid-cols-12 gap-2 items-end">
                <div className="col-span-5 space-y-1">
                  <Label>Product</Label>
                  <Select
                    value={productId}
                    onChange={(e) => {
                      setProductId(e.target.value);
                      const p = products.find((x) => x.id === e.target.value);
                      if (p) setUnitCost(p.purchasePrice || p.sellingPrice);
                    }}
                  >
                    <option value="">Select product...</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </Select>
                </div>
                <div className="col-span-3 space-y-1">
                  <Label>Qty</Label>
                  <Input type="number" value={qty} onChange={(e) => setQty(Number(e.target.value))} />
                </div>
                <div className="col-span-2 space-y-1">
                  <Label>Cost</Label>
                  <Input type="number" value={unitCost} onChange={(e) => setUnitCost(Number(e.target.value))} />
                </div>
                <div className="col-span-2">
                  <Button type="button" onClick={addItem} className="w-full">Add</Button>
                </div>
              </div>

              {items.length > 0 && (
                <div className="border rounded-lg divide-y text-xs">
                  {items.map((it, idx) => (
                    <div key={idx} className="p-2.5 flex justify-between">
                      <span>{it.productName} × {it.quantity}</span>
                      <span className="font-semibold">{formatCurrency(it.lineTotal, currency)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={handleSavePurchase}>Complete Purchase</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ShopLayout>
  );
}
