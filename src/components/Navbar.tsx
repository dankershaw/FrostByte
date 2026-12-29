"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useFrostByte } from "@/context/FrostByteContext";
import { hasAdminAccess } from "@/lib/roles";
import {
  Snowflake,
  CalendarPlus,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Database,
  Settings,
} from "lucide-react";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    currentUser,
    users,
    switchPreviewUser,
    logout,
    firestoreConnected,
    bookings,
  } = useFrostByte();

  const pendingCount = bookings.filter(
    (b) => b.status === "Pending Approval" || b.status === "Change Requested"
  ).length;

  if (pathname.startsWith("/admin") || pathname.startsWith("/embed")) {
    return null;
  }

  const isBookPage = pathname === "/book" || pathname.startsWith("/book/");
  const showAdminTopBar = !isBookPage || hasAdminAccess(currentUser);

  const handleQuickPersona = (uid: string, targetPath: string) => {
    const found = users.find((u) => u.uid === uid);
    if (found) {
      switchPreviewUser(found);
      router.push(targetPath);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      {/* Top Status & Admin Quick Bar */}
      {showAdminTopBar && (
        <div className="bg-[#0B2B5B] text-white text-xs py-1.5 px-4">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-medium text-sky-200">
                <Database className="w-3.5 h-3.5 text-sky-400" />
                Database Connection
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                  firestoreConnected
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                    : "bg-amber-500/20 text-amber-200 border border-amber-400/30"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    firestoreConnected ? "bg-emerald-400" : "bg-amber-400"
                  }`}
                />
                {firestoreConnected ? "Online" : "Offline"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                id="quick-switch-admin"
                type="button"
                onClick={() => handleQuickPersona("admin-dan-kershaw", "/admin")}
                className={`px-2.5 py-0.5 rounded text-xs font-medium transition flex items-center gap-1 ${
                  pathname.startsWith("/admin")
                    ? "bg-sky-400 text-slate-950 font-semibold"
                    : "bg-white/10 hover:bg-white/20 text-white"
                }`}
              >
                Admin Console (Dan)
                {pendingCount > 0 && (
                  <span className="bg-amber-400 text-slate-950 px-1.5 rounded-full text-[10px] font-bold">
                    {pendingCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Navigation */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 group focus:outline-none"
          >
            <div className="w-10 h-10 rounded-xl bg-[#12458D] flex items-center justify-center text-white shadow-sm group-hover:bg-[#0e3670] transition">
              <Snowflake className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-lg font-bold tracking-tight text-slate-900">
                  Frost<span className="text-[#12458D]">Byte</span>
                </span>
                <span className="text-[10px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded bg-sky-50 text-[#12458D] border border-sky-200">
                  CoolHire
                </span>
              </div>
              <p className="text-[11px] text-slate-500 leading-none">
                Refrigerated Trailer Fleet & Booking Portal
              </p>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            <Link
              href="/book"
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2 ${
                pathname === "/book"
                  ? "bg-[#12458D] text-white shadow-xs"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <CalendarPlus className="w-4 h-4" />
              Book a Trailer
            </Link>
            {(!currentUser || hasAdminAccess(currentUser)) && (
              <>
                <Link
                  href="/admin"
                  className={`px-3.5 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2 ${
                    pathname.startsWith("/admin")
                      ? "bg-[#12458D] text-white shadow-xs"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4" />
                  Admin Suite
                  {pendingCount > 0 && (
                    <span
                      className={`px-1.5 py-0.5 text-[11px] font-bold rounded-full ${
                        pathname.startsWith("/admin")
                          ? "bg-amber-300 text-slate-950"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {pendingCount}
                    </span>
                  )}
                </Link>
                <Link
                  href="/admin?tab=settings"
                  className={`px-3.5 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2 ${
                    pathname.startsWith("/settings")
                      ? "bg-[#12458D] text-white shadow-xs"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Settings className="w-4 h-4" />
                  Settings
                </Link>
              </>
            )}
          </nav>
        </div>

        {/* User Profile / Auth Controls */}
        <div className="flex items-center gap-3">
          {currentUser ? (
            <div className="flex items-center gap-3">
              {(() => {
                const photoUrl = (currentUser as { photoURL?: string })
                  ?.photoURL;
                const initials =
                  `${currentUser.firstName?.[0] || ""}${
                    currentUser.lastName?.[0] || ""
                  }`.toUpperCase() ||
                  currentUser.email?.[0]?.toUpperCase() ||
                  "U";
                return photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photoUrl}
                    alt={
                      `${currentUser.firstName} ${currentUser.lastName}`.trim() ||
                      currentUser.email
                    }
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#12458D] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {initials}
                  </div>
                );
              })()}
              <div className="text-right hidden sm:block">
                <div className="text-xs font-semibold text-slate-900 flex items-center justify-end gap-1.5">
                  <span>
                    {currentUser.firstName} {currentUser.lastName}
                  </span>
                  {hasAdminAccess(currentUser) && (
                    <span className="text-[10px] uppercase px-1.5 py-0.5 rounded font-bold bg-indigo-100 text-indigo-800">
                      admin
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500">
                  {currentUser.email}
                </p>
              </div>
              <button
                id="nav-logout-btn"
                type="button"
                onClick={() => logout()}
                title="Sign out"
                className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#12458D] text-white text-sm font-semibold hover:bg-[#0e3670] transition shadow-xs"
            >
              <ShieldCheck className="w-4 h-4" />
              Sign In
            </Link>
          )}
        </div>
      </div>

      {/* Mobile Navigation Bar */}
      <div className="md:hidden border-t border-slate-100 px-3 py-1.5 flex items-center justify-around bg-slate-50">
        <Link
          href="/book"
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium ${
            pathname === "/book"
              ? "bg-[#12458D] text-white"
              : "text-slate-700"
          }`}
        >
          <CalendarPlus className="w-3.5 h-3.5" />
          Book
        </Link>
        {(!currentUser || hasAdminAccess(currentUser)) && (
          <>
            <Link
              href="/admin"
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium ${
                pathname.startsWith("/admin")
                  ? "bg-[#12458D] text-white"
                  : "text-slate-700"
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              Admin
            </Link>
            <Link
              href="/admin?tab=settings"
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium ${
                pathname.startsWith("/settings")
                  ? "bg-[#12458D] text-white"
                  : "text-slate-700"
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              Settings
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
