"use client";

import { useEffect, useMemo, useState } from "react";
import { collection, doc, getDocs, setDoc, updateDoc, addDoc } from "firebase/firestore";
import { toast } from "sonner";
import {
  Activity,
  Building2,
  CheckCircle2,
  CreditCard,
  Eye,
  FolderKanban,
  Globe,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Sliders,
  UserCheck,
  UserX,
  Users,
  XCircle,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { db } from "@/lib/firebase/config";
import { useAuth } from "@/hooks/useAuth";
import {
  DEFAULT_BUSINESS_CATEGORIES,
  DEFAULT_SUBSCRIPTION_PLANS,
} from "@/constants/business-categories";
import {
  getActivityLogs,
  getAllShops,
  getAllUsers,
  getBusinessCategories,
  getSubscriptionPlans,
  saveSubscriptionPlan,
} from "@/services/firestore-service";
import {
  ActivityLog,
  BusinessCategory,
  PrinterConfig,
  Shop,
  ShopEnabledModules,
  SubscriptionPlan,
  SubscriptionPlanId,
  UserProfile,
  UserRole,
} from "@/types";
import { DEFAULT_PRINT_TEMPLATES } from "@/constants/default-templates";
import { Switch } from "@/components/ui/switch";
import { AdminLayout, AdminSection } from "@/components/layout/AdminLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils";

export default function SuperAdminPage() {
  const { user, profile } = useAuth();
  const [activeSection, setActiveSection] = useState<AdminSection>("overview");
  const [shops, setShops] = useState<Shop[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [categories, setCategories] = useState<BusinessCategory[]>(DEFAULT_BUSINESS_CATEGORIES);
  const [plans, setPlans] = useState<SubscriptionPlan[]>(DEFAULT_SUBSCRIPTION_PLANS);
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);
  const [planFeaturesText, setPlanFeaturesText] = useState("");
  const [savingPlan, setSavingPlan] = useState(false);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [totalInvoices, setTotalInvoices] = useState(0);
  const [invoiceCountByShop, setInvoiceCountByShop] = useState<Record<string, number>>({});
  const [loadingData, setLoadingData] = useState(true);

  // Filters for Shops & Clients screen
  const [shopSearch, setShopSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [userSearch, setUserSearch] = useState("");
  const [selectedUserShopId, setSelectedUserShopId] = useState<string>("all");

  // Dialogs
  const [previewShop, setPreviewShop] = useState<Shop | null>(null);
  const [configShop, setConfigShop] = useState<Shop | null>(null);
  const [configModules, setConfigModules] = useState<ShopEnabledModules>({
    pos: true,
    products: true,
    inventory: true,
    customers: true,
    suppliers: true,
    sales: true,
    expenses: true,
    reports: true,
    printTemplates: true,
    printerConfig: true,
    barcodeScanner: true,
    settings: true,
  });
  const [configPrinter, setConfigPrinter] = useState<PrinterConfig | null>(null);
  const [configTemplateId, setConfigTemplateId] = useState<string>("tpl-thermal-80");
  const [savingConfig, setSavingConfig] = useState(false);
  const [newCategoryOpen, setNewCategoryOpen] = useState(false);
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catPrefix, setCatPrefix] = useState("INV-");
  const [catTax, setCatTax] = useState(18);

  const [globalSettings, setGlobalSettings] = useState({
    defaultCurrency: "INR",
    country: "India",
    defaultTaxRate: 18,
    defaultInvoicePrefix: "INV-",
    appName: "WEZTRO BILLING",
  });

  const loadAdminData = async () => {
    setLoadingData(true);
    try {
      const [sList, uList, cList, pList, lList, salesSnap] = await Promise.all([
        getAllShops(),
        getAllUsers(),
        getBusinessCategories(),
        getSubscriptionPlans(),
        getActivityLogs(50),
        getDocs(collection(db, "sales")),
      ]);
      setShops(sList);
      setUsers(uList);
      if (cList.length > 0) setCategories(cList);
      if (pList.length > 0) setPlans(pList);
      setLogs(lList);
      setTotalInvoices(salesSnap.size);

      const counts: Record<string, number> = {};
      salesSnap.docs.forEach((d) => {
        const sid = d.data().shopId;
        if (sid) counts[sid] = (counts[sid] || 0) + 1;
      });
      setInvoiceCountByShop(counts);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const logAdminAction = async (action: string, targetType: string, targetId: string, details: string) => {
    if (!user) return;
    await addDoc(collection(db, "activityLogs"), {
      actorUid: user.uid,
      actorEmail: user.email || "",
      actorRole: "super_admin",
      action,
      targetType,
      targetId,
      details,
      createdAt: new Date().toISOString(),
    });
  };

  const handleToggleShopStatus = async (shop: Shop) => {
    const nextStatus = shop.status === "active" ? "inactive" : "active";
    try {
      await updateDoc(doc(db, "shops", shop.id), {
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      });
      await logAdminAction(`shop.${nextStatus}`, "shop", shop.id, `${shop.name} set to ${nextStatus}`);
      toast.success(`${shop.name} is now ${nextStatus}`);
      loadAdminData();
    } catch {
      toast.error("Failed to update shop status");
    }
  };

  const handleToggleUserActive = async (targetUser: UserProfile) => {
    if (targetUser.uid === profile?.uid) {
      toast.error("Cannot deactivate your own Super Admin account");
      return;
    }
    const nextActive = !targetUser.isActive;
    try {
      await updateDoc(doc(db, "users", targetUser.uid), {
        isActive: nextActive,
        updatedAt: new Date().toISOString(),
      });
      await logAdminAction(
        nextActive ? "client.activated" : "client.deactivated",
        "user",
        targetUser.uid,
        `${targetUser.email} ${nextActive ? "activated" : "deactivated"}`
      );
      toast.success(`${targetUser.displayName} ${nextActive ? "activated" : "deactivated"}`);
      loadAdminData();
    } catch {
      toast.error("Failed to update client status");
    }
  };

  const handleAssignPlan = async (shop: Shop, planId: SubscriptionPlanId) => {
    try {
      const expiresAt = new Date(Date.now() + 30 * 86400000).toISOString();
      await updateDoc(doc(db, "shops", shop.id), {
        subscriptionPlan: planId,
        subscriptionStatus: "active",
        subscriptionExpiresAt: expiresAt,
        updatedAt: new Date().toISOString(),
      });
      await logAdminAction("shop.plan.updated", "shop", shop.id, `Assigned ${planId} to ${shop.name}`);
      toast.success(`Assigned ${planId} plan to ${shop.name}`);
      loadAdminData();
    } catch {
      toast.error("Failed to assign plan");
    }
  };

  const openShopConfig = (shop: Shop) => {
    setConfigShop(shop);
    setConfigModules({
      pos: shop.enabledModules?.pos ?? true,
      products: shop.enabledModules?.products ?? true,
      inventory: shop.enabledModules?.inventory ?? true,
      customers: shop.enabledModules?.customers ?? true,
      suppliers: shop.enabledModules?.suppliers ?? true,
      sales: shop.enabledModules?.sales ?? true,
      expenses: shop.enabledModules?.expenses ?? true,
      reports: shop.enabledModules?.reports ?? true,
      printTemplates: shop.enabledModules?.printTemplates ?? true,
      printerConfig: shop.enabledModules?.printerConfig ?? true,
      barcodeScanner: shop.enabledModules?.barcodeScanner ?? true,
      settings: shop.enabledModules?.settings ?? true,
    });
    setConfigPrinter(
      shop.printerConfig || {
        printerType: "thermal",
        paperSize: "80mm",
        copies: 1,
        autoPrintAfterPayment: false,
        connectionMode: "browser",
      }
    );
    setConfigTemplateId(shop.defaultTemplateId || "tpl-thermal-80");
  };

  const handleSaveShopConfig = async () => {
    if (!configShop || !configPrinter) return;
    setSavingConfig(true);
    try {
      await updateDoc(doc(db, "shops", configShop.id), {
        enabledModules: configModules,
        printerConfig: configPrinter,
        defaultTemplateId: configTemplateId,
        updatedAt: new Date().toISOString(),
      });
      await logAdminAction(
        "shop.config.updated",
        "shop",
        configShop.id,
        `Updated modules, printer & template config for ${configShop.name}`
      );
      toast.success(`Updated configuration for ${configShop.name}`);
      setConfigShop(null);
      loadAdminData();
    } catch {
      toast.error("Failed to save client configuration");
    } finally {
      setSavingConfig(false);
    }
  };

  const handleCreateCategory = async () => {
    if (!catName.trim()) return;
    const id = catName.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    const newCat: BusinessCategory = {
      id,
      name: catName.trim(),
      slug: id,
      description: catDesc.trim() || "Custom retail category",
      icon: "Store",
      isSystem: false,
      defaultBillingConfig: {
        gstEnabled: true,
        taxInclusive: true,
        defaultTaxRate: catTax,
        invoicePrefix: catPrefix,
      },
      defaultProductFields: DEFAULT_BUSINESS_CATEGORIES[0].defaultProductFields,
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, "businessCategories", id), newCat);
    await logAdminAction("category.created", "businessCategory", id, `Created category ${catName}`);
    toast.success("Business category created");
    setNewCategoryOpen(false);
    setCatName("");
    setCatDesc("");
    loadAdminData();
  };

  const handleUpdateUserRole = async (targetUser: UserProfile, role: UserRole) => {
    try {
      await updateDoc(doc(db, "users", targetUser.uid), {
        role,
        updatedAt: new Date().toISOString(),
      });
      await logAdminAction("user.role.updated", "user", targetUser.uid, `Set ${targetUser.email} role to ${role}`);
      toast.success(`Updated ${targetUser.displayName} role to ${role}`);
      loadAdminData();
    } catch {
      toast.error("Failed to update user role");
    }
  };

  const filteredShops = useMemo(() => {
    const q = shopSearch.toLowerCase();
    return shops.filter((s) => {
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.ownerName?.toLowerCase().includes(q) ||
        s.email?.toLowerCase().includes(q) ||
        s.phone?.includes(q);
      const matchStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && s.status === "active") ||
        (statusFilter === "inactive" && s.status !== "active");
      return matchSearch && matchStatus;
    });
  }, [shops, shopSearch, statusFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.toLowerCase();
    return users.filter(
      (u) =>
        !q ||
        u.displayName?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.phone?.includes(q)
    );
  }, [users, userSearch]);

  const activeShops = shops.filter((s) => s.status === "active").length;
  const inactiveShops = shops.length - activeShops;
  const estimatedMrr = shops.reduce((sum, s) => {
    const plan = plans.find((p) => p.id === s.subscriptionPlan);
    return sum + (plan?.priceMonthly || 0);
  }, 0);

  const categoryChartData = categories.map((c) => ({
    name: c.name.split(" ")[0],
    shops: shops.filter((s) => s.categoryId === c.id).length,
  }));

  return (
    <AdminLayout activeSection={activeSection} onSelectSection={setActiveSection}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Super Admin Control Center
            </h1>
            <p className="text-sm text-slate-500">
              Manage all shops &amp; clients on one side, platform configuration on the sidebar
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={loadAdminData} className="gap-1.5">
            <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? "animate-spin" : ""}`} />
            Refresh Data
          </Button>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Total Shops</p>
              <p className="text-2xl font-bold mt-1">{shops.length}</p>
              <p className="text-[11px] text-emerald-600 mt-1">{activeShops} active • {inactiveShops} inactive</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Total Clients / Users</p>
              <p className="text-2xl font-bold mt-1">{users.length}</p>
              <p className="text-[11px] text-slate-500 mt-1">
                {users.filter((u) => u.isActive).length} active accounts
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Total Invoices</p>
              <p className="text-2xl font-bold mt-1">{totalInvoices}</p>
              <p className="text-[11px] text-slate-500 mt-1">Platform-wide sales</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Subscription MRR</p>
              <p className="text-2xl font-bold mt-1">{formatCurrency(estimatedMrr)}</p>
              <p className="text-[11px] text-blue-600 mt-1">Recurring monthly</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Categories</p>
              <p className="text-2xl font-bold mt-1">{categories.length}</p>
              <p className="text-[11px] text-slate-500 mt-1">Configurable verticals</p>
            </CardContent>
          </Card>
        </div>

        {activeSection === "overview" && (
          <div className="grid lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Shops by Business Category</CardTitle>
                <CardDescription>Distribution across retail verticals</CardDescription>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={categoryChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="name" fontSize={11} />
                    <YAxis allowDecimals={false} fontSize={11} />
                    <Tooltip />
                    <Bar dataKey="shops" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Recent Shops &amp; Clients</CardTitle>
                  <CardDescription>Quick activation &amp; status overview</CardDescription>
                </div>
                <Button size="sm" variant="outline" onClick={() => setActiveSection("shops")}>
                  Manage All
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {shops.slice(0, 5).map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between p-2.5 rounded-lg border border-slate-100 dark:border-slate-800"
                  >
                    <div>
                      <p className="text-sm font-semibold">{s.name}</p>
                      <p className="text-xs text-slate-500">
                        {s.categoryName} • {s.ownerName}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={s.status === "active" ? "success" : "destructive"}>
                        {s.status}
                      </Badge>
                      <Button size="sm" variant="outline" onClick={() => handleToggleShopStatus(s)}>
                        {s.status === "active" ? "Deactivate" : "Activate"}
                      </Button>
                    </div>
                  </div>
                ))}
                {shops.length === 0 && (
                  <p className="text-sm text-slate-500 py-6 text-center">No shops registered yet.</p>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {activeSection === "shops" && (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-blue-600" /> All Shops &amp; Clients Management
                  </CardTitle>
                  <CardDescription>
                    Activate or deactivate any shop and its client owner account, or change subscription plans
                  </CardDescription>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-64">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <Input
                      value={shopSearch}
                      onChange={(e) => setShopSearch(e.target.value)}
                      placeholder="Search shop, owner, phone..."
                      className="pl-9"
                    />
                  </div>
                  <Select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as "all" | "active" | "inactive")}
                    className="w-36"
                  >
                    <option value="all">All Status</option>
                    <option value="active">Active Only</option>
                    <option value="inactive">Inactive Only</option>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Shop &amp; Category</TableHead>
                    <TableHead>Client / Owner</TableHead>
                    <TableHead>Invoices</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Shop Status</TableHead>
                    <TableHead>Client Account</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredShops.map((shop) => {
                    const ownerUser = users.find((u) => u.uid === shop.ownerUid);
                    return (
                      <TableRow key={shop.id}>
                        <TableCell>
                          <p className="font-semibold text-slate-900 dark:text-white">{shop.name}</p>
                          <p className="text-xs text-slate-500">{shop.categoryName}</p>
                        </TableCell>
                        <TableCell className="text-xs">
                          <p className="font-medium">{shop.ownerName}</p>
                          <p className="text-slate-500">{shop.email || shop.phone}</p>
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {invoiceCountByShop[shop.id] || 0}
                        </TableCell>
                        <TableCell>
                          <Select
                            value={shop.subscriptionPlan}
                            onChange={(e) =>
                              handleAssignPlan(shop, e.target.value as SubscriptionPlanId)
                            }
                            className="h-8 w-36 text-xs"
                          >
                            {plans.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Badge variant={shop.status === "active" ? "success" : "destructive"}>
                            {shop.status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {ownerUser ? (
                            <Badge variant={ownerUser.isActive ? "success" : "destructive"}>
                              {ownerUser.isActive ? "Active" : "Deactivated"}
                            </Badge>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openShopConfig(shop)}
                              className="gap-1 text-xs"
                            >
                              <Sliders className="h-3.5 w-3.5 text-indigo-600" /> Configure
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setPreviewShop(shop)}
                              className="gap-1 text-xs"
                            >
                              <Eye className="h-3.5 w-3.5 text-blue-600" /> Preview
                            </Button>
                            <Button
                              size="sm"
                              variant={shop.status === "active" ? "outline" : "accent"}
                              onClick={() => handleToggleShopStatus(shop)}
                              className="gap-1 text-xs"
                            >
                              {shop.status === "active" ? (
                                <>
                                  <XCircle className="h-3.5 w-3.5 text-red-500" /> Deactivate Shop
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Activate Shop
                                </>
                              )}
                            </Button>
                            {ownerUser && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleToggleUserActive(ownerUser)}
                                className="gap-1 text-xs"
                                title={ownerUser.isActive ? "Deactivate Client Login" : "Activate Client Login"}
                              >
                                {ownerUser.isActive ? (
                                  <>
                                    <UserX className="h-3.5 w-3.5 text-red-500" /> Block Client
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="h-3.5 w-3.5 text-emerald-600" /> Unblock Client
                                  </>
                                )}
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {filteredShops.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-slate-500">
                        No shops match your filter.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {activeSection === "users" && (
          <Tabs defaultValue="shop_users" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <TabsList>
                <TabsTrigger value="shop_users">Shop Users</TabsTrigger>
                <TabsTrigger value="admins">Admins</TabsTrigger>
              </TabsList>

              <div className="flex flex-wrap items-center gap-2">
                <Select
                  value={selectedUserShopId}
                  onChange={(e) => setSelectedUserShopId(e.target.value)}
                  className="w-52"
                >
                  <option value="all">All Shops ({shops.length})</option>
                  {shops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
                <div className="relative w-64">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search user name or email..."
                    className="pl-9"
                  />
                </div>
              </div>
            </div>

            <TabsContent value="shop_users" className="space-y-4">
              {shops
                .filter((s) => selectedUserShopId === "all" || s.id === selectedUserShopId)
                .map((shop) => {
                  const shopUsers = filteredUsers.filter(
                    (u) => u.role !== "super_admin" && u.shopId === shop.id
                  );
                  if (userSearch && shopUsers.length === 0) return null;

                  return (
                    <Card key={shop.id}>
                      <CardHeader className="py-3.5 px-5 border-b border-slate-100 dark:border-slate-800 flex flex-row items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <Building2 className="h-4 w-4 text-blue-600" />
                          <div>
                            <CardTitle className="text-base">{shop.name}</CardTitle>
                            <CardDescription>
                              {shop.categoryName} • {shopUsers.length} user{shopUsers.length === 1 ? "" : "s"}
                            </CardDescription>
                          </div>
                        </div>
                        <Badge variant={shop.status === "active" ? "success" : "destructive"}>
                          {shop.status}
                        </Badge>
                      </CardHeader>
                      <CardContent className="p-0">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Name</TableHead>
                              <TableHead>Email</TableHead>
                              <TableHead>Role</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead>Joined</TableHead>
                              <TableHead>Action</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {shopUsers.map((u) => (
                              <TableRow key={u.uid}>
                                <TableCell className="font-medium">{u.displayName}</TableCell>
                                <TableCell className="text-xs">{u.email}</TableCell>
                                <TableCell>
                                  <Select
                                    value={u.role}
                                    onChange={(e) => handleUpdateUserRole(u, e.target.value as UserRole)}
                                    className="h-8 w-36 text-xs"
                                  >
                                    <option value="shop_owner">Shop Owner</option>
                                    <option value="manager">Manager</option>
                                    <option value="cashier">Cashier</option>
                                    <option value="staff">Staff</option>
                                  </Select>
                                </TableCell>
                                <TableCell>
                                  <Badge variant={u.isActive ? "success" : "destructive"}>
                                    {u.isActive ? "Active" : "Deactivated"}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-xs">{formatDate(u.createdAt)}</TableCell>
                                <TableCell>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleToggleUserActive(u)}
                                    className="gap-1 text-xs"
                                  >
                                    {u.isActive ? (
                                      <>
                                        <UserX className="h-3.5 w-3.5 text-red-500" /> Deactivate
                                      </>
                                    ) : (
                                      <>
                                        <UserCheck className="h-3.5 w-3.5 text-emerald-600" /> Activate
                                      </>
                                    )}
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                            {shopUsers.length === 0 && (
                              <TableRow>
                                <TableCell colSpan={6} className="text-center py-6 text-xs text-slate-500">
                                  No users assigned to this shop yet.
                                </TableCell>
                              </TableRow>
                            )}
                          </TableBody>
                        </Table>
                      </CardContent>
                    </Card>
                  );
                })}
            </TabsContent>

            <TabsContent value="admins">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-blue-600" /> Platform Administrators
                  </CardTitle>
                  <CardDescription>Super Admin accounts with full platform access</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Admin Name</TableHead>
                        <TableHead>Admin Email</TableHead>
                        <TableHead>Role</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Joined</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredUsers
                        .filter((u) => u.role === "super_admin")
                        .map((adminUser) => (
                          <TableRow key={adminUser.uid}>
                            <TableCell className="font-semibold">{adminUser.displayName}</TableCell>
                            <TableCell className="text-xs font-mono">{adminUser.email}</TableCell>
                            <TableCell>
                              <Badge variant="default">Super Admin</Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant={adminUser.isActive ? "success" : "destructive"}>
                                {adminUser.isActive ? "Active" : "Inactive"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs">{formatDate(adminUser.createdAt)}</TableCell>
                          </TableRow>
                        ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        )}

        {activeSection === "categories" && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FolderKanban className="h-4 w-4 text-blue-600" /> Business Categories
                </CardTitle>
                <CardDescription>Configure industry presets and default billing rules</CardDescription>
              </div>
              <Button size="sm" onClick={() => setNewCategoryOpen(true)} className="gap-1.5">
                <Plus className="h-3.5 w-3.5" /> Add Category
              </Button>
            </CardHeader>
            <CardContent className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {categories.map((cat) => (
                <div key={cat.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-sm">{cat.name}</p>
                    <Badge variant="secondary">{cat.defaultBillingConfig?.invoicePrefix || "INV-"}</Badge>
                  </div>
                  <p className="text-xs text-slate-500">{cat.description}</p>
                  <p className="text-[11px] text-blue-600 font-medium">
                    Default Tax: {cat.defaultBillingConfig?.defaultTaxRate ?? 0}% • {cat.defaultProductFields?.length || 0} fields
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {activeSection === "subscriptions" && (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {plans.map((plan) => (
              <Card key={plan.id} className={plan.isPopular ? "border-blue-600 ring-2 ring-blue-600/15" : ""}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>{plan.name}</CardTitle>
                    {plan.isPopular ? (
                      <Badge variant="default">Popular</Badge>
                    ) : (
                      <CreditCard className="h-4 w-4 text-blue-600" />
                    )}
                  </div>
                  <CardDescription>
                    {formatCurrency(plan.priceMonthly)}/mo • {formatCurrency(plan.priceYearly)}/yr
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <p>Max Shops: <strong>{plan.maxShops}</strong></p>
                  <p>Max Users: <strong>{plan.maxUsers}</strong></p>
                  <p>Max Products: <strong>{plan.maxProducts.toLocaleString("en-IN")}</strong></p>
                  <p>Monthly Bills: <strong>{plan.maxMonthlyInvoices.toLocaleString("en-IN")}</strong></p>
                  <ul className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 text-slate-500">
                    {plan.features.map((f) => (
                      <li key={f}>• {f}</li>
                    ))}
                  </ul>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full mt-3"
                    onClick={() => {
                      setEditingPlan({
                        ...plan,
                        enabledModules: plan.enabledModules || {
                          pos: true,
                          products: true,
                          inventory: true,
                          customers: true,
                          suppliers: true,
                          sales: true,
                          expenses: true,
                          reports: true,
                          printTemplates: true,
                          printerConfig: true,
                          barcodeScanner: true,
                          settings: true,
                        },
                      });
                      setPlanFeaturesText(plan.features.join("\n"));
                    }}
                  >
                    Edit Plan &amp; Modules
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {activeSection === "devices" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Printer className="h-4 w-4 text-blue-600" /> Supported Printers &amp; Barcode Hardware
              </CardTitle>
              <CardDescription>Platform-wide hardware compatibility matrix</CardDescription>
            </CardHeader>
            <CardContent className="grid sm:grid-cols-2 gap-4 text-sm">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <p className="font-semibold">Supported Printer Types &amp; Sizes</p>
                <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                  <li>• Thermal ESC/POS 58mm &amp; 80mm (Browser Print, WebUSB, WebSerial, QZ Tray)</li>
                  <li>• Standard Laser/Inkjet A4 &amp; A5 invoices</li>
                  <li>• Direct PDF generation via jsPDF</li>
                </ul>
              </div>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <p className="font-semibold">Barcode Scanner Integration</p>
                <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                  <li>• USB HID &amp; Wireless 2.4GHz / Bluetooth Keyboard-Wedge</li>
                  <li>• Configurable Enter / Tab suffix &amp; prefix stripping</li>
                  <li>• Automatic duplicate-scan cart quantity increment</li>
                </ul>
              </div>
            </CardContent>
          </Card>
        )}

        {activeSection === "settings" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-blue-600" /> Global Platform Settings
              </CardTitle>
            </CardHeader>
            <CardContent className="grid sm:grid-cols-2 gap-4 max-w-2xl">
              <div className="space-y-1.5">
                <Label>Platform Name</Label>
                <Input
                  value={globalSettings.appName}
                  onChange={(e) => setGlobalSettings({ ...globalSettings, appName: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Default Country</Label>
                <Input
                  value={globalSettings.country}
                  onChange={(e) => setGlobalSettings({ ...globalSettings, country: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Default Currency</Label>
                <Input
                  value={globalSettings.defaultCurrency}
                  onChange={(e) => setGlobalSettings({ ...globalSettings, defaultCurrency: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Default Tax Rate (%)</Label>
                <Input
                  type="number"
                  value={globalSettings.defaultTaxRate}
                  onChange={(e) => setGlobalSettings({ ...globalSettings, defaultTaxRate: Number(e.target.value) })}
                />
              </div>
              <div className="sm:col-span-2">
                <Button
                  onClick={async () => {
                    await setDoc(doc(db, "globalSettings", "default"), globalSettings);
                    toast.success("Global settings saved");
                  }}
                >
                  Save Global Settings
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {activeSection === "logs" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-blue-600" /> Admin Activity Logs
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Actor</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-xs whitespace-nowrap">{formatDateTime(log.createdAt)}</TableCell>
                      <TableCell className="text-xs">{log.actorEmail}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="font-mono text-[11px]">{log.action}</Badge>
                      </TableCell>
                      <TableCell className="text-xs">{log.details}</TableCell>
                    </TableRow>
                  ))}
                  {logs.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-slate-500 py-6">
                        No activity logs recorded yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Edit Subscription Plan Dialog */}
        <Dialog open={!!editingPlan} onOpenChange={() => setEditingPlan(null)}>
          <DialogContent className="max-w-2xl" onClose={() => setEditingPlan(null)}>
            <DialogHeader>
              <DialogTitle>Edit Plan — {editingPlan?.name}</DialogTitle>
            </DialogHeader>
            {editingPlan && (
              <div className="space-y-4 text-xs">
                <div className="grid sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label>Plan Name</Label>
                    <Input
                      value={editingPlan.name}
                      onChange={(e) => setEditingPlan({ ...editingPlan, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Monthly Price</Label>
                    <Input
                      type="number"
                      value={editingPlan.priceMonthly}
                      onChange={(e) =>
                        setEditingPlan({ ...editingPlan, priceMonthly: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Yearly Price</Label>
                    <Input
                      type="number"
                      value={editingPlan.priceYearly}
                      onChange={(e) =>
                        setEditingPlan({ ...editingPlan, priceYearly: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Max Shops</Label>
                    <Input
                      type="number"
                      value={editingPlan.maxShops}
                      onChange={(e) =>
                        setEditingPlan({ ...editingPlan, maxShops: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Max Staff Users</Label>
                    <Input
                      type="number"
                      value={editingPlan.maxUsers}
                      onChange={(e) =>
                        setEditingPlan({ ...editingPlan, maxUsers: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Max Products</Label>
                    <Input
                      type="number"
                      value={editingPlan.maxProducts}
                      onChange={(e) =>
                        setEditingPlan({ ...editingPlan, maxProducts: Number(e.target.value) })
                      }
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <span className="font-medium">Mark as Most Popular Plan (shown on Home Page)</span>
                  <Switch
                    checked={Boolean(editingPlan.isPopular)}
                    onCheckedChange={(v) => setEditingPlan({ ...editingPlan, isPopular: v })}
                  />
                </div>

                <div className="space-y-1">
                  <Label>Plan Features (one per line)</Label>
                  <textarea
                    rows={4}
                    value={planFeaturesText}
                    onChange={(e) => setPlanFeaturesText(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Included Modules for This Plan</Label>
                  <div className="grid sm:grid-cols-3 gap-2">
                    {(
                      [
                        { key: "pos", label: "POS Billing" },
                        { key: "products", label: "Products" },
                        { key: "inventory", label: "Stock & Inventory" },
                        { key: "sales", label: "Sales & Invoices" },
                        { key: "customers", label: "Customers" },
                        { key: "suppliers", label: "Suppliers" },
                        { key: "expenses", label: "Expenses" },
                        { key: "reports", label: "Reports" },
                        { key: "printTemplates", label: "Template Designer" },
                        { key: "printerConfig", label: "Printer Config" },
                        { key: "barcodeScanner", label: "Barcode Scanner" },
                        { key: "settings", label: "Settings" },
                      ] as { key: keyof ShopEnabledModules; label: string }[]
                    ).map((m) => (
                      <div
                        key={m.key}
                        className="flex items-center justify-between p-2 rounded-lg border border-slate-200 dark:border-slate-800"
                      >
                        <span>{m.label}</span>
                        <Switch
                          checked={editingPlan.enabledModules?.[m.key] ?? true}
                          onCheckedChange={(v) =>
                            setEditingPlan({
                              ...editingPlan,
                              enabledModules: {
                                ...(editingPlan.enabledModules || configModules),
                                [m.key]: v,
                              },
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditingPlan(null)}>
                Cancel
              </Button>
              <Button
                disabled={savingPlan}
                onClick={async () => {
                  if (!editingPlan) return;
                  setSavingPlan(true);
                  try {
                    const updated: SubscriptionPlan = {
                      ...editingPlan,
                      features: planFeaturesText
                        .split(/\r?\n/)
                        .map((s) => s.trim())
                        .filter(Boolean),
                    };
                    await saveSubscriptionPlan(updated);
                    await logAdminAction(
                      "plan.updated",
                      "plan",
                      updated.id,
                      `Updated plan ${updated.name} (₹${updated.priceMonthly}/mo)`
                    );
                    toast.success(`${updated.name} saved!`);
                    setEditingPlan(null);
                    loadAdminData();
                  } finally {
                    setSavingPlan(false);
                  }
                }}
              >
                {savingPlan ? "Saving..." : "Save Plan"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Client Modules, Stock, Printer & Template Configuration Dialog */}
        <Dialog open={!!configShop} onOpenChange={() => setConfigShop(null)}>
          <DialogContent className="max-w-2xl" onClose={() => setConfigShop(null)}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-indigo-600" />
                Configure {configShop?.name} — Sections, Printer &amp; Templates
              </DialogTitle>
            </DialogHeader>
            {configShop && configPrinter && (
              <div className="space-y-5 text-xs">
                <div>
                  <p className="font-semibold text-sm mb-2">Enable / Disable Client Sections</p>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {(
                      [
                        { key: "pos", label: "POS Billing Screen" },
                        { key: "products", label: "Products & Categories" },
                        { key: "inventory", label: "Stock & Inventory Management" },
                        { key: "sales", label: "Sales & Invoices" },
                        { key: "customers", label: "Customer Management" },
                        { key: "suppliers", label: "Supplier Management" },
                        { key: "expenses", label: "Expenses Tracking" },
                        { key: "reports", label: "Reports & Analytics" },
                        { key: "printTemplates", label: "Print Template Designer" },
                        { key: "printerConfig", label: "Printer Configuration" },
                        { key: "barcodeScanner", label: "Barcode Scanner Settings" },
                        { key: "settings", label: "Business & Billing Settings" },
                      ] as { key: keyof ShopEnabledModules; label: string }[]
                    ).map((mod) => (
                      <div
                        key={mod.key}
                        className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 dark:border-slate-800"
                      >
                        <span className="font-medium">{mod.label}</span>
                        <Switch
                          checked={configModules[mod.key]}
                          onCheckedChange={(v) =>
                            setConfigModules((prev) => ({ ...prev, [mod.key]: v }))
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <p className="font-semibold text-sm">Client Printer &amp; Template Settings</p>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <Label>Printer Type</Label>
                      <Select
                        value={configPrinter.printerType}
                        onChange={(e) =>
                          setConfigPrinter({
                            ...configPrinter,
                            printerType: e.target.value as PrinterConfig["printerType"],
                          })
                        }
                      >
                        <option value="thermal">Thermal (ESC/POS)</option>
                        <option value="normal">Normal A4</option>
                        <option value="pdf">PDF Only</option>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>Paper Size</Label>
                      <Select
                        value={configPrinter.paperSize}
                        onChange={(e) =>
                          setConfigPrinter({
                            ...configPrinter,
                            paperSize: e.target.value as PrinterConfig["paperSize"],
                          })
                        }
                      >
                        <option value="58mm">58mm</option>
                        <option value="80mm">80mm</option>
                        <option value="A4">A4</option>
                        <option value="custom">Custom</option>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label>Default Template</Label>
                      <Select
                        value={configTemplateId}
                        onChange={(e) => setConfigTemplateId(e.target.value)}
                      >
                        {DEFAULT_PRINT_TEMPLATES.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>
                  <div className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="font-medium">Auto-Print After Payment</span>
                    <Switch
                      checked={configPrinter.autoPrintAfterPayment}
                      onCheckedChange={(v) =>
                        setConfigPrinter({ ...configPrinter, autoPrintAfterPayment: v })
                      }
                    />
                  </div>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfigShop(null)}>
                Cancel
              </Button>
              <Button onClick={handleSaveShopConfig} disabled={savingConfig}>
                {savingConfig ? "Saving..." : "Save Client Configuration"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Read-Only Shop Preview Modal for Super Admin */}
        <Dialog open={!!previewShop} onOpenChange={() => setPreviewShop(null)}>
          <DialogContent className="max-w-xl" onClose={() => setPreviewShop(null)}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Eye className="h-4 w-4 text-blue-600" />
                {previewShop?.name} — Read-Only Preview
              </DialogTitle>
            </DialogHeader>
            {previewShop && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                  <div>
                    <p className="text-slate-400">Category</p>
                    <p className="font-semibold">{previewShop.categoryName}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Owner / Client</p>
                    <p className="font-semibold">{previewShop.ownerName}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Phone / Email</p>
                    <p className="font-medium">{previewShop.phone} • {previewShop.email}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">GSTIN</p>
                    <p className="font-mono">{previewShop.gstNumber || "Not configured"}</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                    <p className="text-slate-400">Plan</p>
                    <p className="font-bold uppercase mt-0.5">{previewShop.subscriptionPlan}</p>
                  </div>
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                    <p className="text-slate-400">Invoices</p>
                    <p className="font-bold mt-0.5">{invoiceCountByShop[previewShop.id] || 0}</p>
                  </div>
                  <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                    <p className="text-slate-400">Printer</p>
                    <p className="font-bold uppercase mt-0.5">
                      {previewShop.printerConfig?.paperSize || "80mm"}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="font-semibold text-slate-700 dark:text-slate-300">
                    Enabled Product Fields ({previewShop.productFields?.filter((f) => f.enabled).length || 0})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {previewShop.productFields
                      ?.filter((f) => f.enabled)
                      .map((f) => (
                        <Badge key={f.key} variant="secondary">
                          {f.label}
                        </Badge>
                      ))}
                  </div>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button onClick={() => setPreviewShop(null)}>Close Preview</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={newCategoryOpen} onOpenChange={setNewCategoryOpen}>
          <DialogContent onClose={() => setNewCategoryOpen(false)}>
            <DialogHeader>
              <DialogTitle>Create Business Category</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Category Name</Label>
                <Input value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="e.g. Bakery & Cafe" />
              </div>
              <div className="space-y-1.5">
                <Label>Description</Label>
                <Input value={catDesc} onChange={(e) => setCatDesc(e.target.value)} placeholder="Short description" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Default Prefix</Label>
                  <Input value={catPrefix} onChange={(e) => setCatPrefix(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Default Tax (%)</Label>
                  <Input type="number" value={catTax} onChange={(e) => setCatTax(Number(e.target.value))} />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setNewCategoryOpen(false)}>Cancel</Button>
              <Button onClick={handleCreateCategory}>Create Category</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}
