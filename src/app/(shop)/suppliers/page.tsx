"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, Truck } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { getSuppliers, saveSupplier } from "@/services/firestore-service";
import { Supplier } from "@/types";
import { ShopLayout } from "@/components/layout/ShopLayout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatCurrency } from "@/lib/utils";

export default function SuppliersPage() {
  const { shop } = useAuth();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", email: "", address: "", gstNumber: "", outstandingPayable: 0 });

  const currency = shop?.billingConfig?.currencySymbol || "₹";

  const load = async () => {
    if (!shop?.id) return;
    setSuppliers(await getSuppliers(shop.id));
  };

  useEffect(() => {
    load();
  }, [shop?.id]);

  const handleSave = async () => {
    if (!shop?.id || !form.name.trim() || !form.phone.trim()) {
      toast.error("Name and phone are required");
      return;
    }
    await saveSupplier(shop.id, form, editing?.id);
    toast.success(editing ? "Supplier updated" : "Supplier added");
    setOpen(false);
    load();
  };

  return (
    <ShopLayout>
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Suppliers</h1>
            <p className="text-sm text-slate-500">Manage vendors, GST details, and purchase payables</p>
          </div>
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setForm({ name: "", phone: "", email: "", address: "", gstNumber: "", outstandingPayable: 0 });
              setOpen(true);
            }}
            className="gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" /> Add Supplier
          </Button>
        </div>

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Supplier Name</TableHead>
                <TableHead>Phone / Email</TableHead>
                <TableHead>GSTIN</TableHead>
                <TableHead>Payable</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {suppliers.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.name}</TableCell>
                  <TableCell className="text-xs">
                    <p>{s.phone}</p>
                    <p className="text-slate-500">{s.email || "—"}</p>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{s.gstNumber || "—"}</TableCell>
                  <TableCell>{formatCurrency(s.outstandingPayable || 0, currency)}</TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditing(s);
                        setForm({
                          name: s.name,
                          phone: s.phone,
                          email: s.email || "",
                          address: s.address || "",
                          gstNumber: s.gstNumber || "",
                          outstandingPayable: s.outstandingPayable || 0,
                        });
                        setOpen(true);
                      }}
                    >
                      Edit
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {suppliers.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-slate-500">
                    <Truck className="h-6 w-6 mx-auto mb-1 text-slate-300" />
                    No suppliers added yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent onClose={() => setOpen(false)}>
            <DialogHeader>
              <DialogTitle>{editing ? "Edit Supplier" : "Add Supplier"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Supplier Name *</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Phone *</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Address</Label>
                <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>GST Number</Label>
                  <Input value={form.gstNumber} onChange={(e) => setForm({ ...form, gstNumber: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Payable Balance</Label>
                  <Input
                    type="number"
                    value={form.outstandingPayable}
                    onChange={(e) => setForm({ ...form, outstandingPayable: Number(e.target.value) })}
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={handleSave}>Save Supplier</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ShopLayout>
  );
}
