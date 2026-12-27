"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  CreditCard,
  Printer,
  ScanBarcode,
  ShieldCheck,
  Sparkles,
  Store,
  Zap,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { getSubscriptionPlans } from "@/services/firestore-service";
import { DEFAULT_SUBSCRIPTION_PLANS } from "@/constants/business-categories";
import { SubscriptionPlan } from "@/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn, formatCurrency } from "@/lib/utils";

export default function HomePage() {
  const { user, profile, isSuperAdmin } = useAuth();
  const router = useRouter();
  const [plans, setPlans] = useState<SubscriptionPlan[]>(DEFAULT_SUBSCRIPTION_PLANS);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [checkoutPlan, setCheckoutPlan] = useState<SubscriptionPlan | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"upi" | "card" | "netbanking">("upi");
  const [processingPayment, setProcessingPayment] = useState(false);

  useEffect(() => {
    getSubscriptionPlans().then((list) => {
      if (list.length > 0) setPlans(list.filter((p) => p.isActive !== false));
    });
  }, []);

  const handleSelectPlan = (plan: SubscriptionPlan) => {
    if (plan.priceMonthly <= 0) {
      router.push(`/register?plan=${plan.id}&cycle=${billingCycle}`);
      return;
    }
    setCheckoutPlan(plan);
  };

  const handleConfirmPayment = () => {
    if (!checkoutPlan) return;
    setProcessingPayment(true);
    setTimeout(() => {
      setProcessingPayment(false);
      const id = checkoutPlan.id;
      setCheckoutPlan(null);
      router.push(`/register?plan=${id}&cycle=${billingCycle}&paid=true`);
    }, 600);
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      <header className="border-b border-slate-200/80 bg-white/95 backdrop-blur sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-[#1E3A8A] flex items-center justify-center text-white font-bold text-lg shadow-sm">
              W
            </div>
            <div>
              <span className="font-bold tracking-tight text-slate-900 text-base">
                WEZTRO BILLING
              </span>
              <span className="hidden sm:inline-block ml-2 text-[11px] font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
                POS SaaS
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <a href="#plans">
              <Button variant="ghost">See Plans</Button>
            </a>
            {user && profile ? (
              <Link href={isSuperAdmin ? "/admin" : "/dashboard"}>
                <Button>{isSuperAdmin ? "Open Admin Panel" : "Open Dashboard"}</Button>
              </Link>
            ) : (
              <Link href="/login">
                <Button>Sign In</Button>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-7xl mx-auto px-6 py-16 lg:py-24 grid lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-xs font-medium">
              <Zap className="h-3.5 w-3.5" />
              Built for Grocery, Textile, Medical, Electronics &amp; Retail
            </div>
            <h1 className="text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12]">
              One Configurable Billing &amp; POS Platform for Every Shop.
            </h1>
            <p className="text-base text-slate-600 max-w-xl leading-relaxed">
              Choose a plan that fits your store, complete setup in minutes, and unlock tailored
              billing, inventory, thermal printing, and barcode scanning.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a href="#plans">
                <Button size="xl" className="gap-2">
                  See Plans <ArrowRight className="h-4 w-4" />
                </Button>
              </a>
              <Link href="/login">
                <Button size="xl" variant="outline">
                  Sign In (Admin &amp; Active Clients)
                </Button>
              </Link>
            </div>
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-100">
              <div>
                <p className="text-lg font-bold text-slate-900">10-Step</p>
                <p className="text-xs text-slate-500">Guided Shop Wizard</p>
              </div>
              <div>
                <p className="text-lg font-bold text-slate-900">58/80mm &amp; A4</p>
                <p className="text-xs text-slate-500">Visual Print Designer</p>
              </div>
              <div>
                <p className="text-lg font-bold text-slate-900">Multi-Tenant</p>
                <p className="text-xs text-slate-500">Isolated Cloud Data</p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 shadow-sm space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              {[
                {
                  icon: Store,
                  title: "Multi-Category Ready",
                  desc: "Tailored presets for Grocery, Supermarket, Textile, Medical, Hardware & Electronics.",
                },
                {
                  icon: ScanBarcode,
                  title: "USB Barcode Scanner",
                  desc: "Plug-and-play keyboard-wedge scanning with instant cart quantity increment.",
                },
                {
                  icon: Printer,
                  title: "Template Designer",
                  desc: "Drag-and-drop invoice builder for 58mm, 80mm thermal & A4 PDF receipts.",
                },
                {
                  icon: BarChart3,
                  title: "Real-Time Analytics",
                  desc: "Daily sales, GST tax reports, profit & loss, and low-stock alerts.",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-xl bg-white border border-slate-200/80 p-4 space-y-2"
                >
                  <div className="h-9 w-9 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold text-sm text-slate-900">{item.title}</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
            <div className="rounded-xl bg-[#0F172A] text-white p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-5 w-5 text-blue-400 shrink-0" />
                <span className="text-xs text-slate-200">
                  Powered by Firebase Auth, Firestore Transactions &amp; Role-Based Access Control
                </span>
              </div>
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            </div>
          </div>
        </section>

        {/* Plans Section */}
        <section id="plans" className="bg-slate-50 border-t border-slate-200 py-16 lg:py-20">
          <div className="max-w-7xl mx-auto px-6 space-y-10">
            <div className="text-center space-y-3">
              <Badge variant="default" className="px-3 py-1">Transparent Pricing</Badge>
              <h2 className="text-3xl font-bold tracking-tight text-slate-900">
                Choose the Right Plan for Your Business
              </h2>
              <p className="text-sm text-slate-600 max-w-xl mx-auto">
                Every plan includes isolated cloud storage. Select a plan to pay and configure your
                enabled shop modules right away.
              </p>

              <div className="inline-flex items-center rounded-xl bg-white border border-slate-200 p-1 mt-2">
                <button
                  type="button"
                  onClick={() => setBillingCycle("monthly")}
                  className={cn(
                    "px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors",
                    billingCycle === "monthly" ? "bg-[#1E3A8A] text-white" : "text-slate-600"
                  )}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle("yearly")}
                  className={cn(
                    "px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors",
                    billingCycle === "yearly" ? "bg-[#1E3A8A] text-white" : "text-slate-600"
                  )}
                >
                  Yearly (Save ~17%)
                </button>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
              {plans.map((plan) => {
                const price = billingCycle === "yearly" ? plan.priceYearly : plan.priceMonthly;
                return (
                  <div
                    key={plan.id}
                    className={cn(
                      "rounded-2xl bg-white p-6 flex flex-col justify-between transition-all relative",
                      plan.isPopular
                        ? "border-2 border-blue-600 shadow-lg ring-4 ring-blue-600/10"
                        : "border border-slate-200 shadow-xs"
                    )}
                  >
                    {plan.isPopular && (
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                        <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-blue-600 text-white text-[11px] font-semibold shadow-xs">
                          <Sparkles className="h-3 w-3" /> Most Popular
                        </span>
                      </div>
                    )}

                    <div className="space-y-4">
                      <div>
                        <h3 className="font-bold text-lg text-slate-900">{plan.name}</h3>
                        <div className="mt-2 flex items-baseline gap-1">
                          <span className="text-3xl font-bold text-slate-900">
                            {price === 0 ? "Free" : formatCurrency(price)}
                          </span>
                          {price > 0 && (
                            <span className="text-xs text-slate-500">
                              /{billingCycle === "yearly" ? "year" : "month"}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-slate-50 text-[11px] text-slate-600 border border-slate-100">
                        <div>Shops: <strong className="text-slate-900">{plan.maxShops}</strong></div>
                        <div>Staff: <strong className="text-slate-900">{plan.maxUsers}</strong></div>
                        <div>Products: <strong className="text-slate-900">{plan.maxProducts.toLocaleString("en-IN")}</strong></div>
                        <div>Bills/mo: <strong className="text-slate-900">{plan.maxMonthlyInvoices.toLocaleString("en-IN")}</strong></div>
                      </div>

                      <ul className="space-y-2 text-xs text-slate-600">
                        {plan.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2">
                            <Check className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <Button
                      className="w-full mt-6 gap-1.5"
                      variant={plan.isPopular ? "accent" : "default"}
                      onClick={() => handleSelectPlan(plan)}
                    >
                      {price === 0 ? "Start Free" : "Choose & Pay"} <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Plan Payment Dialog */}
      <Dialog open={!!checkoutPlan} onOpenChange={() => setCheckoutPlan(null)}>
        <DialogContent onClose={() => setCheckoutPlan(null)}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-blue-600" />
              Complete Plan Payment
            </DialogTitle>
          </DialogHeader>
          {checkoutPlan && (
            <div className="space-y-4 text-sm">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <p className="font-bold text-slate-900">{checkoutPlan.name}</p>
                  <p className="text-xs text-slate-500 capitalize">{billingCycle} billing</p>
                </div>
                <p className="text-xl font-bold text-blue-700">
                  {formatCurrency(
                    billingCycle === "yearly" ? checkoutPlan.priceYearly : checkoutPlan.priceMonthly
                  )}
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-600">Select Payment Method</p>
                <div className="grid grid-cols-3 gap-2">
                  {(["upi", "card", "netbanking"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={cn(
                        "py-2 rounded-lg border text-xs font-semibold uppercase cursor-pointer",
                        paymentMethod === m
                          ? "bg-[#1E3A8A] text-white border-[#1E3A8A]"
                          : "bg-white text-slate-600 border-slate-200"
                      )}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-xs text-slate-500">
                After payment confirmation, you will be taken straight to the Sign-Up &amp; Shop
                Configuration wizard with your {checkoutPlan.name} features unlocked.
              </p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCheckoutPlan(null)}>Cancel</Button>
            <Button variant="accent" onClick={handleConfirmPayment} disabled={processingPayment}>
              {processingPayment ? "Confirming..." : "Pay & Continue to Sign Up"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
