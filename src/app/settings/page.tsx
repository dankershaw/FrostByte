"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useFrostByte } from "@/context/FrostByteContext";
import { hasAdminAccess, isStaffUser } from "@/lib/roles";
import { AdminStaffManager } from "@/components/admin/AdminStaffManager";
import { FridgeBridgeSettingsManager } from "@/components/admin/FridgeBridgeSettingsManager";
import {
  ArrowLeft,
  CalendarRange,
  Database,
  HardDrive,
  MapPin,
  RotateCcw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Users,
} from "lucide-react";

type SettingsSection = "users" | "surcharges" | "coverage" | "system";

function resolveSection(param: string | null): SettingsSection {
  if (
    param === "users" ||
    param === "surcharges" ||
    param === "coverage" ||
    param === "system"
  ) {
    return param;
  }
  return "users";
}

function ApplicationSettingsContent() {
  const searchParams = useSearchParams();
  const initialSection = resolveSection(
    searchParams.get("section") || searchParams.get("tab")
  );

  const {
    currentUser,
    firestoreConnected,
    users,
    premiumDates,
    counties,
    saveUserProfile,
    deleteUserProfile,
    reseedDefaultData,
  } = useFrostByte();

  const [activeSection, setActiveSection] =
    useState<SettingsSection>(initialSection);
  const [reseeding, setReseeding] = useState(false);

  const staffUsers = useMemo(
    () => users.filter((u) => isStaffUser(u)),
    [users]
  );

  const handleReseed = async () => {
    setReseeding(true);
    try {
      await reseedDefaultData();
    } finally {
      setReseeding(false);
    }
  };

  if (currentUser && !hasAdminAccess(currentUser)) {
    return (
      <div className="min-h-[calc(100vh-8rem)] bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm max-w-md w-full p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            Admin Panel Access Required
          </h1>
          <p className="text-sm text-slate-600">
            Your account ({currentUser.email}) does not currently have Admin
            access. An administrator can grant Admin access in Application
            Settings &rarr; Users &amp; Access.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Link
              href="/book"
              className="px-4 py-2 rounded-lg bg-[#12458D] text-white text-sm font-semibold hover:bg-[#0e3670] transition"
            >
              Go to Booking Page
            </Link>
            <Link
              href="/login"
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition"
            >
              Switch Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const navItems: {
    id: SettingsSection;
    label: string;
    description: string;
    icon: React.ReactNode;
    badge?: string | number;
  }[] = [
    {
      id: "users",
      label: "Users & Access",
      description: "Admins, drivers & panel permissions",
      icon: <ShieldCheck className="w-4 h-4" />,
      badge: staffUsers.length,
    },
    {
      id: "surcharges",
      label: "Peak Dates & Surcharges",
      description: "Seasonal & event rate multipliers",
      icon: <CalendarRange className="w-4 h-4" />,
      badge: premiumDates.length,
    },
    {
      id: "coverage",
      label: "Delivery Coverage",
      description: "Counties, zones & service eligibility",
      icon: <MapPin className="w-4 h-4" />,
      badge: counties.filter((c) => c.deliver).length,
    },
    {
      id: "system",
      label: "Data & System",
      description: "JSON backup, restore & DB sync",
      icon: <HardDrive className="w-4 h-4" />,
    },
  ];

  return (
    <div className="min-h-[calc(100vh-8rem)] bg-slate-100 text-slate-900">
      {/* Settings Header */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#12458D]/10 text-[#12458D] flex items-center justify-center border border-[#12458D]/20">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900">
                  Application Settings
                </h1>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                  FrostByte Global
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Manage staff user access, peak pricing rules, delivery coverage
                zones, and system backups across the entire application.
              </p>
            </div>
          </div>

          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition shadow-2xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Admin Suite
          </Link>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Settings Navigation */}
          <aside className="lg:col-span-3 bg-white rounded-xl border border-slate-200 p-2.5 shadow-2xs space-y-1">
            <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Configuration
            </p>
            {navItems.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  id={`settings-tab-${item.id}`}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition flex items-start justify-between gap-2 ${
                    isActive
                      ? "bg-[#12458D] text-white shadow-xs"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span
                      className={`mt-0.5 shrink-0 ${
                        isActive ? "text-sky-300" : "text-slate-400"
                      }`}
                    >
                      {item.icon}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold leading-tight">
                        {item.label}
                      </div>
                      <div
                        className={`text-[11px] mt-0.5 truncate ${
                          isActive ? "text-sky-100" : "text-slate-500"
                        }`}
                      >
                        {item.description}
                      </div>
                    </div>
                  </div>
                  {item.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            <div className="pt-2 mt-2 border-t border-slate-100 px-3 py-2">
              <Link
                href="/admin?tab=customers"
                className="flex items-center justify-between text-xs font-semibold text-slate-600 hover:text-[#12458D] transition"
              >
                <span className="flex items-center gap-2">
                  <Users className="w-3.5 h-3.5" />
                  Customer Directory
                </span>
                <span className="text-[10px] text-slate-400">&rarr;</span>
              </Link>
            </div>
          </aside>

          {/* Right Settings Workspace */}
          <section className="lg:col-span-9 space-y-6 min-w-0">
            {activeSection === "users" && (
              <AdminStaffManager
                staffUsers={staffUsers}
                currentUser={currentUser}
                onSaveStaff={saveUserProfile}
                onDeleteStaff={deleteUserProfile}
              />
            )}

            {activeSection === "surcharges" && (
              <FridgeBridgeSettingsManager section="surcharges" />
            )}

            {activeSection === "coverage" && (
              <FridgeBridgeSettingsManager section="coverage" />
            )}

            {activeSection === "system" && (
              <div className="space-y-6">
                <FridgeBridgeSettingsManager section="data" />

                <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <Database className="w-5 h-5 text-[#12458D]" />
                      Database &amp; Seed Synchronization
                    </h2>
                    <p className="text-sm text-slate-500">
                      Project <strong>frostbyte-prod</strong> is currently{" "}
                      <span
                        className={`font-semibold ${
                          firestoreConnected
                            ? "text-emerald-700"
                            : "text-amber-700"
                        }`}
                      >
                        {firestoreConnected
                          ? "connected to Firestore"
                          : "running with Local Sync"}
                      </span>
                      . Re-sync default seed data if you need to restore sample
                      records.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={reseeding}
                    onClick={handleReseed}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold transition disabled:opacity-50"
                  >
                    <RotateCcw
                      className={`w-4 h-4 ${reseeding ? "animate-spin" : ""}`}
                    />
                    {reseeding ? "Syncing..." : "Reset / Sync Default DB"}
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default function ApplicationSettingsPage() {
  return (
    <Suspense fallback={null}>
      <ApplicationSettingsContent />
    </Suspense>
  );
}
