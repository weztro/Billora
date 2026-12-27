"use client";

import { useEffect, useMemo, useState } from "react";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { toast } from "sonner";
import {
  Archive,
  Download,
  Edit,
  Loader2,
  Package,
  Plus,
  ScanBarcode,
  Search,
  Upload,
} from "lucide-react";
import { storage } from "@/lib/firebase/config";
import { useAuth } from "@/hooks/useAuth";
import {
  archiveProduct,
  getCategories,
  getProducts,
  saveProduct,
} from "@/services/firestore-service";
import { Category, Product } from "@/types";
import { ShopLayout } from "@/components/layout/ShopLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { exportToCsv, formatCurrency, generateBarcodeValue } from "@/lib/utils";

const PAGE_SIZE = 12;

export default function ProductsPage() {
  const { shop } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"name" | "price" | "stock">("name");
  const [page, setPage] = useState(1);

  // Form Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  const [form, setForm] = useState<Partial<Product>>({
    name: "",
    sku: "",
    barcode: "",
    categoryName: "General",
    purchasePrice: 0,
    sellingPrice: 0,
    mrp: 0,
    taxRate: 0,
    stock: 0,
    minStock: 5,
    unit: "pcs",
    brand: "",
    size: "",
    color: "",
    weight: "",
    batchNumber: "",
    expiryDate: "",
    manufacturer: "",
    imageUrl: "",
    customFields: {},
  });

  const currency = shop?.billingConfig?.currencySymbol || "₹";
  const enabledFields = useMemo(
    () => (shop?.productFields || []).filter((f) => f.enabled),
    [shop?.productFields]
  );

  const isFieldEnabled = (key: string) =>
    enabledFields.length === 0 || enabledFields.some((f) => f.key === key);

  const loadData = async () => {
    if (!shop?.id) return;
    setLoading(true);
    try {
      const [p, c] = await Promise.all([getProducts(shop.id), getCategories(shop.id)]);
      setProducts(p);
      setCategories(c);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [shop?.id]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: "",
      sku: "",
      barcode: generateBarcodeValue(),
      categoryName: categories[0]?.name || "General",
      purchasePrice: 0,
      sellingPrice: 0,
      mrp: 0,
      taxRate: shop?.billingConfig?.defaultTaxRate || 0,
      stock: 0,
      minStock: 5,
      unit: "pcs",
      brand: "",
      size: "",
      color: "",
      weight: "",
      batchNumber: "",
      expiryDate: "",
      manufacturer: "",
      imageUrl: "",
      customFields: {},
    });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({ ...p, customFields: p.customFields || {} });
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !shop?.id) return;
    setUploadingImg(true);
    try {
      const sRef = ref(storage, `products/${shop.id}/${Date.now()}-${file.name}`);
      await uploadBytes(sRef, file);
      const url = await getDownloadURL(sRef);
      setForm((prev) => ({ ...prev, imageUrl: url }));
      toast.success("Product image uploaded");
    } catch {
      toast.error("Image upload failed");
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSave = async () => {
    if (!shop?.id) return;
    if (!form.name?.trim()) {
      toast.error("Product name is required");
      return;
    }
    setSaving(true);
    try {
      await saveProduct(
        shop.id,
        {
          ...form,
          name: form.name.trim(),
          purchasePrice: Number(form.purchasePrice || 0),
          sellingPrice: Number(form.sellingPrice || 0),
          mrp: Number(form.mrp || 0),
          taxRate: Number(form.taxRate || 0),
          stock: Number(form.stock || 0),
          minStock: Number(form.minStock || 5),
        },
        editing?.id
      );
      toast.success(editing ? "Product updated" : "Product added");
      setModalOpen(false);
      loadData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save product");
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async (p: Product) => {
    if (!confirm(`Archive "${p.name}"?`)) return;
    await archiveProduct(p.id);
    toast.success("Product archived");
    loadData();
  };

  const handleCsvImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !shop?.id) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) {
      toast.error("CSV file is empty");
      return;
    }
    const headers = lines[0].split(",").map((h) => h.replace(/"/g, "").trim().toLowerCase());
    let imported = 0;
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(",").map((c) => c.replace(/"/g, "").trim());
      const row: Record<string, string> = {};
      headers.forEach((h, idx) => (row[h] = cols[idx] || ""));
      if (!row.name) continue;
      await saveProduct(shop.id, {
        name: row.name,
        sku: row.sku || "",
        barcode: row.barcode || generateBarcodeValue(),
        categoryName: row.category || "General",
        purchasePrice: Number(row.purchaseprice || 0),
        sellingPrice: Number(row.sellingprice || row.price || 0),
        mrp: Number(row.mrp || row.sellingprice || 0),
        taxRate: Number(row.taxrate || 0),
        stock: Number(row.stock || 0),
        minStock: Number(row.minstock || 5),
        unit: row.unit || "pcs",
      });
      imported++;
    }
    toast.success(`Imported ${imported} products`);
    loadData();
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return products
      .filter((p) => {
        const matchSearch =
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.sku?.toLowerCase().includes(q) ||
          p.barcode?.toLowerCase().includes(q);
        const matchCat = categoryFilter === "all" || p.categoryName === categoryFilter;
        return matchSearch && matchCat;
      })
      .sort((a, b) => {
        if (sortBy === "price") return b.sellingPrice - a.sellingPrice;
        if (sortBy === "stock") return a.stock - b.stock;
        return a.name.localeCompare(b.name);
      });
  }, [products, search, categoryFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const uniqueCategoryNames = Array.from(new Set(products.map((p) => p.categoryName).filter(Boolean)));

  return (
    <ShopLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Products</h1>
            <p className="text-sm text-slate-500">
              Manage your catalog, pricing, barcodes, and configurable shop fields
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium cursor-pointer hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5" /> Import CSV
              <input type="file" accept=".csv" className="hidden" onChange={handleCsvImport} />
            </label>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() =>
                exportToCsv(
                  "products.csv",
                  products.map((p) => ({
                    name: p.name,
                    sku: p.sku,
                    barcode: p.barcode,
                    category: p.categoryName,
                    purchasePrice: p.purchasePrice,
                    sellingPrice: p.sellingPrice,
                    mrp: p.mrp,
                    taxRate: p.taxRate,
                    stock: p.stock,
                    unit: p.unit,
                  }))
                )
              }
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
            <Button size="sm" onClick={openCreate} className="gap-1.5">
              <Plus className="h-3.5 w-3.5" /> Add Product
            </Button>
          </div>
        </div>

        <Card>
          <CardContent className="p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by product name, SKU, or barcode..."
                className="pl-9"
              />
            </div>
            <Select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              className="w-44"
            >
              <option value="all">All Categories</option>
              {uniqueCategoryNames.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <Select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "name" | "price" | "stock")}
              className="w-40"
            >
              <option value="name">Sort: Name</option>
              <option value="price">Sort: High Price</option>
              <option value="stock">Sort: Low Stock</option>
            </Select>
          </CardContent>
        </Card>

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>SKU / Barcode</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Price / MRP</TableHead>
                <TableHead>Tax</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-slate-500">
                    Loading products...
                  </TableCell>
                </TableRow>
              ) : paged.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-10">
                    <Package className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm text-slate-500">No products found</p>
                  </TableCell>
                </TableRow>
              ) : (
                paged.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        {p.imageUrl ? (
                          <img
                            src={p.imageUrl}
                            alt={p.name}
                            className="h-9 w-9 rounded-lg object-cover border border-slate-200"
                          />
                        ) : (
                          <div className="h-9 w-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                            <Package className="h-4 w-4" />
                          </div>
                        )}
                        <div>
                          <p className="font-medium text-slate-900 dark:text-white">{p.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {[p.brand, p.size, p.color, p.weight].filter(Boolean).join(" • ") || p.unit}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <p className="text-xs font-mono">{p.sku || "—"}</p>
                      <p className="text-[11px] text-slate-500 font-mono">{p.barcode || "—"}</p>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{p.categoryName}</Badge>
                    </TableCell>
                    <TableCell>
                      <p className="font-semibold">{formatCurrency(p.sellingPrice, currency)}</p>
                      {p.mrp > 0 && (
                        <p className="text-[11px] text-slate-400">MRP {formatCurrency(p.mrp, currency)}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-xs">{p.taxRate}%</TableCell>
                    <TableCell>
                      <Badge variant={p.stock <= p.minStock ? "destructive" : "success"}>
                        {p.stock} {p.unit}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button size="icon" variant="ghost" onClick={() => openEdit(p)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button size="icon" variant="ghost" onClick={() => handleArchive(p)}>
                          <Archive className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          {totalPages > 1 && (
            <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>
                Page {page} of {totalPages} ({filtered.length} products)
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                  Previous
                </Button>
                <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>

        <Dialog open={modalOpen} onOpenChange={setModalOpen}>
          <DialogContent className="max-w-2xl" onClose={() => setModalOpen(false)}>
            <DialogHeader>
              <DialogTitle>{editing ? "Edit Product" : "Add New Product"}</DialogTitle>
            </DialogHeader>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Product Name *</Label>
                <Input
                  value={form.name || ""}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Enter product name"
                />
              </div>

              {isFieldEnabled("sku") && (
                <div className="space-y-1.5">
                  <Label>SKU</Label>
                  <Input value={form.sku || ""} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
                </div>
              )}

              {isFieldEnabled("barcode") && (
                <div className="space-y-1.5">
                  <Label>Barcode</Label>
                  <div className="flex gap-2">
                    <Input
                      value={form.barcode || ""}
                      onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      title="Generate Barcode"
                      onClick={() => setForm({ ...form, barcode: generateBarcodeValue() })}
                    >
                      <ScanBarcode className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Category</Label>
                <Input
                  value={form.categoryName || ""}
                  onChange={(e) => setForm({ ...form, categoryName: e.target.value })}
                  list="shop-categories"
                />
                <datalist id="shop-categories">
                  {categories.map((c) => (
                    <option key={c.id} value={c.name} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1.5">
                <Label>Unit</Label>
                <Select value={form.unit || "pcs"} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
                  <option value="pcs">pcs</option>
                  <option value="kg">kg</option>
                  <option value="g">g</option>
                  <option value="L">L</option>
                  <option value="ml">ml</option>
                  <option value="pack">pack</option>
                  <option value="box">box</option>
                  <option value="strip">strip</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Purchase Price</Label>
                <Input
                  type="number"
                  value={form.purchasePrice ?? 0}
                  onChange={(e) => setForm({ ...form, purchasePrice: Number(e.target.value) })}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Selling Price *</Label>
                <Input
                  type="number"
                  value={form.sellingPrice ?? 0}
                  onChange={(e) => setForm({ ...form, sellingPrice: Number(e.target.value) })}
                />
              </div>

              {isFieldEnabled("mrp") && (
                <div className="space-y-1.5">
                  <Label>MRP</Label>
                  <Input
                    type="number"
                    value={form.mrp ?? 0}
                    onChange={(e) => setForm({ ...form, mrp: Number(e.target.value) })}
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label>Tax Rate (%)</Label>
                <Input
                  type="number"
                  value={form.taxRate ?? 0}
                  onChange={(e) => setForm({ ...form, taxRate: Number(e.target.value) })}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Stock Quantity</Label>
                <Input
                  type="number"
                  value={form.stock ?? 0}
                  onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Min Stock Alert</Label>
                <Input
                  type="number"
                  value={form.minStock ?? 5}
                  onChange={(e) => setForm({ ...form, minStock: Number(e.target.value) })}
                />
              </div>

              {isFieldEnabled("brand") && (
                <div className="space-y-1.5">
                  <Label>Brand</Label>
                  <Input value={form.brand || ""} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
                </div>
              )}
              {isFieldEnabled("size") && (
                <div className="space-y-1.5">
                  <Label>Size</Label>
                  <Input value={form.size || ""} onChange={(e) => setForm({ ...form, size: e.target.value })} />
                </div>
              )}
              {isFieldEnabled("color") && (
                <div className="space-y-1.5">
                  <Label>Color</Label>
                  <Input value={form.color || ""} onChange={(e) => setForm({ ...form, color: e.target.value })} />
                </div>
              )}
              {isFieldEnabled("weight") && (
                <div className="space-y-1.5">
                  <Label>Weight</Label>
                  <Input value={form.weight || ""} onChange={(e) => setForm({ ...form, weight: e.target.value })} />
                </div>
              )}
              {isFieldEnabled("batchNumber") && (
                <div className="space-y-1.5">
                  <Label>Batch Number</Label>
                  <Input
                    value={form.batchNumber || ""}
                    onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
                  />
                </div>
              )}
              {isFieldEnabled("expiryDate") && (
                <div className="space-y-1.5">
                  <Label>Expiry Date</Label>
                  <Input
                    type="date"
                    value={form.expiryDate || ""}
                    onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                  />
                </div>
              )}
              {isFieldEnabled("manufacturer") && (
                <div className="space-y-1.5">
                  <Label>Manufacturer</Label>
                  <Input
                    value={form.manufacturer || ""}
                    onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                  />
                </div>
              )}

              {enabledFields
                .filter((f) => f.isCustom)
                .map((cf) => (
                  <div key={cf.key} className="space-y-1.5">
                    <Label>{cf.label}</Label>
                    <Input
                      value={String(form.customFields?.[cf.key] ?? "")}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          customFields: { ...form.customFields, [cf.key]: e.target.value },
                        })
                      }
                    />
                  </div>
                ))}

              <div className="space-y-1.5 sm:col-span-2">
                <Label>Product Image</Label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50">
                    {uploadingImg ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                    Upload Image
                    <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                  </label>
                  {form.imageUrl && (
                    <img src={form.imageUrl} alt="Preview" className="h-10 w-10 rounded-lg object-cover border" />
                  )}
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button onClick={handleSave} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editing ? "Update Product" : "Save Product"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ShopLayout>
  );
}
