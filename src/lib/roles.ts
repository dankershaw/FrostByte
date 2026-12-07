import { UserProfile } from "@/types";
import { isSuperAdminEmail } from "./firebase";

export function hasAdminAccess(user?: UserProfile | null): boolean {
  if (!user) return false;
  return Boolean(
    user.isAdmin || user.role === "admin" || isSuperAdminEmail(user.email)
  );
}

export function hasDriverAccess(user?: UserProfile | null): boolean {
  if (!user) return false;
  return Boolean(user.isDriver || user.role === "driver");
}

export function isStaffUser(user?: UserProfile | null): boolean {
  return hasAdminAccess(user) || hasDriverAccess(user);
}

export function isCustomerUser(user?: UserProfile | null): boolean {
  if (!user) return false;
  return !isStaffUser(user);
}
