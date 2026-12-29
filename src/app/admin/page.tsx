"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useFrostByte } from "@/context/FrostByteContext";
import {
  Booking,
  BookingStatus,
  QuoteEnquiry,
  TrailerBlockout,
  TrailerUnit,
  TrailerUnitStatus,
  UnitChillType,
  UnitCustomAttribute,
  UnitDoorLocation,
  UnitDoorSwing,
  UnitImage,
} from "@/types";
import {
  compressImageToDataUrl,
  datesOverlap,
  calculateCategoryNightsPricing,
  getAvailableUnitsForCategory,
  calculateVatForNet,
  getBookingTotalsWithVat,
} from "@/lib/availability";
import {
  hasAdminAccess,
  hasDriverAccess,
  isCustomerUser,
} from "@/lib/roles";
import { BookingDetailModal } from "@/components/BookingDetailModal";
import { CustomerManager } from "@/components/admin/CustomerManager";
import { AdminPhoneBookingModal } from "@/components/AdminPhoneBookingModal";
import { LivePricingSimulatorModal } from "@/components/LivePricingSimulatorModal";
import {
  ApplicationSettingsPanel,
  resolveSettingsSection,
  SettingsSection,
} from "@/components/admin/ApplicationSettingsPanel";
import {
  LayoutDashboard,
  Calendar,
  Boxes,
  Users,
  CheckCircle2,
  XCircle,
  Plus,
  Trash2,
  Wrench,
  Eye,
  ChevronLeft,
  ChevronRight,
  CalendarPlus,
  Search,
  Lock,
  ThermometerSnowflake,
  Snowflake,
  ExternalLink,
  Database,
  LogOut,
  FileSignature,
  AlertCircle,
  AlertTriangle,
  Filter,
  ShieldAlert,
  PhoneCall,
  CreditCard,
  Settings,
  FileText,
  Copy,
  Check,
  Tag,
  Save,
  Calculator,
  Truck,
  Archive,
  ArchiveRestore,
} from "lucide-react";

type AdminTab =
  | "bookings"
  | "quotes"
  | "calendar"
  | "fleet"
  | "customers"
  | "categories"
  | "settings";

const ALL_STATUSES: BookingStatus[] = [
  "Awaiting Deposit & Info",
  "Pending Approval",
  "Confirmed",
  "Allocated",
  "Out for Delivery",
  "Delivered / On Hire",
  "Collection Scheduled",
  "Completed",
  "Cancelled",
  "Change Requested",
];

function getDaysArray(startDateStr: string, count: number): string[] {
  const arr: string[] = [];
  const base = new Date(startDateStr + "T00:00:00");
  for (let i = 0; i < count; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    arr.push(d.toISOString().split("T")[0]);
  }
  return arr;
}

const QUOTE_STATUSES: QuoteEnquiry["status"][] = [
  "New",
  "Followed Up",
  "Discount Offered",
  "Converted",
  "Archived",
];

function QuoteEnquiryCard({
  enquiry,
  categoryMap,
  onSave,
  onDelete,
}: {
  enquiry: QuoteEnquiry;
  categoryMap: Map<string, string>;
  onSave: (q: QuoteEnquiry) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const [followUpNotes, setFollowUpNotes] = useState(
    enquiry.followUpNotes || ""
  );
  const [discountType, setDiscountType] = useState<"fixed" | "percent">(
    enquiry.discountOfferType || "fixed"
  );
  const [discountValue, setDiscountValue] = useState(
    String(enquiry.discountOfferValue ?? 0)
  );
  const [discountNote, setDiscountNote] = useState(
    enquiry.discountOfferNote || ""
  );
  const [copied, setCopied] = useState(false);
  const [savedToast, setSavedToast] = useState(false);

  const handleSaveNotesAndDiscount = async () => {
    const val = Math.max(0, Number(discountValue) || 0);
    const nextStatus =
      val > 0 &&
      (enquiry.status === "New" || enquiry.status === "Followed Up")
        ? "Discount Offered"
        : enquiry.status;
    await onSave({
      ...enquiry,
      status: nextStatus,
      followUpNotes: followUpNotes.trim() || undefined,
      discountOfferType: val > 0 ? discountType : undefined,
      discountOfferValue: val > 0 ? val : undefined,
      discountOfferNote: discountNote.trim() || undefined,
      updatedAt: new Date().toISOString(),
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handleCopyResumeLink = () => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const url = `${origin}/book?quote=${enquiry.id}&token=${enquiry.resumeToken}`;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const statusBadgeClass =
    enquiry.status === "New"
      ? "bg-amber-100 text-amber-900 border-amber-300"
      : enquiry.status === "Discount Offered"
      ? "bg-purple-100 text-purple-900 border-purple-300"
      : enquiry.status === "Converted"
      ? "bg-emerald-100 text-emerald-900 border-emerald-300"
      : enquiry.status === "Archived"
      ? "bg-slate-200 text-slate-600 border-slate-300"
      : "bg-sky-100 text-[#12458D] border-sky-300";

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-slate-900 text-white">
              {enquiry.quoteReference}
            </span>
            <span
              className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${statusBadgeClass}`}
            >
              {enquiry.status}
            </span>
            <span className="text-[11px] text-slate-500">
              Submitted {new Date(enquiry.createdAt).toLocaleString()}
            </span>
          </div>
          <h3 className="text-sm font-bold text-slate-900">
            {enquiry.customerFirstName} {enquiry.customerLastName}
            {enquiry.companyName && (
              <span className="text-[#12458D] font-semibold ml-1.5">
                • {enquiry.companyName}
              </span>
            )}
          </h3>
          <p className="text-xs text-slate-600">
            {enquiry.customerEmail} • {enquiry.customerPhone} •{" "}
            {enquiry.deliveryAddress.city || enquiry.deliveryAddress.postCode}{" "}
            ({enquiry.deliveryAddress.postCode})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={enquiry.status}
            onChange={(e) =>
              onSave({
                ...enquiry,
                status: e.target.value as QuoteEnquiry["status"],
                updatedAt: new Date().toISOString(),
              })
            }
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800"
          >
            {QUOTE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleCopyResumeLink}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#12458D] hover:bg-[#0e3670] text-white text-xs font-bold transition"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copied ? "Copied Link!" : "Copy Resume / Offer Link"}
          </button>

          <button
            type="button"
            onClick={() => onDelete(enquiry.id)}
            title="Delete enquiry"
            className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Hire Details & Quote Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
          <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
            Dates &amp; Event
          </span>
          <p className="font-bold text-slate-900">
            {enquiry.dropOffDate} &rarr; {enquiry.pickUpDate}
          </p>
          {enquiry.eventName && (
            <p className="text-slate-600 mt-0.5">{enquiry.eventName}</p>
          )}
        </div>

        <div className="bg-slate-50 rounded-lg p-3 border border-slate-200">
          <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
            Requested Trailers ({enquiry.requestedTrailers.length})
          </span>
          <ul className="space-y-0.5">
            {enquiry.requestedTrailers.map((tr) => (
              <li key={tr.key} className="font-semibold text-slate-800">
                • {categoryMap.get(tr.categoryId) || tr.categoryId} (
                {tr.storageTemperature})
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-slate-50 rounded-lg p-3 border border-slate-200 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase text-slate-400 block mb-0.5">
              Quoted Total (inc. VAT)
            </span>
            <span className="text-lg font-extrabold text-[#12458D]">
              £{enquiry.totalPrice.toFixed(2)}
            </span>
            <span className="block text-[11px] text-slate-500">
              Deposit: £{enquiry.depositTotal.toFixed(2)} + VAT
            </span>
          </div>
          {enquiry.discountOfferValue ? (
            <span className="px-2 py-1 rounded bg-purple-100 text-purple-900 font-bold text-[11px]">
              Offer:{" "}
              {enquiry.discountOfferType === "percent"
                ? `${enquiry.discountOfferValue}% off`
                : `£${enquiry.discountOfferValue} off`}
            </span>
          ) : null}
        </div>
      </div>

      {/* Follow-Up Notes & Discount Offer Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-1">
        <div className="lg:col-span-5">
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            Follow-Up Notes
          </label>
          <textarea
            rows={2}
            value={followUpNotes}
            onChange={(e) => setFollowUpNotes(e.target.value)}
            placeholder="Call outcome, follow-up reminders..."
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#12458D] focus:outline-none"
          />
        </div>

        <div className="lg:col-span-5 bg-purple-50/50 border border-purple-200/70 rounded-lg p-2.5 space-y-2">
          <span className="text-[11px] font-bold text-purple-900 flex items-center gap-1">
            <Tag className="w-3.5 h-3.5" />
            Custom Discount Offer (Applied on Resume Link)
          </span>
          <div className="grid grid-cols-12 gap-2">
            <select
              value={discountType}
              onChange={(e) =>
                setDiscountType(e.target.value as "fixed" | "percent")
              }
              className="col-span-4 rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
            >
              <option value="fixed">£ Fixed</option>
              <option value="percent">% Percent</option>
            </select>
            <input
              type="number"
              min={0}
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              className="col-span-3 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-900"
            />
            <input
              type="text"
              value={discountNote}
              onChange={(e) => setDiscountNote(e.target.value)}
              placeholder="Offer note (e.g. 10% early bird)"
              className="col-span-5 rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
            />
          </div>
        </div>

        <div className="lg:col-span-2 flex flex-col justify-end gap-1">
          <button
            type="button"
            onClick={handleSaveNotesAndDiscount}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
          >
            <Save className="w-3.5 h-3.5" />
            Save Update
          </button>
          {savedToast && (
            <span className="text-[11px] font-semibold text-emerald-700 text-center">
              Saved!
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const {
    currentUser,
    firestoreConnected,
    categories,
    units,
    bookings,
    blockouts,
    users,
    premiumDates,
    quoteEnquiries,
    vatRate,
    saveBooking,
    deleteBooking,
    saveCategory,
    saveUnit,
    saveBlockout,
    deleteBlockout,
    saveUserProfile,
    deleteUserProfile,
    saveQuoteEnquiry,
    deleteQuoteEnquiry,
    reseedDefaultData,
    switchPreviewUser,
    logout,
  } = useFrostByte();

  const [activeTab, setActiveTab] = useState<AdminTab>(() => {
    if (typeof window === "undefined") return "bookings";
    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (
      tabParam === "fleet" ||
      tabParam === "calendar" ||
      tabParam === "bookings" ||
      tabParam === "quotes" ||
      tabParam === "customers" ||
      tabParam === "categories" ||
      tabParam === "settings"
    ) {
      return tabParam;
    }
    if (tabParam === "users") return "customers";
    return "bookings";
  });
  const [settingsSection, setSettingsSection] =
    useState<SettingsSection>("users");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [quoteStatusFilter, setQuoteStatusFilter] = useState<string>("ALL");
  const [quickFilter, setQuickFilter] = useState<
    "NONE" | "COLLECTION_DUE" | "OVERDUE" | "NEEDS_UNIT"
  >("NONE");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBookingForModal, setSelectedBookingForModal] =
    useState<Booking | null>(null);
  const [showPhoneBookingModal, setShowPhoneBookingModal] = useState(false);
  const [showPricingSimulatorModal, setShowPricingSimulatorModal] =
    useState(false);

  // Pricing Breakdown Simulator state (Categories & Pricing tab)
  const [previewCategoryId, setPreviewCategoryId] = useState<string>(
    "cat-event-small-shelved"
  );
  const [previewDropOffDate, setPreviewDropOffDate] = useState<string>("2026-12-04");
  const [previewPickUpDate, setPreviewPickUpDate] = useState<string>("2026-12-07");

  // Calendar sub-view state
  const [calendarMode, setCalendarMode] = useState<"gantt" | "month">("gantt");
  const [todayIso, setTodayIso] = useState("2025-11-28");
  const [timelineStart, setTimelineStart] = useState("2025-11-26");

  // New Block-Out Modal State
  const [showBlockoutModal, setShowBlockoutModal] = useState(false);
  const [blockUnitId, setBlockUnitId] = useState(units[0]?.id || "");
  const [blockStart, setBlockStart] = useState("2025-11-28");
  const [blockEnd, setBlockEnd] = useState("2025-11-30");
  const [blockReason, setBlockReason] = useState(
    "Scheduled Fridge Servicing & Calibration"
  );

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    const sectionParam = params.get("section");
    queueMicrotask(() => {
      const now = Date.now();
      setTodayIso(new Date(now).toISOString().split("T")[0]);
      setTimelineStart(new Date(now - 2 * 86400000).toISOString().split("T")[0]);
      setBlockStart(new Date(now).toISOString().split("T")[0]);
      setBlockEnd(new Date(now + 2 * 86400000).toISOString().split("T")[0]);
      if (tabParam === "settings") {
        setSettingsSection(resolveSettingsSection(sectionParam));
      } else if (tabParam === "admins") {
        setActiveTab("settings");
        setSettingsSection("users");
      } else if (tabParam === "coverage") {
        setActiveTab("settings");
        setSettingsSection("coverage");
      }
    });
  }, []);

  // New Physical Unit Modal State
  const [showAddUnitModal, setShowAddUnitModal] = useState(false);
  const [newUnitCode, setNewUnitCode] = useState("FB-501");
  const [newUnitName, setNewUnitName] = useState("CoolHire Arctic Series #5");
  const [newUnitCategoryId, setNewUnitCategoryId] = useState(
    categories[0]?.id || ""
  );
  const [newUnitReg, setNewUnitReg] = useState("FB26 CHL");
  const [newUnitSerial, setNewUnitSerial] = useState("CH-2026-501");
  const [newUnitLength, setNewUnitLength] = useState("2.5m");
  const [newUnitWidth, setNewUnitWidth] = useState("1.55m");
  const [newUnitHeight, setNewUnitHeight] = useState("1.95m");
  const [newUnitShelving, setNewUnitShelving] = useState(true);
  const [newUnitShelvingNotes, setNewUnitShelvingNotes] = useState("");
  const [newUnitPowerCable, setNewUnitPowerCable] = useState(
    "13A UK Plug / 16A C-Form (20m lead)"
  );
  const [newUnitChillTypes, setNewUnitChillTypes] = useState<UnitChillType[]>([
    "Drinks",
    "Food",
  ]);
  const [newUnitDoorLocation, setNewUnitDoorLocation] =
    useState<UnitDoorLocation>("Rear");
  const [newUnitDoorOpensOn, setNewUnitDoorOpensOn] =
    useState<UnitDoorSwing>("Right");
  const [newUnitCustomAttrs, setNewUnitCustomAttrs] = useState<
    UnitCustomAttribute[]
  >([]);
  const [newAttrLabel, setNewAttrLabel] = useState("");
  const [newAttrValue, setNewAttrValue] = useState("");
  const [newUnitImages, setNewUnitImages] = useState<UnitImage[]>([]);
  const [unitToRetire, setUnitToRetire] = useState<TrailerUnit | null>(null);

  const drivers = useMemo(
    () => users.filter((u) => hasDriverAccess(u)),
    [users]
  );

  const customers = useMemo(
    () => users.filter((u) => isCustomerUser(u)),
    [users]
  );

  // KPI metrics
  const kpis = useMemo(() => {
    const pending = bookings.filter(
      (b) => b.status === "Pending Approval" || b.status === "Change Requested"
    ).length;
    const activeHires = bookings.filter(
      (b) =>
        b.status === "Confirmed" ||
        b.status === "Allocated" ||
        b.status === "Out for Delivery" ||
        b.status === "Delivered / On Hire"
    ).length;
    const availableFleet = units.filter((u) => u.status === "Available").length;
    const totalRevenue = bookings
      .filter((b) => b.status !== "Cancelled")
      .reduce((acc, b) => acc + getBookingTotalsWithVat(b, vatRate).totalPrice, 0);

    return { pending, activeHires, availableFleet, totalRevenue };
  }, [bookings, units, vatRate]);

  const getCollectionUrgency = (bk: Booking) => {
    if (
      bk.status === "Completed" ||
      bk.status === "Cancelled" ||
      bk.collectionProof ||
      !bk.pickUpDate
    ) {
      return { isOverdue: false, isDueSoon: false, diffDays: null as number | null };
    }
    const pickUpMs = new Date(bk.pickUpDate + "T00:00:00").getTime();
    const todayMs = new Date(todayIso + "T00:00:00").getTime();
    const diffDays = Math.round((pickUpMs - todayMs) / 86400000);
    return {
      isOverdue: diffDays < 0,
      isDueSoon: diffDays >= 0 && diffDays <= 2,
      diffDays,
    };
  };

  const alertBuckets = useMemo(() => {
    const overdue: Booking[] = [];
    const collectionDue: Booking[] = [];
    const needsUnit: Booking[] = [];

    for (const bk of bookings) {
      if (bk.status === "Completed" || bk.status === "Cancelled") continue;
      if (bk.trailers.some((t) => !t.allocatedUnitId)) {
        needsUnit.push(bk);
      }
      if (!bk.collectionProof && bk.pickUpDate) {
        const pickUpMs = new Date(bk.pickUpDate + "T00:00:00").getTime();
        const todayMs = new Date(todayIso + "T00:00:00").getTime();
        const diffDays = Math.round((pickUpMs - todayMs) / 86400000);
        if (diffDays < 0) {
          overdue.push(bk);
        } else if (diffDays >= 0 && diffDays <= 2) {
          collectionDue.push(bk);
        }
      }
    }
    return { overdue, collectionDue, needsUnit };
  }, [bookings, todayIso]);

  // Filtered bookings list
  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (statusFilter !== "ALL" && b.status !== statusFilter) return false;
      if (quickFilter === "OVERDUE") {
        if (
          b.status === "Completed" ||
          b.status === "Cancelled" ||
          b.collectionProof ||
          !b.pickUpDate ||
          b.pickUpDate >= todayIso
        ) {
          return false;
        }
      } else if (quickFilter === "COLLECTION_DUE") {
        if (
          b.status === "Completed" ||
          b.status === "Cancelled" ||
          b.collectionProof ||
          !b.pickUpDate
        ) {
          return false;
        }
        const pickUpMs = new Date(b.pickUpDate + "T00:00:00").getTime();
        const todayMs = new Date(todayIso + "T00:00:00").getTime();
        const diffDays = Math.round((pickUpMs - todayMs) / 86400000);
        if (diffDays < 0 || diffDays > 2) return false;
      } else if (quickFilter === "NEEDS_UNIT") {
        if (
          b.status === "Completed" ||
          b.status === "Cancelled" ||
          !b.trailers.some((t) => !t.allocatedUnitId)
        ) {
          return false;
        }
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchRef = b.bookingReference.toLowerCase().includes(q);
        const matchName = `${b.customerFirstName} ${b.customerLastName}`
          .toLowerCase()
          .includes(q);
        const matchCompany = (b.companyName || "").toLowerCase().includes(q);
        const matchEvent = (b.eventName || "").toLowerCase().includes(q);
        const matchPost = b.deliveryAddress.postCode.toLowerCase().includes(q);
        return (
          matchRef || matchName || matchCompany || matchEvent || matchPost
        );
      }
      return true;
    });
  }, [bookings, statusFilter, quickFilter, todayIso, searchQuery]);

  // Quick Approve Booking
  const handleApproveBooking = async (bk: Booking) => {
    const nextStatus: BookingStatus = bk.deliveryDriverId
      ? "Allocated"
      : "Confirmed";
    await saveBooking({
      ...bk,
      status: nextStatus,
    });
  };

  // Admin Manual Deposit Paid Override (e.g. Bank Transfer / BACS)
  const handleMarkDepositPaid = async (bk: Booking) => {
    const nextStatus: BookingStatus =
      bk.status === "Awaiting Deposit & Info" && bk.questionnaireCompleted
        ? "Pending Approval"
        : bk.status;
    await saveBooking({
      ...bk,
      depositPaid: true,
      depositPaidAt: new Date().toISOString(),
      depositPaymentMethod: "Bank Transfer (Admin)",
      status: nextStatus,
    });
  };

  // Update Driver Assignment (Delivery Driver defaults Collection Driver as well if Collection Driver wasn't set)
  const handleAssignDeliveryDriver = async (
    bk: Booking,
    driverId: string,
    itemId?: string
  ) => {
    const drv = drivers.find((d) => d.uid === driverId);
    const driverName = drv ? `${drv.firstName} ${drv.lastName}` : null;

    const updatedTrailers = bk.trailers.map((t) => {
      if (itemId && t.itemId !== itemId) return t;
      const fallbackColId =
        t.collectionDriverId ||
        (!itemId ? bk.collectionDriverId : undefined) ||
        driverId ||
        null;
      const fallbackColDrv = drivers.find((d) => d.uid === fallbackColId);
      const fallbackColName = fallbackColDrv
        ? `${fallbackColDrv.firstName} ${fallbackColDrv.lastName}`
        : null;
      return {
        ...t,
        deliveryDriverId: driverId || null,
        deliveryDriverName: driverName,
        collectionDriverId: t.collectionDriverId || fallbackColId,
        collectionDriverName: t.collectionDriverName || fallbackColName,
      };
    });

    const firstDel =
      updatedTrailers.find((t) => t.deliveryDriverId) || updatedTrailers[0];
    const firstCol =
      updatedTrailers.find((t) => t.collectionDriverId) || updatedTrailers[0];

    const nextStatus: BookingStatus =
      driverId &&
      (bk.status === "Pending Approval" || bk.status === "Confirmed")
        ? "Allocated"
        : bk.status;

    await saveBooking({
      ...bk,
      deliveryDriverId: itemId
        ? firstDel?.deliveryDriverId ?? null
        : driverId || null,
      deliveryDriverName: itemId
        ? firstDel?.deliveryDriverName ?? null
        : driverName,
      collectionDriverId: itemId
        ? firstCol?.collectionDriverId ?? null
        : firstCol?.collectionDriverId ?? bk.collectionDriverId ?? driverId ?? null,
      collectionDriverName: itemId
        ? firstCol?.collectionDriverName ?? null
        : firstCol?.collectionDriverName ?? bk.collectionDriverName ?? driverName,
      trailers: updatedTrailers,
      status: nextStatus,
    });
  };

  const handleAssignCollectionDriver = async (
    bk: Booking,
    driverId: string,
    itemId?: string
  ) => {
    const drv = drivers.find((d) => d.uid === driverId);
    const driverName = drv ? `${drv.firstName} ${drv.lastName}` : null;
    const updatedTrailers = bk.trailers.map((t) =>
      !itemId || t.itemId === itemId
        ? {
            ...t,
            collectionDriverId: driverId || null,
            collectionDriverName: driverName,
          }
        : t
    );
    const firstCol =
      updatedTrailers.find((t) => t.collectionDriverId) || updatedTrailers[0];
    await saveBooking({
      ...bk,
      collectionDriverId: itemId
        ? firstCol?.collectionDriverId ?? null
        : driverId || null,
      collectionDriverName: itemId
        ? firstCol?.collectionDriverName ?? null
        : driverName,
      trailers: updatedTrailers,
    });
  };

  // Swap allocated physical unit on a booking item
  const handleSwapAllocatedUnit = async (
    bk: Booking,
    itemId: string,
    newUnitId: string
  ) => {
    const chosenUnit = units.find((u) => u.id === newUnitId);
    const updatedTrailers = bk.trailers.map((t) =>
      t.itemId === itemId
        ? {
            ...t,
            allocatedUnitId: chosenUnit?.id || null,
            allocatedUnitCode: chosenUnit?.unitCode || null,
          }
        : t
    );
    await saveBooking({
      ...bk,
      trailers: updatedTrailers,
    });
  };

  const handleCreateBlockout = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetUnit = units.find((u) => u.id === blockUnitId) || units[0];
    if (!targetUnit) return;

    const newBlock: TrailerBlockout = {
      id: `block-${Date.now()}`,
      unitId: targetUnit.id,
      unitCode: targetUnit.unitCode,
      categoryId: targetUnit.categoryId,
      startDate: blockStart,
      endDate: blockEnd,
      reason: blockReason.trim() || "Manual Admin Block-Out",
      createdBy: currentUser?.email || "dankershaw4@gmail.com",
      createdAt: new Date().toISOString(),
    };
    await saveBlockout(newBlock);
    setShowBlockoutModal(false);
  };

  const handleCreateUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cat =
      categories.find((c) => c.id === newUnitCategoryId) || categories[0];
    if (!cat) return;

    const unit: TrailerUnit = {
      id: `unit-${Date.now()}`,
      unitCode: newUnitCode.trim().toUpperCase(),
      categoryId: cat.id,
      categoryName: cat.name,
      name: newUnitName.trim(),
      serialNumber: newUnitSerial.trim(),
      registrationPlate: newUnitReg.trim().toUpperCase(),
      status: "Available",
      currentTempSetting: "+3 / +5c – Food",
      lastServicedDate: new Date().toISOString().split("T")[0],
      length: newUnitLength.trim() || undefined,
      width: newUnitWidth.trim() || undefined,
      height: newUnitHeight.trim() || undefined,
      shelvingAddon: newUnitShelving,
      shelvingNotes: newUnitShelvingNotes.trim() || undefined,
      powerCable: newUnitPowerCable.trim() || undefined,
      chillTypes: newUnitChillTypes,
      doorLocation: newUnitDoorLocation,
      doorOpensOn: newUnitDoorOpensOn,
      customAttributes: newUnitCustomAttrs,
      images: newUnitImages,
    };
    await saveUnit(unit);
    setShowAddUnitModal(false);
    setNewUnitCustomAttrs([]);
    setNewUnitImages([]);
    setNewAttrLabel("");
    setNewAttrValue("");
  };

  const timelineDays = useMemo(
    () => getDaysArray(timelineStart, 14),
    [timelineStart]
  );

  const shiftTimeline = (offsetDays: number) => {
    const d = new Date(timelineStart + "T00:00:00");
    d.setDate(d.getDate() + offsetDays);
    setTimelineStart(d.toISOString().split("T")[0]);
  };

  const handleSwitchPortal = (uid: string, path: string) => {
    const found = users.find((u) => u.uid === uid);
    if (found) switchPreviewUser(found);
    router.push(path);
  };

  if (currentUser && !hasAdminAccess(currentUser)) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm max-w-md w-full p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            Admin Panel Access Required
          </h1>
          <p className="text-sm text-slate-600">
            Your account ({currentUser.email}) does not currently have Admin
            Panel access. An administrator can grant Admin access in Application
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

  return (
    <div className="min-h-screen flex bg-slate-100 text-slate-900">
      {/* LEFT ENTERPRISE SIDEBAR */}
      <aside className="w-64 bg-slate-950 text-slate-300 flex flex-col justify-between shrink-0 border-r border-slate-800">
        <div>
          {/* Brand Header */}
          <div className="h-14 px-4 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded bg-sky-500 text-slate-950 flex items-center justify-center font-bold">
                <Snowflake className="w-4 h-4" />
              </div>
              <div>
                <span className="text-sm font-bold text-white tracking-tight">
                  FROSTBYTE
                </span>
                <span className="ml-1.5 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-800 text-sky-400 border border-slate-700">
                  ADMIN
                </span>
              </div>
            </div>
          </div>

          {/* System Status Strip */}
          <div className="px-4 py-2.5 bg-slate-900/90 border-b border-slate-800 text-[11px] flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-slate-400">
              <Database className="w-3.5 h-3.5 text-sky-400" />
              Database Connection
            </span>
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                firestoreConnected ? "text-emerald-400" : "text-amber-400"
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

          {/* Primary Navigation */}
          <div className="p-3 space-y-1">
            <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Operations & Dispatch
            </p>
            <button
              id="admin-tab-bookings"
              type="button"
              onClick={() => setActiveTab("bookings")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === "bookings"
                  ? "bg-sky-500/15 text-sky-400 border border-sky-500/30"
                  : "text-slate-300 hover:bg-slate-900 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <LayoutDashboard className="w-4 h-4" />
                Bookings
              </span>
              {kpis.pending > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-extrabold text-[10px]">
                  {kpis.pending}
                </span>
              )}
            </button>

            <button
              id="admin-tab-quotes"
              type="button"
              onClick={() => setActiveTab("quotes")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === "quotes"
                  ? "bg-sky-500/15 text-sky-400 border border-sky-500/30"
                  : "text-slate-300 hover:bg-slate-900 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <FileText className="w-4 h-4" />
                Quotes &amp; Enquiries
              </span>
              {quoteEnquiries.filter((q) => q.status === "New").length > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-purple-400 text-slate-950 font-extrabold text-[10px]">
                  {quoteEnquiries.filter((q) => q.status === "New").length}
                </span>
              )}
            </button>

            <button
              id="admin-tab-calendar"
              type="button"
              onClick={() => setActiveTab("calendar")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === "calendar"
                  ? "bg-sky-500/15 text-sky-400 border border-sky-500/30"
                  : "text-slate-300 hover:bg-slate-900 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Calendar className="w-4 h-4" />
                Gantt & Schedule
              </span>
            </button>

            <p className="px-2.5 pt-4 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Inventory & Directory
            </p>
            <button
              id="admin-tab-fleet"
              type="button"
              onClick={() => setActiveTab("fleet")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === "fleet"
                  ? "bg-sky-500/15 text-sky-400 border border-sky-500/30"
                  : "text-slate-300 hover:bg-slate-900 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Boxes className="w-4 h-4" />
                Fleet Stock & Units
              </span>
              <span className="text-[11px] text-slate-500 font-mono">
                {units.length}
              </span>
            </button>

            <button
              id="admin-tab-categories"
              type="button"
              onClick={() => setActiveTab("categories")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === "categories"
                  ? "bg-sky-500/15 text-sky-400 border border-sky-500/30"
                  : "text-slate-300 hover:bg-slate-900 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <ThermometerSnowflake className="w-4 h-4" />
                Pricing & Categories
              </span>
              <span className="text-[11px] text-slate-500 font-mono">
                {categories.length}
              </span>
            </button>

            <button
              id="admin-tab-customers"
              type="button"
              onClick={() => setActiveTab("customers")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === "customers"
                  ? "bg-sky-500/15 text-sky-400 border border-sky-500/30"
                  : "text-slate-300 hover:bg-slate-900 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Users className="w-4 h-4" />
                Customer Management
              </span>
              <span className="text-[11px] text-slate-500 font-mono">
                {customers.length}
              </span>
            </button>

            <p className="px-2.5 pt-4 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              System &amp; Configuration
            </p>
            <button
              id="admin-nav-settings"
              type="button"
              onClick={() => setActiveTab("settings")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === "settings"
                  ? "bg-sky-500/15 text-sky-400 border border-sky-500/30"
                  : "text-slate-300 hover:bg-slate-900 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Settings className="w-4 h-4" />
                Application Settings
              </span>
            </button>

            <p className="px-2.5 pt-4 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Quick Actions
            </p>
            <button
              type="button"
              onClick={() => setShowPhoneBookingModal(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-bold text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/20 transition"
            >
              <PhoneCall className="w-4 h-4" />
              New Phone Booking
            </button>
            <button
              type="button"
              onClick={() => setShowPricingSimulatorModal(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-indigo-300 hover:bg-slate-900 transition"
            >
              <Calculator className="w-4 h-4" />
              Live Pricing Simulator
            </button>
            <button
              type="button"
              onClick={() => setShowBlockoutModal(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-amber-300 hover:bg-slate-900 transition"
            >
              <Lock className="w-4 h-4" />
              Block Book Trailer Dates
            </button>
          </div>
        </div>

        {/* Bottom Public Site Link & Admin Profile */}
        <div className="p-3 border-t border-slate-800 space-y-2 bg-slate-900/50">
          <div className="flex items-center gap-1.5">
            <Link
              href="/book"
              className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold transition truncate"
            >
              Public Booking Page
              <ExternalLink className="w-3 h-3 shrink-0" />
            </Link>
            {hasDriverAccess(currentUser) && (
              <Link
                href="/driver"
                className="flex items-center justify-center gap-1 px-2 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 text-[11px] font-semibold transition shrink-0"
              >
                <Truck className="w-3 h-3" />
                Driver Panel
              </Link>
            )}
          </div>

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2.5 min-w-0">
              {(currentUser as { photoURL?: string } | null)?.photoURL ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={(currentUser as { photoURL?: string }).photoURL}
                  alt={`${currentUser?.firstName || "User"} avatar`}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover border border-slate-700 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-sky-500/20 border border-sky-500/40 text-sky-300 flex items-center justify-center text-xs font-bold shrink-0">
                  {(currentUser?.firstName?.[0] || "D").toUpperCase()}
                  {(currentUser?.lastName?.[0] || "K").toUpperCase()}
                </div>
              )}
              <div className="truncate">
                <p className="text-xs font-bold text-white truncate">
                  {currentUser?.firstName || "Dan"}{" "}
                  {currentUser?.lastName || "Kershaw"}
                </p>
                <p className="text-[10px] text-slate-400 truncate">
                  {currentUser?.email || "dankershaw4@gmail.com"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                logout();
                router.push("/login");
              }}
              title="Sign Out"
              className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-red-400 transition shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN ADMIN WORKSPACE */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Command Header */}
        <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-4">
            <h1 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              {activeTab === "bookings" && "Bookings Control & Driver Dispatch"}
              {activeTab === "quotes" && "Quote Enquiries & Follow-Up Desk"}
              {activeTab === "calendar" &&
                "Fleet Resource Gantt & Schedule Calendar"}
              {activeTab === "fleet" &&
                "Physical Trailer Stock & Maintenance Block-Outs"}
              {activeTab === "categories" &&
                "CoolHire Trailer Categories & Tiered Pricing"}
              {activeTab === "customers" &&
                "Customer Management & Account Dossiers"}
              {activeTab === "settings" &&
                "Application Settings & Global Configuration"}
            </h1>

            {/* Compact Inline KPI Pills */}
            <div className="hidden xl:flex items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
                Pending Action: <strong>{kpis.pending}</strong>
              </span>
              <span className="px-2.5 py-1 rounded bg-sky-50 border border-sky-200 text-[#12458D] font-semibold">
                Active Hires: <strong>{kpis.activeHires}</strong>
              </span>
              <span className="px-2.5 py-1 rounded bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold">
                Units Available:{" "}
                <strong>
                  {kpis.availableFleet}/{units.length}
                </strong>
              </span>
              <span className="px-2.5 py-1 rounded bg-slate-100 border border-slate-200 text-slate-800 font-semibold">
                Ledger: <strong>£{kpis.totalRevenue.toFixed(2)}</strong>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPhoneBookingModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-2xs"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              New Phone Booking
            </button>
            <button
              type="button"
              onClick={() => setShowPricingSimulatorModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-bold transition"
            >
              <Calculator className="w-3.5 h-3.5" />
              Live Pricing Simulator
            </button>
            <Link
              href="/book"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#12458D] hover:bg-[#0e3670] text-white text-xs font-bold transition"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              Self-Service Form
            </Link>
            <button
              type="button"
              onClick={() => setShowBlockoutModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold transition"
            >
              <Lock className="w-3.5 h-3.5 text-amber-600" />
              Block Dates
            </button>
          </div>
        </header>

        {/* Workspace Body */}
        <div className="p-6 flex-1 overflow-y-auto space-y-4">
          {/* VIEW 1: HIGH-DENSITY BOOKINGS & DISPATCH DATA GRID */}
          {activeTab === "bookings" && (
            <div className="space-y-3">
              {/* Admin Alert Banner for Overdue Collections, Due Collections, and Unallocated Units */}
              {(alertBuckets.overdue.length > 0 ||
                alertBuckets.collectionDue.length > 0 ||
                alertBuckets.needsUnit.length > 0) && (
                <div
                  className={`rounded-lg border p-3.5 shadow-2xs space-y-2.5 ${
                    alertBuckets.overdue.length > 0
                      ? "bg-red-50/90 border-red-300"
                      : "bg-amber-50/90 border-amber-300"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle
                        className={`w-4 h-4 shrink-0 ${
                          alertBuckets.overdue.length > 0
                            ? "text-red-600"
                            : "text-amber-600"
                        }`}
                      />
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                        Dispatch &amp; Collection Alerts
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setQuickFilter((prev) =>
                            prev === "OVERDUE" ? "NONE" : "OVERDUE"
                          )
                        }
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                          quickFilter === "OVERDUE"
                            ? "bg-red-600 text-white border-red-700"
                            : "bg-white text-red-700 border-red-300 hover:bg-red-100"
                        }`}
                      >
                        Overdue ({alertBuckets.overdue.length})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setQuickFilter((prev) =>
                            prev === "COLLECTION_DUE" ? "NONE" : "COLLECTION_DUE"
                          )
                        }
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                          quickFilter === "COLLECTION_DUE"
                            ? "bg-amber-600 text-white border-amber-700"
                            : "bg-white text-amber-800 border-amber-300 hover:bg-amber-100"
                        }`}
                      >
                        Collection Due ({alertBuckets.collectionDue.length})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setQuickFilter((prev) =>
                            prev === "NEEDS_UNIT" ? "NONE" : "NEEDS_UNIT"
                          )
                        }
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                          quickFilter === "NEEDS_UNIT"
                            ? "bg-[#12458D] text-white border-[#12458D]"
                            : "bg-white text-[#12458D] border-sky-300 hover:bg-sky-100"
                        }`}
                      >
                        Needs Unit ({alertBuckets.needsUnit.length})
                      </button>
                      {quickFilter !== "NONE" && (
                        <button
                          type="button"
                          onClick={() => setQuickFilter("NONE")}
                          className="px-2 py-1 rounded text-[11px] font-semibold text-slate-600 hover:text-slate-900 underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {alertBuckets.overdue.map((bk) => (
                      <button
                        key={`ov-${bk.id}`}
                        type="button"
                        onClick={() => setSelectedBookingForModal(bk)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white font-mono font-bold transition"
                      >
                        {bk.bookingReference}
                        <span className="font-sans font-semibold text-red-100">
                          · Overdue ({bk.pickUpDate})
                        </span>
                      </button>
                    ))}
                    {alertBuckets.collectionDue.map((bk) => (
                      <button
                        key={`due-${bk.id}`}
                        type="button"
                        onClick={() => setSelectedBookingForModal(bk)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 font-mono font-bold transition"
                      >
                        {bk.bookingReference}
                        <span className="font-sans font-semibold">
                          · Collect {bk.pickUpDate === todayIso ? "Today" : bk.pickUpDate}
                        </span>
                      </button>
                    ))}
                    {alertBuckets.needsUnit.map((bk) => (
                      <button
                        key={`nu-${bk.id}`}
                        type="button"
                        onClick={() => setSelectedBookingForModal(bk)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white hover:bg-sky-50 text-[#12458D] border border-sky-300 font-mono font-bold transition"
                      >
                        {bk.bookingReference}
                        <span className="font-sans font-semibold">
                          · Needs Unit
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
                {/* Table Filter Toolbar */}
                <div className="p-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="relative w-80">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter ref, customer, postcode, event..."
                      className="w-full rounded border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:border-[#12458D] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    <Filter className="w-3.5 h-3.5 text-slate-400 mr-1" />
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter("ALL");
                        setQuickFilter("NONE");
                      }}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold transition ${
                        statusFilter === "ALL" && quickFilter === "NONE"
                          ? "bg-slate-900 text-white"
                          : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      All ({bookings.length})
                    </button>
                    {ALL_STATUSES.map((st) => {
                      const count = bookings.filter(
                        (b) => b.status === st
                      ).length;
                      if (count === 0 && st !== "Pending Approval") return null;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setStatusFilter(st)}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold transition ${
                            statusFilter === st
                              ? "bg-[#12458D] text-white"
                              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {st} ({count})
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tabular Bookings Control Grid */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100/90 text-slate-600 border-b border-slate-200 uppercase text-[10px] tracking-wider">
                        <th className="py-2.5 px-3 font-bold">Ref & Status</th>
                        <th className="py-2.5 px-3 font-bold">
                          Customer & Event
                        </th>
                        <th className="py-2.5 px-3 font-bold">
                          Drop Off / Collection
                        </th>
                        <th className="py-2.5 px-3 font-bold">
                          Site & Conditions
                        </th>
                        <th className="py-2.5 px-3 font-bold">
                          Allocated Physical Unit(s)
                        </th>
                        <th className="py-2.5 px-3 font-bold">
                          Driver Dispatch (Del / Col)
                        </th>
                        <th className="py-2.5 px-3 font-bold text-right">
                          Total & POD
                        </th>
                        <th className="py-2.5 px-3 font-bold text-right">
                          Controls
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredBookings.map((bk) => {
                        const { isOverdue, isDueSoon, diffDays } =
                          getCollectionUrgency(bk);
                        const rowHighlightClass = isOverdue
                          ? "bg-red-50/70 border-l-4 border-l-red-500"
                          : isDueSoon
                          ? diffDays === 0
                            ? "bg-amber-50/70 border-l-4 border-l-amber-500"
                            : "bg-sky-50/60 border-l-4 border-l-sky-400"
                          : bk.status === "Pending Approval" ||
                            bk.status === "Change Requested"
                          ? "bg-amber-50/30"
                          : "";

                        return (
                          <tr
                            key={bk.id}
                            className={`hover:bg-slate-50/90 align-top ${rowHighlightClass}`}
                          >
                            {/* Col 1: Ref & Status Dropdown */}
                            <td className="py-3 px-3 whitespace-nowrap space-y-1.5">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedBookingForModal(bk)}
                                  title="Open booking details"
                                  className="font-mono font-bold text-slate-900 bg-slate-100 hover:bg-sky-50 hover:text-[#12458D] hover:border-sky-300 border border-slate-300 px-1.5 py-0.5 rounded transition cursor-pointer"
                                >
                                  {bk.bookingReference}
                                </button>
                                {(bk.status === "Pending Approval" ||
                                  bk.status === "Awaiting Deposit & Info") && (
                                  <button
                                    type="button"
                                    onClick={() => handleApproveBooking(bk)}
                                    title={
                                      bk.status === "Awaiting Deposit & Info"
                                        ? "Approve Early (Override Deposit/Info Gate)"
                                        : "One-Click Approve Booking"
                                    }
                                    className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] flex items-center gap-1"
                                  >
                                    <CheckCircle2 className="w-3 h-3" />
                                    {bk.status === "Awaiting Deposit & Info"
                                      ? "Approve Early"
                                      : "Approve"}
                                  </button>
                                )}
                              </div>
                              <select
                                aria-label="Status"
                                value={bk.status}
                                onChange={(e) =>
                                  saveBooking({
                                    ...bk,
                                    status: e.target.value as BookingStatus,
                                  })
                                }
                                className={`w-full rounded border px-2 py-1 text-[11px] font-bold ${
                                  bk.status === "Awaiting Deposit & Info"
                                    ? "bg-orange-100 text-orange-950 border-orange-300"
                                    : bk.status === "Pending Approval"
                                    ? "bg-amber-100 text-amber-950 border-amber-300"
                                    : bk.status === "Completed"
                                    ? "bg-slate-100 text-slate-700 border-slate-300"
                                    : bk.status === "Cancelled"
                                    ? "bg-red-50 text-red-800 border-red-200"
                                    : "bg-sky-50 text-[#12458D] border-sky-200"
                                }`}
                              >
                                {ALL_STATUSES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>

                              {(bk.createdByAdmin ||
                                bk.status === "Awaiting Deposit & Info" ||
                                bk.depositAmount !== undefined) && (
                                <div className="space-y-1 pt-0.5">
                                  <div className="flex flex-wrap gap-1 text-[10px]">
                                    <span
                                      className={`px-1.5 py-0.5 rounded font-bold ${
                                        bk.depositPaid
                                          ? "bg-emerald-100 text-emerald-800"
                                          : "bg-red-100 text-red-800"
                                      }`}
                                    >
                                      {bk.depositPaid
                                        ? `Deposit Paid (£${(
                                            bk.depositAmount || 100
                                          ).toFixed(0)})`
                                        : `Deposit Due (£${(
                                            bk.depositAmount || 100
                                          ).toFixed(0)})`}
                                    </span>
                                    <span
                                      className={`px-1.5 py-0.5 rounded font-bold ${
                                        bk.questionnaireCompleted
                                          ? "bg-emerald-100 text-emerald-800"
                                          : "bg-amber-100 text-amber-800"
                                      }`}
                                    >
                                      {bk.questionnaireCompleted
                                        ? "Info Done"
                                        : "Info Pending"}
                                    </span>
                                  </div>
                                  {!bk.depositPaid && (
                                    <button
                                      type="button"
                                      onClick={() => handleMarkDepositPaid(bk)}
                                      className="w-full inline-flex items-center justify-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-900 text-white text-[10px] font-bold transition"
                                    >
                                      <CreditCard className="w-3 h-3" />
                                      Mark Deposit Paid (BACS)
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>

                            {/* Col 2: Customer & Event */}
                            <td className="py-3 px-3">
                              <div className="font-bold text-slate-900">
                                {bk.customerFirstName} {bk.customerLastName}
                              </div>
                              {bk.companyName && (
                                <div className="text-[11px] font-semibold text-[#12458D]">
                                  {bk.companyName}
                                </div>
                              )}
                              <div className="text-[11px] text-slate-500">
                                {bk.customerPhone}
                              </div>
                              {bk.eventName && (
                                <div className="mt-1 inline-block px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                                  {bk.eventName}
                                </div>
                              )}
                              {bk.customerChangeRequestNote && (
                                <div className="mt-1 p-1.5 rounded bg-purple-100 text-purple-900 text-[10px] font-semibold flex items-center gap-1">
                                  <AlertCircle className="w-3 h-3 shrink-0" />
                                  {bk.customerChangeRequestNote}
                                </div>
                              )}
                            </td>

                            {/* Col 3: Dates */}
                            <td className="py-3 px-3 whitespace-nowrap">
                              <div className="font-semibold text-slate-900">
                                <span className="text-emerald-700 font-bold">
                                  Drop Off:
                                </span>{" "}
                                {bk.dropOffDate}
                              </div>
                              <div className="font-semibold text-slate-900">
                                <span className="text-indigo-700 font-bold">
                                  Collection:
                                </span>{" "}
                                {bk.pickUpDate}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {bk.hireDays}{" "}
                                {bk.hireDays === 1 ? "night" : "nights"}
                              </div>
                              {isOverdue && (
                                <span className="mt-1 inline-block px-1.5 py-0.5 rounded bg-red-600 text-white text-[10px] font-extrabold tracking-wide">
                                  OVERDUE COLLECTION
                                </span>
                              )}
                              {isDueSoon && (
                                <span
                                  className={`mt-1 inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    diffDays === 0
                                      ? "bg-amber-500 text-slate-950"
                                      : "bg-sky-100 text-sky-900 border border-sky-300"
                                  }`}
                                >
                                  {diffDays === 0
                                    ? "Collect Today"
                                    : "Collect Soon"}
                                </span>
                              )}
                            </td>

                            {/* Col 4: Delivery Postcode & Site Assessment */}
                            <td className="py-3 px-3">
                              <div className="font-bold text-slate-900">
                                {bk.deliveryAddress.city},{" "}
                                <span className="font-mono bg-slate-100 px-1 rounded">
                                  {bk.deliveryAddress.postCode}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 truncate max-w-[170px]">
                                {bk.deliveryAddress.street1}
                              </div>
                              <div className="text-[10px] text-slate-500 mt-1">
                                {bk.locationAccess} • {bk.surfaceType} (
                                {bk.surfaceLevel})
                              </div>
                            </td>

                            {/* Col 5: Physical Trailer Unit Allocation */}
                            <td className="py-3 px-3 space-y-1.5 min-w-[215px]">
                              {bk.trailers.map((tr) => {
                                const availableUnits =
                                  getAvailableUnitsForCategory(
                                    tr.categoryId,
                                    bk.dropOffDate,
                                    bk.pickUpDate,
                                    units,
                                    bookings,
                                    blockouts,
                                    bk.id
                                  );
                                const availableIds = new Set(
                                  availableUnits.map((u) => u.id)
                                );
                                const otherUnits = units.filter(
                                  (u) =>
                                    u.categoryId === tr.categoryId &&
                                    !availableIds.has(u.id)
                                );
                                const needsUnit = !tr.allocatedUnitId;

                                return (
                                  <div
                                    key={tr.itemId}
                                    className={`p-1.5 rounded border space-y-1 ${
                                      needsUnit
                                        ? "bg-amber-50/80 border-amber-400"
                                        : "bg-slate-50 border-slate-200"
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-1 text-[10px]">
                                      <span className="font-bold text-slate-800 truncate">
                                        {tr.categoryName}
                                      </span>
                                      <span className="text-[#12458D] font-semibold shrink-0">
                                        {tr.storageTemperature.split(" ")[0]}
                                      </span>
                                    </div>
                                    {needsUnit && (
                                      <div className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-200/80 text-amber-950 text-[10px] font-bold">
                                        ⚠ Needs Unit
                                      </div>
                                    )}
                                    <select
                                      aria-label="Allocated Unit"
                                      value={tr.allocatedUnitId || ""}
                                      onChange={(e) =>
                                        handleSwapAllocatedUnit(
                                          bk,
                                          tr.itemId,
                                          e.target.value
                                        )
                                      }
                                      className={`w-full rounded border px-1.5 py-0.5 text-[11px] font-mono font-bold text-slate-900 ${
                                        needsUnit
                                          ? "border-amber-400 bg-white"
                                          : "border-slate-300 bg-white"
                                      }`}
                                    >
                                      <option value="">-- Unassigned --</option>
                                      {availableUnits.length > 0 && (
                                        <optgroup label="Available for Dates">
                                          {availableUnits.map((u) => (
                                            <option key={u.id} value={u.id}>
                                              ✓ #{u.unitCode} (
                                              {u.registrationPlate})
                                            </option>
                                          ))}
                                        </optgroup>
                                      )}
                                      {otherUnits.length > 0 && (
                                        <optgroup label="Unavailable / Retired">
                                          {otherUnits.map((u) => (
                                            <option key={u.id} value={u.id}>
                                              #{u.unitCode} (
                                              {u.registrationPlate}) ·{" "}
                                              {u.status}
                                            </option>
                                          ))}
                                        </optgroup>
                                      )}
                                    </select>
                                  </div>
                                );
                              })}
                            </td>

                            {/* Col 6: Driver Allocation */}
                            <td className="py-3 px-3 space-y-1.5 min-w-[195px]">
                              {bk.trailers.length > 1 ? (
                                bk.trailers.map((tr, idx) => {
                                  const delVal =
                                    tr.deliveryDriverId !== undefined
                                      ? tr.deliveryDriverId || ""
                                      : bk.deliveryDriverId || "";
                                  const colVal =
                                    tr.collectionDriverId !== undefined
                                      ? tr.collectionDriverId || delVal
                                      : bk.collectionDriverId || delVal;
                                  const unitLabel = tr.allocatedUnitCode
                                    ? `#${tr.allocatedUnitCode}`
                                    : `Trailer #${idx + 1}`;
                                  return (
                                    <div
                                      key={tr.itemId}
                                      className="p-1.5 rounded bg-slate-50 border border-slate-200 space-y-1"
                                    >
                                      <div className="text-[10px] font-bold text-slate-700 font-mono truncate">
                                        {unitLabel}
                                      </div>
                                      <div className="flex items-center gap-1">
                                        <span className="text-[10px] font-bold text-slate-400 w-7">
                                          DEL:
                                        </span>
                                        <select
                                          aria-label={`Delivery Driver ${unitLabel}`}
                                          value={delVal}
                                          onChange={(e) =>
                                            handleAssignDeliveryDriver(
                                              bk,
                                              e.target.value,
                                              tr.itemId
                                            )
                                          }
                                          className="flex-1 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-900"
                                        >
                                          <option value="">Unassigned</option>
                                          {drivers.map((drv) => (
                                            <option
                                              key={drv.uid}
                                              value={drv.uid}
                                            >
                                              {drv.firstName} {drv.lastName}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                      <div className="flex items-center gap-1">
                                        <span className="text-[10px] font-bold text-slate-400 w-7">
                                          COL:
                                        </span>
                                        <select
                                          aria-label={`Collection Driver ${unitLabel}`}
                                          value={colVal}
                                          onChange={(e) =>
                                            handleAssignCollectionDriver(
                                              bk,
                                              e.target.value,
                                              tr.itemId
                                            )
                                          }
                                          className="flex-1 rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-900"
                                        >
                                          <option value="">Unassigned</option>
                                          {drivers.map((drv) => (
                                            <option
                                              key={drv.uid}
                                              value={drv.uid}
                                            >
                                              {drv.firstName} {drv.lastName}
                                            </option>
                                          ))}
                                        </select>
                                      </div>
                                    </div>
                                  );
                                })
                              ) : (
                                <>
                                  <div className="flex items-center gap-1">
                                    <span className="text-[10px] font-bold text-slate-400 w-7">
                                      DEL:
                                    </span>
                                    <select
                                      aria-label="Delivery Driver"
                                      value={bk.deliveryDriverId || ""}
                                      onChange={(e) =>
                                        handleAssignDeliveryDriver(
                                          bk,
                                          e.target.value
                                        )
                                      }
                                      className="flex-1 rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px] font-semibold text-slate-900"
                                    >
                                      <option value="">Unassigned</option>
                                      {drivers.map((drv) => (
                                        <option key={drv.uid} value={drv.uid}>
                                          {drv.firstName} {drv.lastName}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <span className="text-[10px] font-bold text-slate-400 w-7">
                                      COL:
                                    </span>
                                    <select
                                      aria-label="Collection Driver"
                                      value={
                                        bk.collectionDriverId ||
                                        bk.deliveryDriverId ||
                                        ""
                                      }
                                      onChange={(e) =>
                                        handleAssignCollectionDriver(
                                          bk,
                                          e.target.value
                                        )
                                      }
                                      className="flex-1 rounded border border-slate-300 bg-white px-1.5 py-1 text-[11px] font-semibold text-slate-900"
                                    >
                                      <option value="">Unassigned</option>
                                      {drivers.map((drv) => (
                                        <option key={drv.uid} value={drv.uid}>
                                          {drv.firstName} {drv.lastName}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </>
                              )}
                            </td>

                            {/* Col 7: Financials & POD Status */}
                            <td className="py-3 px-3 text-right whitespace-nowrap space-y-1">
                              <div className="font-mono font-extrabold text-slate-900 text-sm">
                                £{getBookingTotalsWithVat(bk, vatRate).totalPrice.toFixed(2)}
                              </div>
                              <div className="flex flex-col items-end gap-0.5">
                                {bk.deliveryProof ? (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-bold">
                                    <FileSignature className="w-2.5 h-2.5" />
                                    Del POD
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-400">
                                    No Del POD
                                  </span>
                                )}
                                {bk.collectionProof && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-900 text-[10px] font-bold">
                                    <FileSignature className="w-2.5 h-2.5" />
                                    Col POD
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* Col 8: Actions */}
                            <td className="py-3 px-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setSelectedBookingForModal(bk)}
                                  title="View all booking fields & POD signatures"
                                  className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold inline-flex items-center gap-1 transition"
                                >
                                  <Eye className="w-3 h-3" />
                                  View
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteBooking(bk.id)}
                                  title="Delete Booking"
                                  className="p-1.5 rounded border border-slate-200 text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* VIEW 1B: QUOTE ENQUIRIES & FOLLOW-UP DESK */}
          {activeTab === "quotes" && (() => {
            const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
            const sortedQuotes = [...quoteEnquiries].sort((a, b) =>
              b.createdAt.localeCompare(a.createdAt)
            );
            const filteredQuotes = sortedQuotes.filter((q) =>
              quoteStatusFilter === "ALL" ? true : q.status === quoteStatusFilter
            );

            return (
              <div className="space-y-4">
                <div className="bg-white rounded-lg border border-slate-200 p-3 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Filter className="w-3.5 h-3.5 text-slate-400 mr-1" />
                    <button
                      type="button"
                      onClick={() => setQuoteStatusFilter("ALL")}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold transition ${
                        quoteStatusFilter === "ALL"
                          ? "bg-slate-900 text-white"
                          : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      All ({quoteEnquiries.length})
                    </button>
                    {QUOTE_STATUSES.map((st) => {
                      const count = quoteEnquiries.filter(
                        (q) => q.status === st
                      ).length;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setQuoteStatusFilter(st)}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold transition ${
                            quoteStatusFilter === st
                              ? "bg-[#12458D] text-white"
                              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {st} ({count})
                        </button>
                      );
                    })}
                  </div>
                </div>

                {filteredQuotes.length === 0 ? (
                  <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-500">
                    No quote enquiries match this filter yet. Enquiries are
                    automatically captured when customers unlock a quote on the
                    public booking form.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredQuotes.map((q) => (
                      <QuoteEnquiryCard
                        key={q.id}
                        enquiry={q}
                        categoryMap={categoryMap}
                        onSave={saveQuoteEnquiry}
                        onDelete={deleteQuoteEnquiry}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* VIEW 2: GANTT RESOURCE TIMELINE & CALENDAR */}
          {activeTab === "calendar" && (
            <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-2xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div className="flex items-center gap-4">
                  <div className="inline-flex rounded border border-slate-300 bg-slate-100 p-0.5">
                    <button
                      type="button"
                      onClick={() => setCalendarMode("gantt")}
                      className={`px-3 py-1 rounded text-xs font-bold transition ${
                        calendarMode === "gantt"
                          ? "bg-slate-900 text-white"
                          : "text-slate-600"
                      }`}
                    >
                      Unit Resource Timeline (Gantt)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalendarMode("month")}
                      className={`px-3 py-1 rounded text-xs font-bold transition ${
                        calendarMode === "month"
                          ? "bg-slate-900 text-white"
                          : "text-slate-600"
                      }`}
                    >
                      Daily Dispatch Grid
                    </button>
                  </div>

                  <div className="hidden md:flex items-center gap-3 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" />
                      Confirmed / Allocated
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-amber-400" />
                      Pending Hold
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-red-600" />
                      Maintenance Block-Out
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => shiftTimeline(-7)}
                    className="p-1.5 rounded border border-slate-300 hover:bg-slate-100"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const d = new Date();
                      d.setDate(d.getDate() - 1);
                      setTimelineStart(d.toISOString().split("T")[0]);
                    }}
                    className="px-3 py-1 rounded border border-slate-300 text-xs font-bold hover:bg-slate-100"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => shiftTimeline(7)}
                    className="p-1.5 rounded border border-slate-300 hover:bg-slate-100"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {calendarMode === "gantt" ? (
                <div className="overflow-x-auto border border-slate-200 rounded">
                  <table className="w-full border-collapse text-xs min-w-[960px]">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                        <th className="py-2 px-3 text-left font-bold w-56 sticky left-0 bg-slate-100 z-10 border-r border-slate-200">
                          Physical Trailer Unit
                        </th>
                        {timelineDays.map((day) => {
                          const dObj = new Date(day + "T00:00:00");
                          const isToday = day === todayIso;
                          return (
                            <th
                              key={day}
                              className={`py-1.5 px-1 text-center font-semibold border-r border-slate-200 ${
                                isToday ? "bg-sky-100 text-[#12458D]" : ""
                              }`}
                            >
                              <div className="text-[10px] uppercase text-slate-500">
                                {dObj.toLocaleDateString("en-GB", {
                                  weekday: "short",
                                })}
                              </div>
                              <div className="font-mono font-bold text-[11px]">
                                {dObj.toLocaleDateString("en-GB", {
                                  day: "2-digit",
                                  month: "short",
                                })}
                              </div>
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {units.map((unit) => (
                        <tr key={unit.id} className="hover:bg-slate-50">
                          <td className="py-2 px-3 sticky left-0 bg-white z-10 border-r border-slate-200">
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-extrabold text-slate-900">
                                #{unit.unitCode}
                              </span>
                              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                                {unit.registrationPlate}
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-500 truncate">
                              {unit.categoryName}
                            </p>
                          </td>

                          {timelineDays.map((day) => {
                            const matchedBooking = bookings.find(
                              (b) =>
                                b.status !== "Cancelled" &&
                                datesOverlap(
                                  day,
                                  day,
                                  b.dropOffDate,
                                  b.pickUpDate
                                ) &&
                                b.trailers.some(
                                  (t) => t.allocatedUnitId === unit.id
                                )
                            );

                            const matchedBlockout = blockouts.find(
                              (bl) =>
                                bl.unitId === unit.id &&
                                datesOverlap(
                                  day,
                                  day,
                                  bl.startDate,
                                  bl.endDate
                                )
                            );

                            return (
                              <td
                                key={day}
                                className="p-0.5 border-r border-slate-100 text-center align-middle h-11"
                              >
                                {matchedBlockout ? (
                                  <div
                                    title={`BLOCKED: ${matchedBlockout.reason}`}
                                    className="w-full h-full rounded-xs bg-red-600 text-white px-1 flex items-center justify-center text-[10px] font-bold truncate"
                                  >
                                    BLOCK
                                  </div>
                                ) : matchedBooking ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedBookingForModal(matchedBooking)
                                    }
                                    className={`w-full h-full rounded-xs px-1 flex flex-col justify-center text-[10px] font-bold leading-tight truncate ${
                                      matchedBooking.status ===
                                      "Pending Approval"
                                        ? "bg-amber-400 text-slate-950"
                                        : matchedBooking.status === "Completed"
                                        ? "bg-slate-400 text-white"
                                        : "bg-emerald-600 text-white"
                                    }`}
                                  >
                                    <span className="truncate">
                                      {matchedBooking.customerLastName}
                                    </span>
                                  </button>
                                ) : null}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
                  {timelineDays.map((day) => {
                    const dayDeliveries = bookings.filter(
                      (b) => b.status !== "Cancelled" && b.dropOffDate === day
                    );
                    const dayCollections = bookings.filter(
                      (b) => b.status !== "Cancelled" && b.pickUpDate === day
                    );
                    const dayActive = bookings.filter(
                      (b) =>
                        b.status !== "Cancelled" &&
                        b.dropOffDate < day &&
                        b.pickUpDate > day
                    );
                    const dObj = new Date(day + "T00:00:00");

                    return (
                      <div
                        key={day}
                        className="rounded border border-slate-200 p-2.5 bg-slate-50/60 space-y-1.5 min-h-[150px]"
                      >
                        <div className="flex items-center justify-between border-b border-slate-200 pb-1">
                          <span className="text-xs font-bold text-slate-900">
                            {dObj.toLocaleDateString("en-GB", {
                              weekday: "short",
                              day: "numeric",
                              month: "short",
                            })}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {day.slice(5)}
                          </span>
                        </div>

                        <div className="space-y-1 text-[11px]">
                          {dayDeliveries.map((b) => (
                            <button
                              key={`del-${b.id}`}
                              type="button"
                              onClick={() => setSelectedBookingForModal(b)}
                              className="w-full text-left p-1 rounded bg-emerald-100 text-emerald-950 border border-emerald-300 font-semibold block truncate"
                            >
                              ↓ IN: {b.customerLastName} (
                              {b.trailers
                                .map((t) => t.allocatedUnitCode)
                                .join(",")}
                              )
                            </button>
                          ))}

                          {dayCollections.map((b) => (
                            <button
                              key={`col-${b.id}`}
                              type="button"
                              onClick={() => setSelectedBookingForModal(b)}
                              className="w-full text-left p-1 rounded bg-indigo-100 text-indigo-950 border border-indigo-300 font-semibold block truncate"
                            >
                              ↑ OUT: {b.customerLastName} (
                              {b.trailers
                                .map((t) => t.allocatedUnitCode)
                                .join(",")}
                              )
                            </button>
                          ))}

                          {dayActive.map((b) => (
                            <button
                              key={`act-${b.id}`}
                              type="button"
                              onClick={() => setSelectedBookingForModal(b)}
                              className="w-full text-left px-1 py-0.5 rounded bg-slate-200/80 text-slate-800 text-[10px] font-medium block truncate"
                            >
                              • Hire: {b.customerLastName}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* VIEW 3: PHYSICAL FLEET UNITS & BLOCK-OUTS */}
          {activeTab === "fleet" && (
            <div className="space-y-4">
              <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
                <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Physical Trailer Units ({units.length})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowBlockoutModal(true)}
                      className="px-3 py-1 rounded border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold"
                    >
                      + Manual Date Block-Out
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddUnitModal(true)}
                      className="px-3 py-1 rounded bg-slate-900 text-white text-xs font-bold"
                    >
                      + Add Physical Unit
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-600 border-b border-slate-200 uppercase text-[10px] tracking-wider">
                        <th className="py-2.5 px-4 font-bold">Unit</th>
                        <th className="py-2.5 px-4 font-bold">Category</th>
                        <th className="py-2.5 px-4 font-bold">Specs & Chill</th>
                        <th className="py-2.5 px-4 font-bold">Door & Power</th>
                        <th className="py-2.5 px-4 font-bold">Reg Plate</th>
                        <th className="py-2.5 px-4 font-bold">Status</th>
                        <th className="py-2.5 px-4 font-bold text-right">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {units.map((u) => {
                        const primaryImg =
                          u.images?.find((img) => img.isPrimary) ||
                          u.images?.[0];
                        return (
                          <tr key={u.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-4">
                              <Link
                                href={`/admin/units/${u.id}`}
                                className="flex items-center gap-2.5 group"
                              >
                                <div className="w-10 h-10 rounded-lg border border-slate-200 bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                                  {primaryImg ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={primaryImg.dataUrl}
                                      alt={u.name}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <Snowflake className="w-4 h-4 text-slate-400" />
                                  )}
                                </div>
                                <div>
                                  <span className="font-mono font-extrabold text-slate-900 group-hover:text-[#12458D]">
                                    #{u.unitCode}
                                  </span>
                                  <p className="font-medium text-slate-800 group-hover:underline">
                                    {u.name}
                                  </p>
                                  <p className="font-mono text-[10px] text-slate-400">
                                    {u.serialNumber}
                                  </p>
                                </div>
                              </Link>
                            </td>
                            <td className="py-2.5 px-4 font-semibold text-[#12458D]">
                              {u.categoryName}
                            </td>
                            <td className="py-2.5 px-4">
                              <div className="space-y-1">
                                <p className="text-slate-700 font-medium">
                                  {u.length || "—"} × {u.width || "—"} ×{" "}
                                  {u.height || "—"}
                                </p>
                                <div className="flex flex-wrap gap-1">
                                  {(u.chillTypes || []).map((ct) => (
                                    <span
                                      key={ct}
                                      className="px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-800 text-[10px] font-bold"
                                    >
                                      {ct}
                                    </span>
                                  ))}
                                  {u.shelvingAddon && (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
                                      Shelving
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="py-2.5 px-4 text-slate-600">
                              <p className="font-medium text-slate-800">
                                {u.doorLocation || "Rear"} · Opens{" "}
                                {u.doorOpensOn || "Right"}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate max-w-[180px]">
                                {u.powerCable || "Standard power"}
                              </p>
                            </td>
                            <td className="py-2.5 px-4">
                              <span className="px-2 py-0.5 rounded bg-amber-100 border border-amber-300 font-mono font-bold text-slate-900">
                                {u.registrationPlate}
                              </span>
                            </td>
                            <td className="py-2.5 px-4">
                              <select
                                aria-label="Unit Status"
                                value={u.status}
                                onChange={(e) => {
                                  const nextStatus = e.target
                                    .value as TrailerUnitStatus;
                                  if (
                                    nextStatus === "Retired" &&
                                    u.status !== "Retired"
                                  ) {
                                    setUnitToRetire(u);
                                  } else if (
                                    u.status === "Retired" &&
                                    nextStatus !== "Retired"
                                  ) {
                                    saveUnit({
                                      ...u,
                                      status: nextStatus,
                                      archivedAt: null,
                                    });
                                  } else {
                                    saveUnit({
                                      ...u,
                                      status: nextStatus,
                                    });
                                  }
                                }}
                                className="rounded border border-slate-300 px-2 py-1 text-xs font-bold bg-white"
                              >
                                <option value="Available">Available</option>
                                <option value="On Hire">On Hire</option>
                                <option value="Maintenance">Maintenance</option>
                                <option value="Retired">Retired</option>
                              </select>
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <Link
                                  href={`/admin/units/${u.id}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 font-bold hover:bg-slate-100"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  Manage
                                </Link>
                                {u.status === "Retired" ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      saveUnit({
                                        ...u,
                                        status: "Available",
                                        archivedAt: null,
                                      })
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-300 bg-emerald-50 text-emerald-800 font-bold hover:bg-emerald-100 transition"
                                    title="Unretire unit and restore to Available"
                                  >
                                    <ArchiveRestore className="w-3.5 h-3.5" />
                                    Unretire
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setUnitToRetire(u)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-amber-300 bg-amber-50 text-amber-900 font-bold hover:bg-amber-100 transition"
                                    title="Retire unit"
                                  >
                                    <Archive className="w-3.5 h-3.5" />
                                    Retire
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Manual Block-outs Table */}
              <div className="bg-white rounded-lg border border-slate-200 p-4 shadow-2xs space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-amber-600" />
                  Active Maintenance & Manual Date Block-Outs ({blockouts.length})
                </h3>
                {blockouts.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No active manual date block-outs.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {blockouts.map((bl) => (
                      <div
                        key={bl.id}
                        className="p-3 rounded border border-red-200 bg-red-50/40 flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-red-600 text-white">
                            #{bl.unitCode}
                          </span>
                          <span className="ml-2 font-bold text-slate-900">
                            {bl.startDate} → {bl.endDate}
                          </span>
                          <p className="text-slate-600 mt-0.5">{bl.reason}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteBlockout(bl.id)}
                          className="p-1.5 rounded bg-white border border-red-200 text-red-600 hover:bg-red-100"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* VIEW 4: COOLHIRE CATEGORIES & PRICING TABLE */}
          {activeTab === "categories" && (() => {
            const previewCat =
              categories.find((c) => c.id === previewCategoryId) ||
              categories[0];
            const previewCalc = previewCat
              ? calculateCategoryNightsPricing(
                  previewCat,
                  previewDropOffDate,
                  previewPickUpDate,
                  premiumDates
                )
              : null;
            const previewNetWithDelivery =
              previewCalc && previewCat
                ? previewCalc.netLineTotal +
                  previewCat.deliveryFee +
                  (previewCat.depositAmount ?? 0)
                : 0;
            const { vatAmount: previewVat, totalPrice: previewTotalIncVat } =
              calculateVatForNet(previewNetWithDelivery, vatRate);

            const applyPreset = (startDayOfWeek: number, nights: number) => {
              const base = new Date();
              const diff = (startDayOfWeek - base.getDay() + 7) % 7 || 7;
              base.setDate(base.getDate() + diff);
              const end = new Date(base);
              end.setDate(end.getDate() + nights);
              setPreviewDropOffDate(base.toISOString().split("T")[0]);
              setPreviewPickUpDate(end.toISOString().split("T")[0]);
            };

            return (
              <div className="space-y-4">
                {/* Pricing Structure Explainer */}
                <div className="bg-sky-50/70 rounded-lg border border-sky-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#12458D]">
                      How FrostByte Night-Based Pricing Works
                    </h3>
                    <span className="text-[11px] font-medium text-sky-900 bg-sky-100 px-2 py-0.5 rounded">
                      Billed by nights on hire (shown as dates) · Packages auto-combine for lowest rate
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-[11px]">
                    <div className="bg-white rounded border border-sky-100 p-2.5">
                      <span className="font-bold text-slate-900 block">Daily Rate</span>
                      <span className="text-slate-600">
                        Per-night rate for single or extra nights outside a package.
                      </span>
                    </div>
                    <div className="bg-white rounded border border-sky-100 p-2.5">
                      <span className="font-bold text-slate-900 block">Weekday Rate (Tue–Thu)</span>
                      <span className="text-slate-600">
                        Flat rate covering <strong>2 nights</strong> (Tuesday &amp; Wednesday nights).
                      </span>
                    </div>
                    <div className="bg-white rounded border border-sky-100 p-2.5">
                      <span className="font-bold text-slate-900 block">Weekend Rate (Fri–Mon)</span>
                      <span className="text-slate-600">
                        Flat rate covering <strong>3 nights</strong> (Friday, Saturday &amp; Sunday nights).
                      </span>
                    </div>
                    <div className="bg-white rounded border border-sky-100 p-2.5">
                      <span className="font-bold text-slate-900 block">Weekly Rate (7 Nights)</span>
                      <span className="text-slate-600">
                        Flat rate for any <strong>7 consecutive nights</strong>. Combines with Weekend/Weekday/Daily.
                      </span>
                    </div>
                    <div className="bg-white rounded border border-sky-100 p-2.5">
                      <span className="font-bold text-slate-900 block">Non-Refundable Booking Deposit</span>
                      <span className="text-slate-600">
                        Non-Refundable Booking Deposit (subject to 20% VAT).
                      </span>
                    </div>
                  </div>
                </div>

                {/* Live Rate Card Table */}
                <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-x-auto">
                  <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      CoolHire Trailer Categories &amp; Live Rate Card ({categories.length})
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Edit any rate, deposit, or delivery fee below — changes sync live to Firestore &amp; customer booking
                    </span>
                  </div>
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-600 border-b border-slate-200 uppercase text-[10px] tracking-wider">
                        <th className="py-2.5 px-3 font-bold">Code</th>
                        <th className="py-2.5 px-3 font-bold">Category Name</th>
                        <th className="py-2.5 px-3 font-bold">Daily (£/night)</th>
                        <th className="py-2.5 px-3 font-bold">Weekday (£ · Tue–Thu)</th>
                        <th className="py-2.5 px-3 font-bold">Weekend (£ · Fri–Mon)</th>
                        <th className="py-2.5 px-3 font-bold">Weekly (£ · 7 nights)</th>
                        <th className="py-2.5 px-3 font-bold">Deposit (£ · per unit)</th>
                        <th className="py-2.5 px-3 font-bold">Delivery (£)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {categories.map((cat) => (
                        <tr key={cat.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                            {cat.shortCode}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-bold text-[#12458D] block">
                              {cat.name}
                            </span>
                            <span className="text-[10px] text-slate-500">
                              {cat.internalDimensions}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="number"
                              min={0}
                              value={cat.dailyRate}
                              onChange={(e) =>
                                saveCategory({
                                  ...cat,
                                  dailyRate: Number(e.target.value) || 0,
                                })
                              }
                              className="w-20 rounded border border-slate-300 px-2 py-1 font-mono font-bold text-slate-900"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="number"
                              min={0}
                              value={cat.weekdayRate}
                              onChange={(e) =>
                                saveCategory({
                                  ...cat,
                                  weekdayRate: Number(e.target.value) || 0,
                                })
                              }
                              className="w-20 rounded border border-slate-300 px-2 py-1 font-mono font-bold text-slate-900"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="number"
                              min={0}
                              value={cat.weekendRate}
                              onChange={(e) =>
                                saveCategory({
                                  ...cat,
                                  weekendRate: Number(e.target.value) || 0,
                                })
                              }
                              className="w-20 rounded border border-slate-300 px-2 py-1 font-mono font-bold text-slate-900"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="number"
                              min={0}
                              value={cat.weeklyRate}
                              onChange={(e) =>
                                saveCategory({
                                  ...cat,
                                  weeklyRate: Number(e.target.value) || 0,
                                })
                              }
                              className="w-20 rounded border border-slate-300 px-2 py-1 font-mono font-bold text-slate-900"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="number"
                              min={0}
                              value={cat.depositAmount}
                              onChange={(e) =>
                                saveCategory({
                                  ...cat,
                                  depositAmount: Number(e.target.value) || 0,
                                })
                              }
                              className="w-20 rounded border border-amber-300 bg-amber-50/40 px-2 py-1 font-mono font-bold text-slate-900"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              type="number"
                              min={0}
                              value={cat.deliveryFee}
                              onChange={(e) =>
                                saveCategory({
                                  ...cat,
                                  deliveryFee: Number(e.target.value) || 0,
                                })
                              }
                              className="w-20 rounded border border-slate-300 px-2 py-1 font-mono font-bold text-slate-900"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Live Pricing Breakdown Simulator */}
                {previewCat && previewCalc && (
                  <div className="bg-white rounded-lg border border-slate-200 shadow-2xs p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                          Live Pricing Breakdown Simulator
                        </h4>
                        <p className="text-[11px] text-slate-500">
                          Test how any date range is split into Weekly, Weekend, Weekday, and Daily nights
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => applyPreset(2, 2)}
                          className="px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700"
                        >
                          Tue–Thu (2n Weekday)
                        </button>
                        <button
                          type="button"
                          onClick={() => applyPreset(5, 3)}
                          className="px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700"
                        >
                          Fri–Mon (3n Weekend)
                        </button>
                        <button
                          type="button"
                          onClick={() => applyPreset(4, 4)}
                          className="px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700"
                        >
                          Thu–Mon (4n)
                        </button>
                        <button
                          type="button"
                          onClick={() => applyPreset(1, 7)}
                          className="px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700"
                        >
                          7-Night Week
                        </button>
                        <button
                          type="button"
                          onClick={() => applyPreset(5, 10)}
                          className="px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700"
                        >
                          10-Night (Week + Weekend)
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                      <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2.5 text-xs">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Unit Category
                          </label>
                          <select
                            value={previewCat.id}
                            onChange={(e) => setPreviewCategoryId(e.target.value)}
                            className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-white"
                          >
                            {categories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.shortCode} — {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Drop-off Date
                          </label>
                          <input
                            type="date"
                            value={previewDropOffDate}
                            onChange={(e) => setPreviewDropOffDate(e.target.value)}
                            className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Pick-up Date
                          </label>
                          <input
                            type="date"
                            value={previewPickUpDate}
                            min={previewDropOffDate}
                            onChange={(e) => setPreviewPickUpDate(e.target.value)}
                            className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                          />
                        </div>
                      </div>

                      <div className="lg:col-span-8 bg-slate-50 rounded-lg border border-slate-200 p-3.5 text-xs space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-slate-900">
                            {previewCalc.nights}{" "}
                            {previewCalc.nights === 1 ? "Night" : "Nights"} on Hire{" "}
                            <span className="font-normal text-slate-500">
                              ({previewDropOffDate} → {previewPickUpDate})
                            </span>
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#12458D]/10 text-[#12458D] font-bold">
                            {previewCalc.breakdownSummary}
                          </span>
                        </div>

                        {/* Segment pills */}
                        <div className="flex flex-wrap gap-1.5">
                          {previewCalc.segments.map((seg, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-slate-200 text-[11px] font-medium text-slate-800"
                            >
                              <span className="font-bold text-[#12458D]">
                                {seg.label}
                              </span>
                              <span className="text-slate-400">·</span>
                              <span className="font-mono font-bold">
                                £{seg.rate.toFixed(2)}
                              </span>
                            </span>
                          ))}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-200">
                          <div>
                            <span className="text-[10px] uppercase text-slate-500 block">
                              Net Hire
                            </span>
                            <span className="font-mono font-bold text-slate-900">
                              £{previewCalc.netLineTotal.toFixed(2)}
                            </span>
                            {previewCalc.savingsVsDaily > 0 && (
                              <span className="text-[10px] text-emerald-700 block">
                                Saves £{previewCalc.savingsVsDaily.toFixed(2)} vs daily
                              </span>
                            )}
                          </div>
                          <div>
                            <span className="text-[10px] uppercase text-slate-500 block">
                              Delivery Fee
                            </span>
                            <span className="font-mono font-bold text-slate-900">
                              £{previewCat.deliveryFee.toFixed(2)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase text-slate-500 block">
                              VAT ({vatRate}%)
                            </span>
                            <span className="font-mono font-bold text-slate-900">
                              £{previewVat.toFixed(2)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase text-slate-500 block">
                              Total (inc. VAT)
                            </span>
                            <span className="font-mono font-extrabold text-[#12458D]">
                              £{previewTotalIncVat.toFixed(2)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase text-amber-700 block">
                              Non-Refundable Deposit (+VAT)
                            </span>
                            <span className="font-mono font-bold text-amber-800">
                              £{previewCat.depositAmount.toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* VIEW 5: CUSTOMER MANAGEMENT */}
          {activeTab === "customers" && (
            <CustomerManager
              customers={customers}
              bookings={bookings}
              onSaveCustomer={saveUserProfile}
              onDeleteCustomer={deleteUserProfile}
              onSelectBooking={setSelectedBookingForModal}
            />
          )}

          {/* VIEW 6: APPLICATION SETTINGS */}
          {activeTab === "settings" && (
            <ApplicationSettingsPanel initialSection={settingsSection} />
          )}
        </div>
      </div>

      {/* Full Booking Detail & POD Modal */}
      <BookingDetailModal
        booking={selectedBookingForModal}
        onClose={() => setSelectedBookingForModal(null)}
      />

      {/* Modal: Create Manual Date Block-Out */}
      {showBlockoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateBlockout}
            className="bg-white rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl border border-slate-200"
          >
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Manually Block-Book Trailer Unit
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Physical Trailer Unit
              </label>
              <select
                value={blockUnitId}
                onChange={(e) => setBlockUnitId(e.target.value)}
                className="w-full rounded border border-slate-300 px-3 py-2 text-xs text-slate-900"
              >
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    #{u.unitCode} — {u.categoryName} ({u.name})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  required
                  value={blockStart}
                  onChange={(e) => setBlockStart(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  required
                  min={blockStart}
                  value={blockEnd}
                  onChange={(e) => setBlockEnd(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Block-Out Reason
              </label>
              <input
                type="text"
                required
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowBlockoutModal(false)}
                className="px-3 py-1.5 rounded border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded bg-amber-500 text-slate-950 text-xs font-bold"
              >
                Save Block-Out
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Add Physical Unit */}
      {showAddUnitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateUnit}
            className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-5 space-y-4 shadow-xl border border-slate-200"
          >
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
              Add Physical Trailer Unit
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Unit Code *
                </label>
                <input
                  type="text"
                  required
                  value={newUnitCode}
                  onChange={(e) => setNewUnitCode(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Registration Plate *
                </label>
                <input
                  type="text"
                  required
                  value={newUnitReg}
                  onChange={(e) => setNewUnitReg(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Serial Number
                </label>
                <input
                  type="text"
                  value={newUnitSerial}
                  onChange={(e) => setNewUnitSerial(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900 font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Fleet Name *
                </label>
                <input
                  type="text"
                  required
                  value={newUnitName}
                  onChange={(e) => setNewUnitName(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  CoolHire Trailer Category *
                </label>
                <select
                  value={newUnitCategoryId}
                  onChange={(e) => setNewUnitCategoryId(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (£{c.dailyRate}/night)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Internal Dimensions */}
            <div className="pt-2 border-t border-slate-100">
              <p className="text-xs font-bold text-slate-700 mb-1.5">
                Internal Dimensions
              </p>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Length
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 2.5m"
                    value={newUnitLength}
                    onChange={(e) => setNewUnitLength(e.target.value)}
                    className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Width
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 1.55m"
                    value={newUnitWidth}
                    onChange={(e) => setNewUnitWidth(e.target.value)}
                    className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Height
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 1.95m"
                    value={newUnitHeight}
                    onChange={(e) => setNewUnitHeight(e.target.value)}
                    className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
              </div>
            </div>

            {/* Chill Type */}
            <div className="pt-2 border-t border-slate-100">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Chill Type (Multi-select)
              </label>
              <div className="flex flex-wrap gap-2">
                {(["Drinks", "Food", "Frozen"] as UnitChillType[]).map((ct) => {
                  const active = newUnitChillTypes.includes(ct);
                  return (
                    <button
                      key={ct}
                      type="button"
                      onClick={() =>
                        setNewUnitChillTypes((prev) =>
                          prev.includes(ct)
                            ? prev.filter((item) => item !== ct)
                            : [...prev, ct]
                        )
                      }
                      className={`px-3 py-1 rounded text-xs font-bold border transition ${
                        active
                          ? "bg-sky-50 border-sky-500 text-sky-800"
                          : "bg-white border-slate-300 text-slate-600"
                      }`}
                    >
                      {active ? "✓ " : ""}
                      {ct}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Shelving & Power Cable */}
            <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newUnitShelving}
                    onChange={(e) => setNewUnitShelving(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Shelving (Addon)
                </label>
                <input
                  type="text"
                  placeholder="Shelving details (optional)"
                  value={newUnitShelvingNotes}
                  onChange={(e) => setNewUnitShelvingNotes(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Power Cable
                </label>
                <input
                  type="text"
                  placeholder="e.g. 16A C-Form (20m lead)"
                  value={newUnitPowerCable}
                  onChange={(e) => setNewUnitPowerCable(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
            </div>
            {/* Door Location & Opens On */}
            <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Door Location
                </label>
                <select
                  value={newUnitDoorLocation}
                  onChange={(e) =>
                    setNewUnitDoorLocation(e.target.value as UnitDoorLocation)
                  }
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900 bg-white"
                >
                  <option value="Rear">Rear</option>
                  <option value="Side (Left)">Side (Left)</option>
                  <option value="Side (Right)">Side (Right)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Door Opens On
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(["Left", "Right"] as UnitDoorSwing[]).map((side) => (
                    <button
                      key={side}
                      type="button"
                      onClick={() => setNewUnitDoorOpensOn(side)}
                      className={`py-1.5 rounded text-xs font-bold border ${
                        newUnitDoorOpensOn === side
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-white text-slate-600 border-slate-300"
                      }`}
                    >
                      Opens {side}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Custom Attributes */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <p className="text-xs font-bold text-slate-700">
                Custom Attributes ({newUnitCustomAttrs.length})
              </p>
              {newUnitCustomAttrs.map((attr) => (
                <div
                  key={attr.id}
                  className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded px-2.5 py-1 text-xs"
                >
                  <span>
                    <strong>{attr.label}:</strong> {attr.value}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setNewUnitCustomAttrs((prev) =>
                        prev.filter((a) => a.id !== attr.id)
                      )
                    }
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Label (e.g. Tow Hitch)"
                  value={newAttrLabel}
                  onChange={(e) => setNewAttrLabel(e.target.value)}
                  className="w-1/3 rounded border border-slate-300 px-2.5 py-1 text-xs"
                />
                <input
                  type="text"
                  placeholder="Value (e.g. 50mm Ball)"
                  value={newAttrValue}
                  onChange={(e) => setNewAttrValue(e.target.value)}
                  className="flex-1 rounded border border-slate-300 px-2.5 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newAttrLabel.trim() || !newAttrValue.trim()) return;
                    setNewUnitCustomAttrs((prev) => [
                      ...prev,
                      {
                        id: `attr-${Date.now()}`,
                        label: newAttrLabel.trim(),
                        value: newAttrValue.trim(),
                      },
                    ]);
                    setNewAttrLabel("");
                    setNewAttrValue("");
                  }}
                  className="px-2.5 py-1 rounded bg-slate-800 text-white text-xs font-bold"
                >
                  + Add
                </button>
              </div>
            </div>

            {/* Unit Images */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-700">
                  Unit Images ({newUnitImages.length})
                </p>
                <label className="px-2.5 py-1 rounded bg-slate-100 border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer hover:bg-slate-200">
                  + Upload Photos
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={async (e) => {
                      const files = e.target.files;
                      if (!files || files.length === 0) return;
                      const added: UnitImage[] = [];
                      for (let i = 0; i < files.length; i++) {
                        const dataUrl = await compressImageToDataUrl(
                          files[i],
                          900,
                          0.72
                        );
                        added.push({
                          id: `img-${Date.now()}-${i}`,
                          dataUrl,
                          isPrimary: newUnitImages.length === 0 && i === 0,
                          uploadedAt: new Date().toISOString(),
                        });
                      }
                      setNewUnitImages((prev) => [...prev, ...added]);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
              {newUnitImages.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {newUnitImages.map((img) => (
                    <div
                      key={img.id}
                      className={`rounded border overflow-hidden ${
                        img.isPrimary
                          ? "border-sky-500 ring-1 ring-sky-500"
                          : "border-slate-200"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.dataUrl}
                        alt="Unit preview"
                        className="w-full h-20 object-cover"
                      />
                      <div className="p-1 flex items-center justify-between text-[10px] bg-white">
                        {img.isPrimary ? (
                          <span className="font-bold text-sky-700">Primary</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setNewUnitImages((prev) =>
                                prev.map((im) => ({
                                  ...im,
                                  isPrimary: im.id === img.id,
                                }))
                              )
                            }
                            className="text-slate-600 hover:text-sky-700 font-semibold"
                          >
                            Set Primary
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setNewUnitImages((prev) => {
                              const next = prev.filter(
                                (im) => im.id !== img.id
                              );
                              if (
                                next.length > 0 &&
                                !next.some((im) => im.isPrimary)
                              ) {
                                next[0] = { ...next[0], isPrimary: true };
                              }
                              return next;
                            })
                          }
                          className="text-red-500 font-bold"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddUnitModal(false)}
                className="px-3 py-1.5 rounded border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
              >
                Add Trailer Unit
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Confirm Retire Unit */}
      {unitToRetire && (() => {
        const affectedBookings = bookings.filter(
          (b) =>
            b.status !== "Cancelled" &&
            b.status !== "Completed" &&
            b.trailers.some((t) => t.allocatedUnitId === unitToRetire.id)
        );
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
            <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl border border-slate-200">
              <div className="flex items-center gap-2">
                <Archive className="w-5 h-5 text-amber-600 shrink-0" />
                <h3 className="text-sm font-bold text-slate-900">
                  Retire Unit #{unitToRetire.unitCode}?
                </h3>
              </div>
              <p className="text-xs text-slate-600">
                Retiring <strong>{unitToRetire.name}</strong> will mark it as{" "}
                <strong>Retired</strong> and remove it from active availability.
                You can unretire it later if needed.
              </p>
              {affectedBookings.length > 0 && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-2">
                  <p className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    Warning: {affectedBookings.length} active/upcoming{" "}
                    {affectedBookings.length === 1 ? "booking" : "bookings"}{" "}
                    affected
                  </p>
                  <p>
                    Retiring this unit will unlink all linked bookings, leaving
                    them with no unit allocated until you assign another unit:
                  </p>
                  <ul className="space-y-1 max-h-32 overflow-y-auto bg-white/80 rounded border border-amber-200 p-2">
                    {affectedBookings.map((bk) => (
                      <li
                        key={bk.id}
                        className="flex items-center justify-between gap-2 text-[11px]"
                      >
                        <span className="font-mono font-bold text-slate-900">
                          {bk.bookingReference}
                        </span>
                        <span className="text-slate-700 truncate">
                          {bk.customerFirstName} {bk.customerLastName}
                        </span>
                        <span className="text-slate-500 font-mono shrink-0">
                          {bk.dropOffDate}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUnitToRetire(null)}
                  className="px-3 py-1.5 rounded border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await saveUnit({
                      ...unitToRetire,
                      status: "Retired",
                      archivedAt: new Date().toISOString(),
                    });
                    for (const bk of affectedBookings) {
                      await saveBooking({
                        ...bk,
                        trailers: bk.trailers.map((t) =>
                          t.allocatedUnitId === unitToRetire.id
                            ? {
                                ...t,
                                allocatedUnitId: null,
                                allocatedUnitCode: null,
                              }
                            : t
                        ),
                      });
                    }
                    setUnitToRetire(null);
                  }}
                  className="px-3 py-1.5 rounded bg-amber-600 text-white text-xs font-bold hover:bg-amber-700"
                >
                  Confirm Retire Unit
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      <AdminPhoneBookingModal
        isOpen={showPhoneBookingModal}
        onClose={() => setShowPhoneBookingModal(false)}
      />

      <LivePricingSimulatorModal
        isOpen={showPricingSimulatorModal}
        onClose={() => setShowPricingSimulatorModal(false)}
      />
    </div>
  );
}
