"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, Search, Users } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { getCustomers, saveCustomer } from "@/services/firestore-service";
import { Customer } from "@/types";
import { ShopLayout } from "@/components/layout/ShopLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatCurrency } from "@/lib/utils";

export default function CustomersPage() {
  const { shop } = useAuth();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", email: "", address: "", gstNumber: "", outstandingBalance: 0 });

  const currency = shop?.billingConfig?.currencySymbol || "₹";

  const load = async () => {
    if (!shop?.id) return;
    setCustomers(await getCustomers(shop.id));
  };

  useEffect(() => {
    load();
  }, [shop?.id]);

  const handleSave = async () => {
    if (!shop?.id || !form.name.trim() || !form.phone.trim()) {
      toast.error("Name and phone are required");
      return;
    }
    await saveCustomer(shop.id, form, editing?.id);
    toast.success(editing ? "Customer updated" : "Customer added");
    setOpen(false);
    load();
  };

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.phone.includes(search)
  );

  return (
    <ShopLayout>
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Customers</h1>
            <p className="text-sm text-slate-500">Manage customer profiles, GST details, and purchase history</p>
          </div>
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setForm({ name: "", phone: "", email: "", address: "", gstNumber: "", outstandingBalance: 0 });
              setOpen(true);
            }}
            className="gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" /> Add Customer
          </Button>
        </div>

        <Card>
          <CardContent className="p-4">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or phone..." className="pl-9" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Phone / Email</TableHead>
                <TableHead>GSTIN</TableHead>
                <TableHead>Orders</TableHead>
                <TableHead>Total Spent</TableHead>
                <TableHead>Balance Due</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell className="text-xs">
                    <p>{c.phone}</p>
                    <p className="text-slate-500">{c.email || "—"}</p>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{c.gstNumber || "—"}</TableCell>
                  <TableCell>{c.totalPurchases || 0}</TableCell>
                  <TableCell className="font-semibold">{formatCurrency(c.totalSpent || 0, currency)}</TableCell>
                  <TableCell>{formatCurrency(c.outstandingBalance || 0, currency)}</TableCell>
                  <TableCell>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditing(c);
                        setForm({
                          name: c.name,
                          phone: c.phone,
                          email: c.email || "",
                          address: c.address || "",
                          gstNumber: c.gstNumber || "",
                          outstandingBalance: c.outstandingBalance || 0,
                        });
                        setOpen(true);
                      }}
                    >
                      Edit
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8 text-slate-500">
                    <Users className="h-6 w-6 mx-auto mb-1 text-slate-300" />
                    No customers found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent onClose={() => setOpen(false)}>
            <DialogHeader>
              <DialogTitle>{editing ? "Edit Customer" : "Add Customer"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Name *</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Phone *</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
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
                  <Label>Outstanding Balance</Label>
                  <Input
                    type="number"
                    value={form.outstandingBalance}
                    onChange={(e) => setForm({ ...form, outstandingBalance: Number(e.target.value) })}
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={handleSave}>Save Customer</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ShopLayout>
  );
}
