"use client";

import { useEffect, useState } from "react";
import { Download, Printer, Receipt, Search } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { getPrintTemplates, getSales } from "@/services/firestore-service";
import { downloadSalePdf, printSaleInvoice } from "@/services/printing-service";
import { DEFAULT_PRINT_TEMPLATES } from "@/constants/default-templates";
import { PrintTemplate, Sale } from "@/types";
import { ShopLayout } from "@/components/layout/ShopLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrency, formatDateTime } from "@/lib/utils";

export default function SalesPage() {
  const { shop } = useAuth();
  const [sales, setSales] = useState<Sale[]>([]);
  const [templates, setTemplates] = useState<PrintTemplate[]>(DEFAULT_PRINT_TEMPLATES);
  const [search, setSearch] = useState("");

  const currency = shop?.billingConfig?.currencySymbol || "₹";

  useEffect(() => {
    if (!shop?.id) return;
    Promise.all([getSales(shop.id, 200), getPrintTemplates(shop.id)]).then(([s, t]) => {
      setSales(s);
      setTemplates(t);
    });
  }, [shop?.id]);

  const activeTemplate = templates.find((t) => t.isDefault) || templates[0] || DEFAULT_PRINT_TEMPLATES[0];

  const filtered = sales.filter(
    (s) =>
      s.invoiceNumber.toLowerCase().includes(search.toLowerCase()) ||
      s.customerName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <ShopLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sales &amp; Invoices</h1>
          <p className="text-sm text-slate-500">View completed invoices, reprint receipts, or export PDFs</p>
        </div>

        <Card>
          <CardContent className="p-4">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search invoice # or customer..."
                className="pl-9"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice #</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-mono text-xs font-semibold">{s.invoiceNumber}</TableCell>
                  <TableCell className="text-xs">{formatDateTime(s.createdAt)}</TableCell>
                  <TableCell>{s.customerName}</TableCell>
                  <TableCell>{s.items.length}</TableCell>
                  <TableCell className="uppercase text-xs">{s.paymentMethod}</TableCell>
                  <TableCell className="font-semibold">{formatCurrency(s.grandTotal, currency)}</TableCell>
                  <TableCell>
                    <Badge variant={s.status === "completed" ? "success" : "warning"}>{s.status}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Print"
                        onClick={() => shop && printSaleInvoice(s, shop, activeTemplate, shop.printerConfig)}
                      >
                        <Printer className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        title="Download PDF"
                        onClick={() => shop && downloadSalePdf(s, shop, activeTemplate)}
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-slate-500">
                    <Receipt className="h-6 w-6 mx-auto mb-1 text-slate-300" />
                    No invoices found.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>
      </div>
    </ShopLayout>
  );
}
