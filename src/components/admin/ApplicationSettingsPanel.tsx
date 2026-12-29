"use client";

import React, { useMemo, useState } from "react";
import { useFrostByte } from "@/context/FrostByteContext";
import { isStaffUser } from "@/lib/roles";
import { AdminStaffManager } from "@/components/admin/AdminStaffManager";
import { EmailTemplatesSettingsManager } from "@/components/admin/EmailTemplatesSettingsManager";
import { FrostByteSettingsManager } from "@/components/admin/FrostByteSettingsManager";
import { EMAIL_TEMPLATE_KEYS } from "@/lib/emailTemplates";
import {
  CalendarRange,
  CheckCircle2,
  Database,
  HardDrive,
  Mail,
  MapPin,
  Percent,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";

export type SettingsSection = "users" | "emails" | "surcharges" | "coverage" | "system";

export function resolveSettingsSection(
  param: string | null | undefined
): SettingsSection {
  if (
    param === "users" ||
    param === "emails" ||
    param === "surcharges" ||
    param === "coverage" ||
    param === "system"
  ) {
    return param;
  }
  return "users";
}

interface ApplicationSettingsPanelProps {
  initialSection?: SettingsSection;
}

export function ApplicationSettingsPanel({
  initialSection = "users",
}: ApplicationSettingsPanelProps) {
  const {
    currentUser,
    firestoreConnected,
    users,
    premiumDates,
    counties,
    vatRate,
    emailSettings,
    saveUserProfile,
    deleteUserProfile,
    saveVatRate,
    reseedDefaultData,
  } = useFrostByte();

  const [sectionOverride, setSectionOverride] =
    useState<SettingsSection | null>(null);
  const activeSection = sectionOverride ?? initialSection;
  const setActiveSection = (section: SettingsSection) => setSectionOverride(section);
  const [reseeding, setReseeding] = useState(false);

  // VAT Rate Form State
  const [vatDraft, setVatDraft] = useState<string | null>(null);
  const vatInput = vatDraft ?? String(vatRate);
  const [vatSaving, setVatSaving] = useState(false);
  const [vatSavedMessage, setVatSavedMessage] = useState<string | null>(null);
  const [vatError, setVatError] = useState<string | null>(null);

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

  const handleSaveVat = async (e: React.FormEvent) => {
    e.preventDefault();
    setVatError(null);
    setVatSavedMessage(null);
    const parsed = Number(vatInput);
    if (isNaN(parsed) || parsed < 0 || parsed > 100) {
      setVatError("VAT rate must be between 0% and 100%.");
      return;
    }
    setVatSaving(true);
    try {
      await saveVatRate(parsed);
      setVatDraft(null);
      setVatSavedMessage(`System-wide VAT rate updated to ${Number(parsed.toFixed(2))}%.`);
    } finally {
      setVatSaving(false);
    }
  };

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
      id: "emails",
      label: "Email Templates",
      description: "Customer notifications & SSO emails",
      icon: <Mail className="w-4 h-4" />,
      badge: `${EMAIL_TEMPLATE_KEYS.filter((k) => emailSettings.templates[k]?.enabled).length}/${EMAIL_TEMPLATE_KEYS.length}`,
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
      label: "System & VAT",
      description: "VAT rate & Firebase DB sync",
      icon: <HardDrive className="w-4 h-4" />,
      badge: `${vatRate}%`,
    },
  ];

  return (
    <div className="space-y-6">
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

          {activeSection === "emails" && <EmailTemplatesSettingsManager />}

          {activeSection === "surcharges" && (
            <FrostByteSettingsManager section="surcharges" />
          )}

          {activeSection === "coverage" && (
            <FrostByteSettingsManager section="coverage" />
          )}

          {activeSection === "system" && (
            <div className="space-y-6">
              {/* System-wide VAT Configuration */}
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <Percent className="w-5 h-5 text-[#12458D]" />
                    System-Wide VAT Rate
                  </h2>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Set the VAT percentage applied across all quotes, online
                    bookings, phone bookings, and admin previews. Security
                    deposits remain VAT-exempt.
                  </p>
                </div>

                <form
                  onSubmit={handleSaveVat}
                  className="flex flex-wrap items-end gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200"
                >
                  <div>
                    <label
                      htmlFor="system-vat-rate"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      VAT Rate (%)
                    </label>
                    <div className="relative w-36">
                      <input
                        id="system-vat-rate"
                        type="number"
                        step="0.1"
                        min={0}
                        max={100}
                        value={vatInput}
                        onChange={(e) => {
                          setVatDraft(e.target.value);
                          setVatSavedMessage(null);
                          setVatError(null);
                        }}
                        className="w-full px-3 py-2 pr-8 rounded-lg border border-slate-200 bg-white text-sm font-semibold text-slate-900"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-bold">
                        %
                      </span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={vatSaving}
                    className="px-4 py-2 rounded-lg bg-[#12458D] hover:bg-[#0e366f] text-white text-sm font-semibold transition disabled:opacity-50"
                  >
                    {vatSaving ? "Saving..." : "Save VAT Rate"}
                  </button>

                  <div className="flex items-center gap-1.5 ml-auto text-xs text-slate-500">
                    Quick presets:
                    {[0, 5, 20].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setVatDraft(String(preset));
                          setVatSavedMessage(null);
                          setVatError(null);
                        }}
                        className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-semibold"
                      >
                        {preset}%
                      </button>
                    ))}
                  </div>
                </form>

                {vatError && (
                  <p className="text-xs text-red-600 font-medium">{vatError}</p>
                )}
                {vatSavedMessage && (
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{vatSavedMessage}</span>
                  </div>
                )}
              </div>

              {/* Firebase DB Sync */}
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
  );
}
