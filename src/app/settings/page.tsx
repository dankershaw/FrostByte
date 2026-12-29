"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useFrostByte } from "@/context/FrostByteContext";
import { BookingAddon, SiteQuestion } from "@/types";
import { hasAdminAccess, isStaffUser } from "@/lib/roles";
import { AdminStaffManager } from "@/components/admin/AdminStaffManager";
import { FridgeBridgeSettingsManager } from "@/components/admin/FridgeBridgeSettingsManager";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CalendarRange,
  Check,
  ClipboardList,
  Code,
  Copy,
  Database,
  Globe,
  HardDrive,
  MapPin,
  Plug,
  Plus,
  Power,
  RotateCcw,
  Save,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";

type SettingsSection =
  | "users"
  | "booking"
  | "addons"
  | "questionnaire"
  | "surcharges"
  | "coverage"
  | "system";

function resolveSection(param: string | null): SettingsSection {
  if (
    param === "users" ||
    param === "booking" ||
    param === "addons" ||
    param === "questionnaire" ||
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
    addons,
    siteQuestions,
    publicBookingSettings,
    saveUserProfile,
    deleteUserProfile,
    saveAddon,
    deleteAddon,
    saveSiteQuestion,
    deleteSiteQuestion,
    savePublicBookingSettings,
    reseedDefaultData,
  } = useFrostByte();

  const [activeSection, setActiveSection] =
    useState<SettingsSection>(initialSection);
  const [reseeding, setReseeding] = useState(false);

  // Public Booking & Website Embed local form state
  const [disabledTitleDraft, setDisabledTitleDraft] = useState<string | null>(
    null
  );
  const [disabledMessageDraft, setDisabledMessageDraft] = useState<
    string | null
  >(null);
  const disabledTitle =
    disabledTitleDraft ?? publicBookingSettings.disabledTitle;
  const disabledMessage =
    disabledMessageDraft ?? publicBookingSettings.disabledMessage;
  const [newOriginInput, setNewOriginInput] = useState("");
  const [embedSavedToast, setEmbedSavedToast] = useState(false);
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  // Add-on new item state
  const [newAddonName, setNewAddonName] = useState("");
  const [newAddonDesc, setNewAddonDesc] = useState("");
  const [newAddonPrice, setNewAddonPrice] = useState("25");
  const [newAddonBilling, setNewAddonBilling] = useState<"flat" | "per_day">(
    "flat"
  );

  // Section 5 Question new item state
  const [newQLabel, setNewQLabel] = useState("");
  const [newQHelp, setNewQHelp] = useState("");
  const [newQType, setNewQType] = useState<SiteQuestion["type"]>("radio");
  const [newQOptions, setNewQOptions] = useState("");
  const [newQRequired, setNewQRequired] = useState(true);

  const sortedAddons = useMemo(
    () => [...addons].sort((a, b) => a.sortOrder - b.sortOrder),
    [addons]
  );

  const sortedQuestions = useMemo(
    () => [...siteQuestions].sort((a, b) => a.sortOrder - b.sortOrder),
    [siteQuestions]
  );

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

  const handleTogglePublicBooking = async () => {
    await savePublicBookingSettings({
      ...publicBookingSettings,
      publicBookingEnabled: !publicBookingSettings.publicBookingEnabled,
    });
  };

  const handleSaveEmbedSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await savePublicBookingSettings({
      ...publicBookingSettings,
      disabledTitle: disabledTitle.trim() || "Online Booking Temporarily Unavailable",
      disabledMessage:
        disabledMessage.trim() ||
        "Please call our hire desk directly for availability and instant quotes.",
    });
    setDisabledTitleDraft(null);
    setDisabledMessageDraft(null);
    setEmbedSavedToast(true);
    setTimeout(() => setEmbedSavedToast(false), 2000);
  };

  const handleAddOrigin = async () => {
    const trimmed = newOriginInput.trim().replace(/\/+$/, "");
    if (!trimmed) return;
    if (publicBookingSettings.allowedEmbedOrigins.includes(trimmed)) {
      setNewOriginInput("");
      return;
    }
    await savePublicBookingSettings({
      ...publicBookingSettings,
      allowedEmbedOrigins: [
        ...publicBookingSettings.allowedEmbedOrigins,
        trimmed,
      ],
    });
    setNewOriginInput("");
  };

  const handleRemoveOrigin = async (origin: string) => {
    await savePublicBookingSettings({
      ...publicBookingSettings,
      allowedEmbedOrigins: publicBookingSettings.allowedEmbedOrigins.filter(
        (o) => o !== origin
      ),
    });
  };

  const siteOrigin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://frostbyte.example.com";

  const embedSnippet = `<iframe
  id="frostbyte-booking-frame"
  src="${siteOrigin}/embed/book"
  title="FrostByte Refrigerated Trailer Booking"
  style="width: 100%; min-height: 760px; border: 0; border-radius: 12px;"
  loading="lazy"
></iframe>
<script>
  window.addEventListener("message", function (event) {
    if (event.origin !== "${siteOrigin}") return;
    if (event.data && event.data.type === "frostbyte:resize" && typeof event.data.height === "number") {
      var frame = document.getElementById("frostbyte-booking-frame");
      if (frame) frame.style.height = Math.max(500, event.data.height) + "px";
    }
  });
</script>`;

  const handleAddAddon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddonName.trim()) return;
    const maxOrder = sortedAddons.reduce(
      (max, a) => Math.max(max, a.sortOrder),
      0
    );
    const addon: BookingAddon = {
      id: `addon-${Date.now()}`,
      name: newAddonName.trim(),
      description: newAddonDesc.trim() || undefined,
      price: Math.max(0, Number(newAddonPrice) || 0),
      billingType: newAddonBilling,
      enabled: true,
      sortOrder: maxOrder + 1,
    };
    await saveAddon(addon);
    setNewAddonName("");
    setNewAddonDesc("");
    setNewAddonPrice("25");
    setNewAddonBilling("flat");
  };

  const handleMoveAddon = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sortedAddons.length) return;
    const reordered = [...sortedAddons];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    await Promise.all(
      reordered.map((item, idx) =>
        saveAddon({ ...item, sortOrder: idx + 1 })
      )
    );
  };

  const parseOptionsInput = (raw: string): string[] => {
    return raw
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQLabel.trim()) return;
    const maxOrder = sortedQuestions.reduce(
      (max, q) => Math.max(max, q.sortOrder),
      0
    );
    const needsOptions = newQType === "radio" || newQType === "select";
    const question: SiteQuestion = {
      id: `sq-${Date.now()}`,
      label: newQLabel.trim(),
      helpText: newQHelp.trim() || undefined,
      type: newQType,
      options: needsOptions ? parseOptionsInput(newQOptions) : undefined,
      required: newQRequired,
      enabled: true,
      sortOrder: maxOrder + 1,
    };
    await saveSiteQuestion(question);
    setNewQLabel("");
    setNewQHelp("");
    setNewQType("radio");
    setNewQOptions("");
    setNewQRequired(true);
  };

  const handleMoveQuestion = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sortedQuestions.length) return;
    const reordered = [...sortedQuestions];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    await Promise.all(
      reordered.map((item, idx) =>
        saveSiteQuestion({ ...item, sortOrder: idx + 1 })
      )
    );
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
      id: "booking",
      label: "Public Booking & Embed",
      description: "Enable/disable form & iframe embed",
      icon: <Globe className="w-4 h-4" />,
      badge: publicBookingSettings.publicBookingEnabled ? "ON" : "OFF",
    },
    {
      id: "addons",
      label: "Power & Loading Add-Ons",
      description: "Cables, ramps & hire extras",
      icon: <Plug className="w-4 h-4" />,
      badge: addons.length,
    },
    {
      id: "questionnaire",
      label: "Section 5 Questionnaire",
      description: "Dynamic site & access questions",
      icon: <ClipboardList className="w-4 h-4" />,
      badge: siteQuestions.length,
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

            {activeSection === "booking" && (
              <div className="space-y-6">
                {/* Enable / Disable Public Booking */}
                <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                        <Power className="w-5 h-5 text-[#12458D]" />
                        Public Booking Form Availability
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Temporarily pause self-service online bookings on /book
                        and /embed/book while keeping admin phone bookings
                        active.
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={publicBookingSettings.publicBookingEnabled}
                      onClick={handleTogglePublicBooking}
                      className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-xl text-xs font-bold border transition ${
                        publicBookingSettings.publicBookingEnabled
                          ? "bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100"
                          : "bg-red-50 border-red-300 text-red-800 hover:bg-red-100"
                      }`}
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          publicBookingSettings.publicBookingEnabled
                            ? "bg-emerald-500"
                            : "bg-red-500"
                        }`}
                      />
                      {publicBookingSettings.publicBookingEnabled
                        ? "Public Booking Enabled"
                        : "Public Booking Disabled"}
                    </button>
                  </div>

                  <form onSubmit={handleSaveEmbedSettings} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Disabled Notice Title
                      </label>
                      <input
                        type="text"
                        value={disabledTitle}
                        onChange={(e) => setDisabledTitleDraft(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#12458D] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Disabled Notice Message
                      </label>
                      <textarea
                        rows={3}
                        value={disabledMessage}
                        onChange={(e) => setDisabledMessageDraft(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#12458D] focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#12458D] hover:bg-[#0e3670] text-white text-xs font-bold transition"
                      >
                        <Save className="w-3.5 h-3.5" />
                        Save Notice Settings
                      </button>
                      {embedSavedToast && (
                        <span className="text-xs font-semibold text-emerald-700">
                          Saved!
                        </span>
                      )}
                    </div>
                  </form>
                </div>

                {/* Allowed Embed Domains & Iframe Snippet */}
                <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <Code className="w-5 h-5 text-[#12458D]" />
                      Website Embed &amp; Allowed Origins
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Control which external domains can embed{" "}
                      <code>/embed/book</code> via CSP{" "}
                      <code>frame-ancestors</code> and copy the auto-resizing
                      iframe snippet.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      Allowed Embed Domains (e.g. https://www.yourwebsite.co.uk)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={newOriginInput}
                        onChange={(e) => setNewOriginInput(e.target.value)}
                        placeholder="https://www.example.co.uk"
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#12458D] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddOrigin}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Domain
                      </button>
                    </div>

                    {publicBookingSettings.allowedEmbedOrigins.length === 0 ? (
                      <p className="text-xs text-slate-500 italic">
                        No external origins added yet. Only same-origin embeds
                        are permitted by default.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {publicBookingSettings.allowedEmbedOrigins.map(
                          (origin) => (
                            <span
                              key={origin}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-mono text-slate-800"
                            >
                              {origin}
                              <button
                                type="button"
                                onClick={() => handleRemoveOrigin(origin)}
                                className="text-slate-400 hover:text-red-600 transition"
                                title="Remove domain"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </span>
                          )
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700">
                        Secure Auto-Resizing Iframe Snippet
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(embedSnippet);
                          setCopiedSnippet(true);
                          setTimeout(() => setCopiedSnippet(false), 2000);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition"
                      >
                        {copiedSnippet ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedSnippet ? "Copied!" : "Copy Embed Code"}
                      </button>
                    </div>
                    <pre className="p-3.5 rounded-lg bg-slate-950 text-sky-200 text-[11px] font-mono overflow-x-auto leading-relaxed">
                      {embedSnippet}
                    </pre>
                  </div>
                </div>
              </div>
            )}

            {activeSection === "addons" && (
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <Plug className="w-5 h-5 text-[#12458D]" />
                    Power &amp; Loading Add-Ons Manager
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Configure optional extras shown on the public booking form
                    and admin phone booking desk. Prices are pre-VAT (subject to
                    20% UK VAT).
                  </p>
                </div>

                {/* Add New Add-On Form */}
                <form
                  onSubmit={handleAddAddon}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                >
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Add-On Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={newAddonName}
                      onChange={(e) => setNewAddonName(e.target.value)}
                      placeholder="e.g. 25m 16A Extension Cable"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Description (Optional)
                    </label>
                    <input
                      type="text"
                      value={newAddonDesc}
                      onChange={(e) => setNewAddonDesc(e.target.value)}
                      placeholder="Short helper note..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Price (£)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={newAddonPrice}
                      onChange={(e) => setNewAddonPrice(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Billing Type
                    </label>
                    <select
                      value={newAddonBilling}
                      onChange={(e) =>
                        setNewAddonBilling(e.target.value as "flat" | "per_day")
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                    >
                      <option value="flat">Flat Fee</option>
                      <option value="per_day">Per Night</option>
                    </select>
                  </div>
                  <div className="sm:col-span-1">
                    <button
                      type="submit"
                      className="w-full inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-[#12458D] hover:bg-[#0e3670] text-white text-xs font-bold transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add
                    </button>
                  </div>
                </form>

                {/* Existing Add-Ons List */}
                <div className="space-y-2.5">
                  {sortedAddons.map((addon, idx) => (
                    <div
                      key={addon.id}
                      className={`p-3.5 rounded-xl border grid grid-cols-1 md:grid-cols-12 gap-3 items-center ${
                        addon.enabled
                          ? "bg-white border-slate-200"
                          : "bg-slate-50 border-slate-200 opacity-65"
                      }`}
                    >
                      <div className="md:col-span-4 space-y-1">
                        <input
                          type="text"
                          value={addon.name}
                          onChange={(e) =>
                            saveAddon({ ...addon, name: e.target.value })
                          }
                          className="w-full rounded border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-900 focus:border-[#12458D] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={addon.description || ""}
                          onChange={(e) =>
                            saveAddon({
                              ...addon,
                              description: e.target.value || undefined,
                            })
                          }
                          placeholder="Optional description..."
                          className="w-full rounded border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600 focus:border-[#12458D] focus:outline-none"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-[10px] text-slate-400 font-semibold uppercase mb-0.5">
                          Price (£)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={addon.price}
                          onChange={(e) =>
                            saveAddon({
                              ...addon,
                              price: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full rounded border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-900"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-[10px] text-slate-400 font-semibold uppercase mb-0.5">
                          Billing
                        </label>
                        <select
                          value={addon.billingType}
                          onChange={(e) =>
                            saveAddon({
                              ...addon,
                              billingType: e.target.value as "flat" | "per_day",
                            })
                          }
                          className="w-full rounded border border-slate-200 px-2 py-1 text-xs text-slate-800"
                        >
                          <option value="flat">Flat Fee</option>
                          <option value="per_day">Per Night</option>
                        </select>
                      </div>

                      <div className="md:col-span-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            saveAddon({ ...addon, enabled: !addon.enabled })
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                            addon.enabled
                              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                              : "bg-slate-100 border-slate-300 text-slate-600"
                          }`}
                        >
                          {addon.enabled ? "Enabled" : "Disabled"}
                        </button>
                      </div>

                      <div className="md:col-span-2 flex items-center justify-end gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveAddon(idx, -1)}
                          className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                          title="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === sortedAddons.length - 1}
                          onClick={() => handleMoveAddon(idx, 1)}
                          className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                          title="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteAddon(addon.id)}
                          className="p-1.5 rounded border border-red-200 text-red-600 hover:bg-red-50"
                          title="Delete add-on"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeSection === "questionnaire" && (
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                    <ClipboardList className="w-5 h-5 text-[#12458D]" />
                    Section 5 Site &amp; Access Questionnaire Builder
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Customise the site access, ground surface, and delivery
                    questions asked on the public booking form.
                  </p>
                </div>

                {/* Add New Question */}
                <form
                  onSubmit={handleAddQuestion}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-6">
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Question Label *
                      </label>
                      <input
                        type="text"
                        required
                        value={newQLabel}
                        onChange={(e) => setNewQLabel(e.target.value)}
                        placeholder="e.g. Is there a height restriction on site?"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Field Type
                      </label>
                      <select
                        value={newQType}
                        onChange={(e) =>
                          setNewQType(e.target.value as SiteQuestion["type"])
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      >
                        <option value="radio">Radio Buttons</option>
                        <option value="select">Dropdown Select</option>
                        <option value="text">Short Text</option>
                        <option value="textarea">Long Textarea</option>
                        <option value="checkbox">Checkbox</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3 flex items-end gap-3">
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 pb-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newQRequired}
                          onChange={(e) => setNewQRequired(e.target.checked)}
                          className="rounded text-[#12458D]"
                        />
                        Required
                      </label>
                      <button
                        type="submit"
                        className="ml-auto inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#12458D] hover:bg-[#0e3670] text-white text-xs font-bold transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Question
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Help Text (Optional)
                      </label>
                      <input
                        type="text"
                        value={newQHelp}
                        onChange={(e) => setNewQHelp(e.target.value)}
                        placeholder="Helpful guidance shown under the question..."
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                      />
                    </div>
                    {(newQType === "radio" || newQType === "select") && (
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Options (comma or newline separated)
                        </label>
                        <input
                          type="text"
                          value={newQOptions}
                          onChange={(e) => setNewQOptions(e.target.value)}
                          placeholder="Yes, No"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900"
                        />
                      </div>
                    )}
                  </div>
                </form>

                {/* Existing Questions List */}
                <div className="space-y-3">
                  {sortedQuestions.map((q, idx) => (
                    <div
                      key={q.id}
                      className={`p-4 rounded-xl border space-y-3 ${
                        q.enabled
                          ? "bg-white border-slate-200"
                          : "bg-slate-50 border-slate-200 opacity-65"
                      }`}
                    >
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                        <div className="md:col-span-5 space-y-1.5">
                          <label className="block text-[10px] font-semibold uppercase text-slate-400">
                            Question Label
                          </label>
                          <input
                            type="text"
                            value={q.label}
                            onChange={(e) =>
                              saveSiteQuestion({ ...q, label: e.target.value })
                            }
                            className="w-full rounded border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-900 focus:border-[#12458D] focus:outline-none"
                          />
                          <input
                            type="text"
                            value={q.helpText || ""}
                            onChange={(e) =>
                              saveSiteQuestion({
                                ...q,
                                helpText: e.target.value || undefined,
                              })
                            }
                            placeholder="Optional help text..."
                            className="w-full rounded border border-slate-200 px-2.5 py-1 text-[11px] text-slate-600 focus:border-[#12458D] focus:outline-none"
                          />
                        </div>

                        <div className="md:col-span-3 space-y-1.5">
                          <label className="block text-[10px] font-semibold uppercase text-slate-400">
                            Type
                          </label>
                          <select
                            value={q.type}
                            onChange={(e) =>
                              saveSiteQuestion({
                                ...q,
                                type: e.target.value as SiteQuestion["type"],
                              })
                            }
                            className="w-full rounded border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900"
                          >
                            <option value="radio">Radio Buttons</option>
                            <option value="select">Dropdown Select</option>
                            <option value="text">Short Text</option>
                            <option value="textarea">Long Textarea</option>
                            <option value="checkbox">Checkbox</option>
                          </select>
                          {(q.type === "radio" || q.type === "select") && (
                            <input
                              type="text"
                              value={(q.options || []).join(", ")}
                              onChange={(e) =>
                                saveSiteQuestion({
                                  ...q,
                                  options: parseOptionsInput(e.target.value),
                                })
                              }
                              placeholder="Comma-separated options"
                              className="w-full rounded border border-slate-200 px-2.5 py-1 text-[11px] text-slate-700"
                            />
                          )}
                        </div>

                        <div className="md:col-span-2 flex flex-col gap-1.5 pt-4">
                          <button
                            type="button"
                            onClick={() =>
                              saveSiteQuestion({ ...q, required: !q.required })
                            }
                            className={`px-2.5 py-1 rounded text-[11px] font-bold border ${
                              q.required
                                ? "bg-amber-50 border-amber-200 text-amber-800"
                                : "bg-slate-100 border-slate-200 text-slate-600"
                            }`}
                          >
                            {q.required ? "Required" : "Optional"}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              saveSiteQuestion({ ...q, enabled: !q.enabled })
                            }
                            className={`px-2.5 py-1 rounded text-[11px] font-bold border ${
                              q.enabled
                                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                                : "bg-slate-100 border-slate-200 text-slate-600"
                            }`}
                          >
                            {q.enabled ? "Enabled" : "Disabled"}
                          </button>
                        </div>

                        <div className="md:col-span-2 flex items-center justify-end gap-1 pt-4">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveQuestion(idx, -1)}
                            className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                            title="Move up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sortedQuestions.length - 1}
                            onClick={() => handleMoveQuestion(idx, 1)}
                            className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                            title="Move down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteSiteQuestion(q.id)}
                            className="p-1.5 rounded border border-red-200 text-red-600 hover:bg-red-50"
                            title="Delete question"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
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
