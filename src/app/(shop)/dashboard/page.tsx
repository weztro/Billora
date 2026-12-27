"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CreditCard,
  DollarSign,
  Package,
  Plus,
  Receipt,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";
import {
  AreaChart,
  Area,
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
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency, formatDateTime } from "@/lib/utils";

export default function DashboardPage() {
  const { shop } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [todayStr, setTodayStr] = useState("");
  const [chartDays, setChartDays] = useState<{ key: string; label: string }[]>([]);

  const currency = shop?.billingConfig?.currencySymbol || "₹";

  useEffect(() => {
    const now = new Date();
    setTodayStr(now.toISOString().slice(0, 10));
    setChartDays(
      Array.from({ length: 7 }).map((_, idx) => {
        const d = new Date(now);
        d.setDate(d.getDate() - (6 - idx));
        return {
          key: d.toISOString().slice(0, 10),
          label: d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
        };
      })
    );
  }, []);

  useEffect(() => {
    if (!shop?.id) return;
    setLoading(true);
    Promise.all([getSales(shop.id, 100), getProducts(shop.id), getExpenses(shop.id)])
      .then(([s, p, e]) => {
        setSales(s);
        setProducts(p);
        setExpenses(e);
      })
      .finally(() => setLoading(false));
  }, [shop?.id]);

  const completedSales = sales.filter((s) => s.status === "completed");
  const todaySales = todayStr ? completedSales.filter((s) => s.createdAt.startsWith(todayStr)) : [];
  const todayRevenue = todaySales.reduce((acc, s) => acc + s.grandTotal, 0);
  const totalRevenue = completedSales.reduce((acc, s) => acc + s.grandTotal, 0);
  const totalExpenses = expenses.reduce((acc, e) => acc + e.amount, 0);
  const lowStockProducts = products.filter((p) => p.stock <= p.minStock);

  // Build 7-day revenue chart
  const chartData = chartDays.map(({ key, label }) => {
    const daySum = completedSales
      .filter((s) => s.createdAt.startsWith(key))
      .reduce((acc, s) => acc + s.grandTotal, 0);
    return {
      date: label,
      revenue: Math.round(daySum),
    };
  });

  return (
    <ShopLayout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {shop?.name || "Shop"} Dashboard
            </h1>
            <p className="text-sm text-slate-500">
              {shop?.categoryName} • Real-time overview of sales, stock, and operations
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <Link href="/products">
              <Button variant="outline" size="sm" className="gap-1.5">
                <Plus className="h-3.5 w-3.5" /> Add Product
              </Button>
            </Link>
            <Link href="/pos">
              <Button variant="accent" size="sm" className="gap-1.5">
                <ShoppingCart className="h-3.5 w-3.5" /> New Bill (POS)
              </Button>
            </Link>
          </div>
        </div>

        {/* KPI Cards */}
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <Skeleton key={n} className="h-28 rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">Today&apos;s Sales</span>
                  <DollarSign className="h-4 w-4 text-blue-600" />
                </div>
                <p className="text-2xl font-bold mt-2">{formatCurrency(todayRevenue, currency)}</p>
                <p className="text-xs text-slate-500 mt-1">{todaySales.length} invoices today</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">Total Revenue</span>
                  <TrendingUp className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-bold mt-2">{formatCurrency(totalRevenue, currency)}</p>
                <p className="text-xs text-slate-500 mt-1">
                  Expenses: {formatCurrency(totalExpenses, currency)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">Active Products</span>
                  <Package className="h-4 w-4 text-indigo-600" />
                </div>
                <p className="text-2xl font-bold mt-2">{products.length}</p>
                <p className="text-xs text-slate-500 mt-1">In catalog</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">Low Stock Alerts</span>
                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                </div>
                <p className="text-2xl font-bold mt-2">{lowStockProducts.length}</p>
                <Link href="/inventory" className="text-xs text-blue-600 hover:underline mt-1 inline-flex items-center gap-0.5">
                  Review inventory <ArrowUpRight className="h-3 w-3" />
                </Link>
              </CardContent>
            </Card>
          </div>
        )}

        <div className="grid lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>7-Day Sales Trend</CardTitle>
              <CardDescription>Daily completed invoice totals</CardDescription>
            </CardHeader>
            <CardContent className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563eb" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" fontSize={11} />
                  <YAxis fontSize={11} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#2563eb"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#revGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Recent Invoices</CardTitle>
                <CardDescription>Latest billing activity</CardDescription>
              </div>
              <Link href="/sales" className="text-xs text-blue-600 hover:underline">
                View all
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {completedSales.slice(0, 6).map((sale) => (
                <div
                  key={sale.id}
                  className="flex items-center justify-between p-2.5 rounded-lg border border-slate-100 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold font-mono">{sale.invoiceNumber}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {sale.customerName} • {formatDateTime(sale.createdAt)}
                    </p>
                  </div>
                  <div className="text-right shrink-0 ml-2">
                    <p className="text-sm font-semibold">{formatCurrency(sale.grandTotal, currency)}</p>
                    <Badge variant="secondary" className="text-[10px] uppercase">
                      {sale.paymentMethod}
                    </Badge>
                  </div>
                </div>
              ))}
              {completedSales.length === 0 && (
                <div className="text-center py-8 space-y-2">
                  <Receipt className="h-8 w-8 text-slate-300 mx-auto" />
                  <p className="text-xs text-slate-500">No invoices yet. Start billing in POS!</p>
                  <Link href="/pos">
                    <Button size="sm" variant="outline" className="gap-1">
                      <CreditCard className="h-3.5 w-3.5" /> Open POS
                    </Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </ShopLayout>
  );
}
