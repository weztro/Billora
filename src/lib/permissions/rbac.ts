import { ROLE_PERMISSIONS, SUPER_ADMIN_EMAIL } from "@/constants/business-categories";
import { PermissionKey, UserProfile, UserRole } from "@/types";

export function isSuperAdminUser(profile?: UserProfile | null): boolean {
  if (!profile) return false;
  return profile.role === "super_admin";
}

export function getDefaultPermissionsForRole(role: UserRole): PermissionKey[] {
  return ROLE_PERMISSIONS[role] || [];
}

export function hasPermission(
  profile: UserProfile | null | undefined,
  permission: PermissionKey
): boolean {
  if (!profile || !profile.isActive) return false;
  if (profile.role === "super_admin" || profile.role === "shop_owner") return true;
  return profile.permissions?.includes(permission) ?? false;
}

export function isConfiguredSuperAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
}
