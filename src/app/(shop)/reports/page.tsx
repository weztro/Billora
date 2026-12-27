"use client";

import { useEffect, useMemo, useState } from "react";
import { Download, Printer } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { useAuth } from "@/hooks/useAuth";
import { getExpenses, getProducts, getSales } from "@/services/firestore-service";
import { Expense, Product, Sale } from "@/types";
import { ShopLayout } from "@/components/layout/ShopLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { exportToCsv, formatCurrency } from "@/lib/utils";

export default function ReportsPage() {
  const { shop } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  useEffect(() => {
    const now = new Date();
    const past = new Date(now);
    past.setDate(past.getDate() - 30);
    setFromDate(past.toISOString().slice(0, 10));
    setToDate(now.toISOString().slice(0, 10));
  }, []);

  const currency = shop?.billingConfig?.currencySymbol || "₹";

  useEffect(() => {
    if (!shop?.id) return;
    Promise.all([getSales(shop.id, 500), getProducts(shop.id), getExpenses(shop.id)]).then(
      ([s, p, e]) => {
        setSales(s.filter((x) => x.status === "completed"));
        setProducts(p);
        setExpenses(e);
      }
    );
  }, [shop?.id]);

  const filteredSales = useMemo(
    () =>
      sales.filter((s) => {
        const d = s.createdAt.slice(0, 10);
        return d >= fromDate && d <= toDate;
      }),
    [sales, fromDate, toDate]
  );

  const totalRevenue = filteredSales.reduce((s, x) => s + x.grandTotal, 0);
  const totalTax = filteredSales.reduce((s, x) => s + x.taxTotal, 0);
  const totalExpenses = expenses
    .filter((e) => e.date >= fromDate && e.date <= toDate)
    .reduce((s, x) => s + x.amount, 0);
  const netProfit = totalRevenue - totalTax - totalExpenses;

  const paymentSummary = useMemo(() => {
    const map: Record<string, number> = { cash: 0, upi: 0, card: 0, split: 0 };
    filteredSales.forEach((s) => {
      map[s.paymentMethod] = (map[s.paymentMethod] || 0) + s.grandTotal;
    });
    return Object.entries(map).map(([method, amount]) => ({ method: method.toUpperCase(), amount }));
  }, [filteredSales]);

  const productSales = useMemo(() => {
    const map: Record<string, { name: string; qty: number; revenue: number }> = {};
    filteredSales.forEach((s) => {
      s.items.forEach((it) => {
        if (!map[it.productId]) map[it.productId] = { name: it.name, qty: 0, revenue: 0 };
        map[it.productId].qty += it.quantity;
        map[it.productId].revenue += it.lineTotal;
      });
    });
    return Object.values(map).sort((a, b) => b.revenue - a.revenue);
  }, [filteredSales]);

  return (
    <ShopLayout>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Reports &amp; Analytics</h1>
            <p className="text-sm text-slate-500">
              Sales, tax (GST), profit &amp; loss, inventory, and payment method insights
            </p>
          </div>
          <div className="flex items-center gap-2 no-print">
            <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-36" />
            <span className="text-xs text-slate-400">to</span>
            <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-36" />
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                exportToCsv(
                  "sales-report.csv",
                  filteredSales.map((s) => ({
                    invoiceNumber: s.invoiceNumber,
                    date: s.createdAt,
                    customer: s.customerName,
                    subtotal: s.subtotal,
                    tax: s.taxTotal,
                    grandTotal: s.grandTotal,
                    paymentMethod: s.paymentMethod,
                  }))
                )
              }
              className="gap-1.5"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()} className="gap-1.5">
              <Printer className="h-3.5 w-3.5" /> Print
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Gross Sales</p>
              <p className="text-2xl font-bold mt-1">{formatCurrency(totalRevenue, currency)}</p>
              <p className="text-xs text-slate-400 mt-1">{filteredSales.length} invoices</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">GST / Tax Collected</p>
              <p className="text-2xl font-bold mt-1">{formatCurrency(totalTax, currency)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Expenses</p>
              <p className="text-2xl font-bold mt-1 text-red-600">{formatCurrency(totalExpenses, currency)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Net Operating Profit</p>
              <p className="text-2xl font-bold mt-1 text-emerald-600">{formatCurrency(netProfit, currency)}</p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="payments">
          <TabsList>
            <TabsTrigger value="payments">Payment Methods</TabsTrigger>
            <TabsTrigger value="products">Top Products</TabsTrigger>
            <TabsTrigger value="inventory">Inventory Valuation</TabsTrigger>
          </TabsList>

          <TabsContent value="payments">
            <Card>
              <CardHeader>
                <CardTitle>Sales by Payment Method</CardTitle>
                <CardDescription>Cash, UPI, Card, and Split breakdown</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={paymentSummary}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="method" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="amount" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="products">
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Units Sold</TableHead>
                    <TableHead>Total Revenue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {productSales.map((p) => (
                    <TableRow key={p.name}>
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell>{p.qty}</TableCell>
                      <TableCell className="font-semibold">{formatCurrency(p.revenue, currency)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          <TabsContent value="inventory">
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Stock</TableHead>
                    <TableHead>Cost Value</TableHead>
                    <TableHead>Retail Value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell>{p.stock} {p.unit}</TableCell>
                      <TableCell>{formatCurrency(p.stock * (p.purchasePrice || 0), currency)}</TableCell>
                      <TableCell className="font-semibold">{formatCurrency(p.stock * p.sellingPrice, currency)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </ShopLayout>
  );
}
