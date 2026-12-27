"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { FolderTree, Plus, Trash2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { deleteCategory, getCategories, saveCategory } from "@/services/firestore-service";
import { Category } from "@/types";
import { ShopLayout } from "@/components/layout/ShopLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function CategoriesPage() {
  const { shop } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const load = async () => {
    if (!shop?.id) return;
    setCategories(await getCategories(shop.id));
  };

  useEffect(() => {
    load();
  }, [shop?.id]);

  const handleAdd = async () => {
    if (!shop?.id || !name.trim()) return;
    await saveCategory(shop.id, { name: name.trim(), description: description.trim() });
    toast.success("Category created");
    setName("");
    setDescription("");
    setOpen(false);
    load();
  };

  return (
    <ShopLayout>
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Product Categories</h1>
            <p className="text-sm text-slate-500">Organize items for faster POS filtering and reporting</p>
          </div>
          <Button size="sm" onClick={() => setOpen(true)} className="gap-1.5">
            <Plus className="h-3.5 w-3.5" /> Add Category
          </Button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((cat) => (
            <Card key={cat.id}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="flex items-center gap-2">
                  <FolderTree className="h-4 w-4 text-blue-600" />
                  <CardTitle>{cat.name}</CardTitle>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await deleteCategory(cat.id);
                    toast.success("Category deleted");
                    load();
                  }}
                  className="text-slate-400 hover:text-red-500 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-slate-500">{cat.description || "No description"}</p>
              </CardContent>
            </Card>
          ))}
          {categories.length === 0 && (
            <Card className="sm:col-span-2 lg:col-span-3">
              <CardContent className="py-10 text-center text-sm text-slate-500">
                No custom categories yet. Click &ldquo;Add Category&rdquo; to create one.
              </CardContent>
            </Card>
          )}
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent onClose={() => setOpen(false)}>
            <DialogHeader>
              <DialogTitle>New Product Category</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Category Name *</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Beverages" />
              </div>
              <div className="space-y-1.5">
                <Label>Description</Label>
                <Input value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={handleAdd}>Create</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </ShopLayout>
  );
}
