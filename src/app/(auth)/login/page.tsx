"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { toast } from "sonner";
import { Eye, EyeOff, Loader2, Lock, Mail } from "lucide-react";
import { auth, db } from "@/lib/firebase/config";
import { loginSchema, LoginFormValues } from "@/lib/validations/schemas";
import { SUPER_ADMIN_EMAIL } from "@/constants/business-categories";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitting(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, values.email, values.password);
      const isAdminEmail =
        cred.user.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

      if (isAdminEmail) {
        toast.success("Welcome back, Super Admin");
        router.replace("/admin");
        return;
      }

      // Enforce active client check
      const userSnap = await getDoc(doc(db, "users", cred.user.uid));
      if (!userSnap.exists()) {
        await signOut(auth);
        toast.error("Account not found. Please select a plan on the home page to sign up.");
        return;
      }

      const userData = userSnap.data();
      if (userData.isActive === false) {
        await signOut(auth);
        toast.error("Access denied: Your client account is currently deactivated.");
        return;
      }

      if (userData.shopId) {
        const shopSnap = await getDoc(doc(db, "shops", userData.shopId));
        if (shopSnap.exists() && shopSnap.data().status !== "active") {
          await signOut(auth);
          toast.error("Access denied: Your shop is currently inactive. Contact WEZTRO Support.");
          return;
        }
      }

      toast.success("Welcome back to WEZTRO BILLING");
      router.replace("/dashboard");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Invalid email or password";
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
            Authorized Sign In — Admin &amp; Active Clients Only
          </p>
        </div>

        <Card className="shadow-md">
          <CardHeader>
            <CardTitle>Sign In</CardTitle>
            <CardDescription>Enter your admin or active client credentials</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Email Address</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="owner@yourshop.com"
                    className="pl-9"
                    {...register("email")}
                  />
                </div>
                {errors.email && (
                  <p className="text-xs text-red-600">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="••••••••"
                    className="pl-9 pr-9"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && (
                  <p className="text-xs text-red-600">{errors.password.message}</p>
                )}
              </div>

              <Button type="submit" className="w-full" size="lg" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Sign In
              </Button>
            </form>

            <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-slate-500">
              Need a new shop account?{" "}
              <Link href="/#plans" className="text-blue-600 font-medium hover:underline">
                View Subscription Plans
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
