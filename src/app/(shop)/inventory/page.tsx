"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, ArrowDownCircle, ArrowUpCircle, Boxes, History } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import {
  adjustStockTransaction,
  getInventoryTransactions,
  getProducts,
} from "@/services/firestore-service";
import { InventoryTransaction, Product } from "@/types";
import { ShopLayout } from "@/components/layout/ShopLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatCurrency, formatDateTime } from "@/lib/utils";

export default function InventoryPage() {
  const { shop, user, profile } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [transactions, setTransactions] = useState<InventoryTransaction[]>([]);
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [adjType, setAdjType] = useState<"stock_in" | "stock_out" | "adjustment">("stock_in");
  const [adjQty, setAdjQty] = useState(1);
  const [adjReason, setAdjReason] = useState("");

  const currency = shop?.billingConfig?.currencySymbol || "₹";

  const load = async () => {
    if (!shop?.id) return;
    const [p, t] = await Promise.all([getProducts(shop.id), getInventoryTransactions(shop.id)]);
    setProducts(p);
    setTransactions(t);
  };

  useEffect(() => {
    load();
  }, [shop?.id]);

  const lowStock = products.filter((p) => p.stock <= p.minStock);
  const totalValuation = products.reduce(
    (sum, p) => sum + p.stock * (p.purchasePrice || p.sellingPrice),
    0
  );

  const handleAdjust = async () => {
    if (!shop?.id || !selectedProduct || !user) return;
    const delta = adjType === "stock_out" ? -Math.abs(adjQty) : Math.abs(adjQty);
    try {
      await adjustStockTransaction({
        shopId: shop.id,
        productId: selectedProduct.id,
        quantityChange: delta,
        type: adjType,
        reason: adjReason || `Manual ${adjType.replace("_", " ")}`,
        userUid: user.uid,
        userName: profile?.displayName || user.email || "Staff",
      });
      toast.success("Stock updated safely");
      setAdjustOpen(false);
      setAdjQty(1);
      setAdjReason("");
      load();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update stock");
    }
  };

  return (
    <ShopLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Inventory Management</h1>
          <p className="text-sm text-slate-500">
            Transaction-safe stock adjustments, low-stock alerts, valuation, and audit history
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Inventory Valuation (Cost)</p>
              <p className="text-2xl font-bold mt-1">{formatCurrency(totalValuation, currency)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Total Units in Stock</p>
              <p className="text-2xl font-bold mt-1">
                {products.reduce((s, p) => s + p.stock, 0)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Low Stock Alerts</p>
              <p className="text-2xl font-bold mt-1 text-amber-600">{lowStock.length}</p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="stock">
          <TabsList>
            <TabsTrigger value="stock">Current Stock</TabsTrigger>
            <TabsTrigger value="low">Low Stock ({lowStock.length})</TabsTrigger>
            <TabsTrigger value="history">Stock History</TabsTrigger>
          </TabsList>

          <TabsContent value="stock">
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Batch / Expiry</TableHead>
                    <TableHead>Current Stock</TableHead>
                    <TableHead>Min Stock</TableHead>
                    <TableHead>Valuation</TableHead>
                    <TableHead>Adjust</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {p.batchNumber || "—"} {p.expiryDate ? `• Exp: ${p.expiryDate}` : ""}
                      </TableCell>
                      <TableCell>
                        <Badge variant={p.stock <= p.minStock ? "destructive" : "success"}>
                          {p.stock} {p.unit}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">{p.minStock}</TableCell>
                      <TableCell>
                        {formatCurrency(p.stock * (p.purchasePrice || p.sellingPrice), currency)}
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedProduct(p);
                            setAdjustOpen(true);
                          }}
                        >
                          Adjust Stock
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          <TabsContent value="low">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-amber-600">
                  <AlertTriangle className="h-4 w-4" /> Items Below Minimum Stock
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>Current</TableHead>
                      <TableHead>Min Threshold</TableHead>
                      <TableHead>Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lowStock.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="font-medium">{p.name}</TableCell>
                        <TableCell>
                          <Badge variant="destructive">{p.stock} {p.unit}</Badge>
                        </TableCell>
                        <TableCell>{p.minStock}</TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            onClick={() => {
                              setSelectedProduct(p);
                              setAdjType("stock_in");
                              setAdjustOpen(true);
                            }}
                          >
                            Restock
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="history">
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Change</TableHead>
                    <TableHead>New Stock</TableHead>
                    <TableHead>Reason</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="text-xs">{formatDateTime(t.createdAt)}</TableCell>
                      <TableCell className="font-medium">{t.productName}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="uppercase text-[10px]">
                          {t.type.replace("_", " ")}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className={t.quantityChange >= 0 ? "text-emerald-600 font-semibold" : "text-red-600 font-semibold"}>
                          {t.quantityChange >= 0 ? `+${t.quantityChange}` : t.quantityChange}
                        </span>
                      </TableCell>
                      <TableCell>{t.newStock}</TableCell>
                      <TableCell className="text-xs text-slate-500">{t.reason}</TableCell>
                    </TableRow>
                  ))}
                  {transactions.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-8 text-slate-500">
                        <History className="h-6 w-6 mx-auto mb-1 text-slate-300" />
                        No stock movements recorded yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>
        </Tabs>

        <Dialog open={adjustOpen} onOpenChange={setAdjustOpen}>
          <DialogContent onClose={() => setAdjustOpen(false)}>
            <DialogHeader>
              <DialogTitle>Adjust Stock — {selectedProduct?.name}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Adjustment Type</Label>
                <Select
                  value={adjType}
                  onChange={(e) => setAdjType(e.target.value as "stock_in" | "stock_out" | "adjustment")}
                >
                  <option value="stock_in">Stock In (+)</option>
                  <option value="stock_out">Stock Out (-)</option>
                  <option value="adjustment">Manual Correction (+)</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Quantity</Label>
                <Input type="number" min={1} value={adjQty} onChange={(e) => setAdjQty(Number(e.target.value))} />
              </div>
              <div className="space-y-1.5">
                <Label>Reason / Note</Label>
                <Input
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="e.g. Damaged goods, Opening stock, Audit"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAdjustOpen(false)}>Cancel</Button>
              <Button onClick={handleAdjust}>Save Adjustment</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ShopLayout>
  );
}
