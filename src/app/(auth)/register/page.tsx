"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { toast } from "sonner";
import { CheckCircle2, Loader2, Lock, Mail, Phone, User } from "lucide-react";
import { auth, db } from "@/lib/firebase/config";
import { registerSchema, RegisterFormValues } from "@/lib/validations/schemas";
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  ROLE_PERMISSIONS,
  SUPER_ADMIN_EMAIL,
} from "@/constants/business-categories";
import { SubscriptionPlanId, UserProfile } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

function RegisterFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [submitting, setSubmitting] = useState(false);

  const planParam = (searchParams.get("plan") as SubscriptionPlanId) || "";
  const cycleParam = searchParams.get("cycle") || "monthly";
  const selectedPlan = DEFAULT_SUBSCRIPTION_PLANS.find((p) => p.id === planParam);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setSubmitting(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, values.email, values.password);
      await updateProfile(cred.user, { displayName: values.displayName });

      const isSuper = values.email.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
      const role = isSuper ? "super_admin" : "shop_owner";
      const now = new Date().toISOString();

      const profile: UserProfile = {
        uid: cred.user.uid,
        email: values.email,
        displayName: values.displayName,
        phone: values.phone,
        role,
        permissions: ROLE_PERMISSIONS[role],
        isActive: true,
        createdAt: now,
        updatedAt: now,
        lastLoginAt: now,
      };

      await setDoc(doc(db, "users", cred.user.uid), profile);
      toast.success("Account created! Let's configure your shop.");
      if (isSuper) {
        router.push("/admin");
      } else {
        router.push(`/onboarding?plan=${planParam || "free"}&cycle=${cycleParam}`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Registration failed";
      if (msg.includes("auth/configuration-not-found")) {
        toast.error(
          "Firebase Email/Password Auth is not enabled yet. Open Firebase Console → Authentication → Sign-in method and enable Email/Password."
        );
      } else {
        toast.error(msg.replace("Firebase: ", ""));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="shadow-md">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>Create Shop Account</CardTitle>
          {selectedPlan && (
            <Badge variant="success" className="gap-1">
              <CheckCircle2 className="h-3 w-3" /> {selectedPlan.name}
            </Badge>
          )}
        </div>
        <CardDescription>
          {selectedPlan
            ? `Plan selected: ${selectedPlan.name} (${cycleParam}). Create your owner login to configure your shop.`
            : "Step 1: Owner credentials — next you'll configure your shop"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!planParam && (
          <div className="mb-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 flex items-center justify-between">
            <span>No plan selected yet.</span>
            <Link href="/#plans" className="font-semibold underline">
              Choose a Plan
            </Link>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="displayName">Full Name</Label>
            <div className="relative">
              <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input id="displayName" placeholder="Madhan Kumar" className="pl-9" {...register("displayName")} />
            </div>
            {errors.displayName && <p className="text-xs text-red-600">{errors.displayName.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="email">Email Address</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input id="email" type="email" placeholder="owner@shop.com" className="pl-9" {...register("email")} />
            </div>
            {errors.email && <p className="text-xs text-red-600">{errors.email.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phone">Mobile Number</Label>
            <div className="relative">
              <Phone className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input id="phone" placeholder="+91 98765 43210" className="pl-9" {...register("phone")} />
            </div>
            {errors.phone && <p className="text-xs text-red-600">{errors.phone.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input id="password" type="password" placeholder="••••••" className="pl-9" {...register("password")} />
              </div>
              {errors.password && <p className="text-xs text-red-600">{errors.password.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword">Confirm</Label>
              <Input id="confirmPassword" type="password" placeholder="••••••" {...register("confirmPassword")} />
              {errors.confirmPassword && <p className="text-xs text-red-600">{errors.confirmPassword.message}</p>}
            </div>
          </div>

          <Button type="submit" className="w-full" size="lg" disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Continue to Shop Setup
          </Button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-slate-500">
          Already have an active account?{" "}
          <Link href="/login" className="text-blue-600 font-medium hover:underline">
            Sign in
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="h-10 w-10 rounded-xl bg-[#1E3A8A] flex items-center justify-center text-white font-bold text-xl shadow-sm">
              W
            </div>
            <span className="font-bold text-xl tracking-tight text-slate-900 dark:text-white">
              WEZTRO BILLING
            </span>
          </Link>
          <p className="text-sm text-slate-500">
            Create your account and configure your paid plan features
          </p>
        </div>

        <Suspense fallback={<Card className="p-8 text-center text-sm text-slate-500">Loading registration...</Card>}>
          <RegisterFormContent />
        </Suspense>
      </div>
    </div>
  );
}
