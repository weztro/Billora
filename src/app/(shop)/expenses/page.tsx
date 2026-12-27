"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Plus, Wallet } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { getExpenses, saveExpense } from "@/services/firestore-service";
import { Expense } from "@/types";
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

export default function ExpensesPage() {
  const { shop, user } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: "",
    category: "Rent & Utilities",
    amount: 0,
    paymentMethod: "cash" as Expense["paymentMethod"],
    date: "",
    notes: "",
  });

  useEffect(() => {
    setForm((prev) => ({ ...prev, date: prev.date || new Date().toISOString().slice(0, 10) }));
  }, []);

  const currency = shop?.billingConfig?.currencySymbol || "₹";

  const load = async () => {
    if (!shop?.id) return;
    setExpenses(await getExpenses(shop.id));
  };

  useEffect(() => {
    load();
  }, [shop?.id]);

  const handleSave = async () => {
    if (!shop?.id || !user || !form.title.trim() || form.amount <= 0) {
      toast.error("Enter expense title and valid amount");
      return;
    }
    await saveExpense(shop.id, { ...form, createdByUid: user.uid });
    toast.success("Expense recorded");
    setOpen(false);
    setForm({
      title: "",
      category: "Rent & Utilities",
      amount: 0,
      paymentMethod: "cash",
      date: new Date().toISOString().slice(0, 10),
      notes: "",
    });
    load();
  };

  return (
    <ShopLayout>
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Expenses</h1>
            <p className="text-sm text-slate-500">Track shop rent, electricity, salaries, and miscellaneous costs</p>
          </div>
          <Button size="sm" onClick={() => setOpen(true)} className="gap-1.5">
            <Plus className="h-3.5 w-3.5" /> Add Expense
          </Button>
        </div>

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {expenses.map((ex) => (
                <TableRow key={ex.id}>
                  <TableCell className="text-xs">{formatDate(ex.date)}</TableCell>
                  <TableCell className="font-medium">{ex.title}</TableCell>
                  <TableCell><Badge variant="secondary">{ex.category}</Badge></TableCell>
                  <TableCell className="uppercase text-xs">{ex.paymentMethod.replace("_", " ")}</TableCell>
                  <TableCell className="font-semibold text-red-600">{formatCurrency(ex.amount, currency)}</TableCell>
                </TableRow>
              ))}
              {expenses.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-slate-500">
                    <Wallet className="h-6 w-6 mx-auto mb-1 text-slate-300" />
                    No expenses recorded yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent onClose={() => setOpen(false)}>
            <DialogHeader>
              <DialogTitle>Record Shop Expense</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Expense Title *</Label>
                <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Electricity Bill" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    <option value="Rent & Utilities">Rent &amp; Utilities</option>
                    <option value="Staff Salary">Staff Salary</option>
                    <option value="Packaging & Supplies">Packaging &amp; Supplies</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Other">Other</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Amount *</Label>
                  <Input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Payment Method</Label>
                  <Select
                    value={form.paymentMethod}
                    onChange={(e) => setForm({ ...form, paymentMethod: e.target.value as Expense["paymentMethod"] })}
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="card">Card</option>
                    <option value="bank_transfer">Bank Transfer</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Date</Label>
                  <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={handleSave}>Save Expense</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ShopLayout>
  );
}
