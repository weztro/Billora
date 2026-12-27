"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import {
  User,
  onAuthStateChanged,
  signOut as firebaseSignOut,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { auth, db, getFirebaseAnalytics } from "@/lib/firebase/config";
import { PermissionKey, Shop, UserProfile } from "@/types";
import { ROLE_PERMISSIONS, SUPER_ADMIN_EMAIL } from "@/constants/business-categories";
import { hasPermission as checkPerm } from "@/lib/permissions/rbac";

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  shop: Shop | null;
  loading: boolean;
  isSuperAdmin: boolean;
  hasPermission: (perm: PermissionKey) => boolean;
  refreshProfile: () => Promise<void>;
  refreshShop: () => Promise<void>;
  signOut: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [shop, setShop] = useState<Shop | null>(null);
  const [loading, setLoading] = useState(true);

  const loadShop = useCallback(async (shopId?: string) => {
    if (!shopId) {
      setShop(null);
      return;
    }
    try {
      const snap = await getDoc(doc(db, "shops", shopId));
      if (snap.exists()) {
        setShop({ id: snap.id, ...snap.data() } as Shop);
      } else {
        setShop(null);
      }
    } catch (err) {
      console.error("Failed to load shop:", err);
      setShop(null);
    }
  }, []);

  const loadUserProfile = useCallback(
    async (firebaseUser: User) => {
      try {
        const userRef = doc(db, "users", firebaseUser.uid);
        const snap = await getDoc(userRef);

        const isSuperEmail =
          firebaseUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          if (isSuperEmail && data.role !== "super_admin") {
            const updated: UserProfile = {
              ...data,
              role: "super_admin",
              permissions: ROLE_PERMISSIONS.super_admin,
              isActive: true,
              updatedAt: new Date().toISOString(),
            };
            await setDoc(userRef, updated, { merge: true });
            setProfile(updated);
            setShop(null);
          } else {
            setProfile(data);
            if (!isSuperEmail && data.shopId) {
              await loadShop(data.shopId);
            } else {
              setShop(null);
            }
          }
        } else {
          const now = new Date().toISOString();
          const role = isSuperEmail ? "super_admin" : "shop_owner";
          const newProfile: UserProfile = {
            uid: firebaseUser.uid,
            email: firebaseUser.email || "",
            displayName: firebaseUser.displayName || firebaseUser.email?.split("@")[0] || "User",
            role,
            permissions: ROLE_PERMISSIONS[role],
            isActive: true,
            createdAt: now,
            updatedAt: now,
            lastLoginAt: now,
          };
          await setDoc(userRef, newProfile);
          setProfile(newProfile);
          setShop(null);
        }

        // Sync custom claims on backend when needed
        if (isSuperEmail) {
          const tokenResult = await firebaseUser.getIdTokenResult();
          if (tokenResult.claims.role !== "super_admin") {
            const token = await firebaseUser.getIdToken();
            await fetch("/api/auth/sync-claims", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
              },
            }).catch(() => null);
            await firebaseUser.getIdToken(true);
          }
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes("Missing or insufficient permissions") || msg.includes("permission-denied")) {
          console.warn("Firestore permission denied. Publish firestore.rules in Firebase Console.");
        } else {
          console.warn("Error loading user profile:", msg);
        }
      }
    },
    [loadShop]
  );

  useEffect(() => {
    getFirebaseAnalytics().catch(() => null);
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        await loadUserProfile(firebaseUser);
      } else {
        setProfile(null);
        setShop(null);
      }
      setLoading(false);
    });
    return () => unsub();
  }, [loadUserProfile]);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await loadUserProfile(user);
    }
  }, [user, loadUserProfile]);

  const refreshShop = useCallback(async () => {
    if (profile?.shopId) {
      await loadShop(profile.shopId);
    }
  }, [profile?.shopId, loadShop]);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    setUser(null);
    setProfile(null);
    setShop(null);
  }, []);

  const getIdToken = useCallback(async () => {
    if (!user) return null;
    return user.getIdToken();
  }, [user]);

  const isSuperAdmin = profile?.role === "super_admin";

  const hasPermission = useCallback(
    (perm: PermissionKey) => checkPerm(profile, perm),
    [profile]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        shop,
        loading,
        isSuperAdmin,
        hasPermission,
        refreshProfile,
        refreshShop,
        signOut,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
