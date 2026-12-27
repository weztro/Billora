"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Save } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { updateShopSettings } from "@/services/firestore-service";
import { ShopLayout } from "@/components/layout/ShopLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function BusinessSettingsPage() {
  const { shop, refreshShop } = useAuth();
  const [form, setForm] = useState({
    name: "",
    ownerName: "",
    email: "",
    phone: "",
    address: "",
    gstNumber: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (shop) {
      setForm({
        name: shop.name || "",
        ownerName: shop.ownerName || "",
        email: shop.email || "",
        phone: shop.phone || "",
        address: shop.address || "",
        gstNumber: shop.gstNumber || "",
      });
    }
  }, [shop]);

  const handleSave = async () => {
    if (!shop?.id) return;
    setSaving(true);
    try {
      await updateShopSettings(shop.id, form);
      await refreshShop();
      toast.success("Business profile updated");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ShopLayout>
      <div className="max-w-2xl space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Business Settings</h1>
            <p className="text-sm text-slate-500">Update your shop details shown on invoices</p>
          </div>
          <Button onClick={handleSave} disabled={saving} className="gap-1.5">
            <Save className="h-4 w-4" /> Save Changes
          </Button>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Shop Information</CardTitle>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Shop Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Owner Name</Label>
              <Input value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Address</Label>
              <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>GST Number</Label>
              <Input value={form.gstNumber} onChange={(e) => setForm({ ...form, gstNumber: e.target.value })} />
            </div>
          </CardContent>
        </Card>
      </div>
    </ShopLayout>
  );
}
