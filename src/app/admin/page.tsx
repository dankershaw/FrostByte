"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useFrostByte } from "@/context/FrostByteContext";
import {
  Booking,
  BookingStatus,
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
} from "@/lib/availability";
import {
  hasAdminAccess,
  hasDriverAccess,
  isCustomerUser,
  isStaffUser,
} from "@/lib/roles";
import { BookingDetailModal } from "@/components/BookingDetailModal";
import { CustomerManager } from "@/components/admin/CustomerManager";
import { AdminStaffManager } from "@/components/admin/AdminStaffManager";
import { FleetAnalyticsPanel } from "@/components/admin/FleetAnalyticsPanel";
import { FridgeBridgeSettingsManager } from "@/components/admin/FridgeBridgeSettingsManager";
import { AdminPhoneBookingModal } from "@/components/AdminPhoneBookingModal";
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
  RotateCcw,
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
  Filter,
  ShieldCheck,
  ShieldAlert,
  PhoneCall,
  CreditCard,
  BarChart3,
  Sliders,
} from "lucide-react";

type AdminTab =
  | "overview"
  | "bookings"
  | "calendar"
  | "fleet"
  | "customers"
  | "admins"
  | "categories"
  | "coverage";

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
    saveBooking,
    deleteBooking,
    saveCategory,
    saveUnit,
    deleteUnit,
    saveBlockout,
    deleteBlockout,
    saveUserProfile,
    deleteUserProfile,
    reseedDefaultData,
    switchPreviewUser,
    logout,
  } = useFrostByte();

  const [activeTab, setActiveTab] = useState<AdminTab>("bookings");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBookingForModal, setSelectedBookingForModal] =
    useState<Booking | null>(null);
  const [showPhoneBookingModal, setShowPhoneBookingModal] = useState(false);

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
    const now = Date.now();
    setTodayIso(new Date(now).toISOString().split("T")[0]);
    setTimelineStart(new Date(now - 2 * 86400000).toISOString().split("T")[0]);
    setBlockStart(new Date(now).toISOString().split("T")[0]);
    setBlockEnd(new Date(now + 2 * 86400000).toISOString().split("T")[0]);
    const tabParam = new URLSearchParams(window.location.search).get("tab");
    if (
      tabParam === "fleet" ||
      tabParam === "calendar" ||
      tabParam === "bookings" ||
      tabParam === "customers" ||
      tabParam === "admins" ||
      tabParam === "categories"
    ) {
      setActiveTab(tabParam);
    } else if (tabParam === "users") {
      setActiveTab("customers");
    }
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
  const [unitToDelete, setUnitToDelete] = useState<TrailerUnit | null>(null);

  const drivers = useMemo(
    () => users.filter((u) => hasDriverAccess(u)),
    [users]
  );

  const customers = useMemo(
    () => users.filter((u) => isCustomerUser(u)),
    [users]
  );

  const staffUsers = useMemo(
    () => users.filter((u) => isStaffUser(u)),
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
      .reduce((acc, b) => acc + b.totalPrice, 0);

    return { pending, activeHires, availableFleet, totalRevenue };
  }, [bookings, units]);

  // Filtered bookings list
  const filteredBookings = useMemo(() => {
    return bookings.filter((b) => {
      if (statusFilter !== "ALL" && b.status !== statusFilter) return false;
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
  }, [bookings, statusFilter, searchQuery]);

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
  const handleAssignDeliveryDriver = async (bk: Booking, driverId: string) => {
    const drv = drivers.find((d) => d.uid === driverId);
    const driverName = drv ? `${drv.firstName} ${drv.lastName}` : null;
    const alsoCollectionId = bk.collectionDriverId || driverId || null;
    const alsoCollectionDrv = drivers.find((d) => d.uid === alsoCollectionId);
    const alsoCollectionName = alsoCollectionDrv
      ? `${alsoCollectionDrv.firstName} ${alsoCollectionDrv.lastName}`
      : null;

    const updatedTrailers = bk.trailers.map((t) => ({
      ...t,
      deliveryDriverId: driverId || null,
      deliveryDriverName: driverName,
      collectionDriverId: t.collectionDriverId || alsoCollectionId,
      collectionDriverName: t.collectionDriverName || alsoCollectionName,
    }));

    const nextStatus: BookingStatus =
      driverId &&
      (bk.status === "Pending Approval" || bk.status === "Confirmed")
        ? "Allocated"
        : bk.status;

    await saveBooking({
      ...bk,
      deliveryDriverId: driverId || null,
      deliveryDriverName: driverName,
      collectionDriverId: alsoCollectionId,
      collectionDriverName: alsoCollectionName,
      trailers: updatedTrailers,
      status: nextStatus,
    });
  };

  const handleAssignCollectionDriver = async (
    bk: Booking,
    driverId: string
  ) => {
    const drv = drivers.find((d) => d.uid === driverId);
    const driverName = drv ? `${drv.firstName} ${drv.lastName}` : null;
    const updatedTrailers = bk.trailers.map((t) => ({
      ...t,
      collectionDriverId: driverId || null,
      collectionDriverName: driverName,
    }));
    await saveBooking({
      ...bk,
      collectionDriverId: driverId || null,
      collectionDriverName: driverName,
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
            Panel access. An administrator can grant Admin access in Admin &amp;
            Driver Management.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            {hasDriverAccess(currentUser) ? (
              <Link
                href="/driver"
                className="px-4 py-2 rounded-lg bg-[#12458D] text-white text-sm font-semibold hover:bg-[#0e3670] transition"
              >
                Go to Driver Interface
              </Link>
            ) : (
              <Link
                href="/portal"
                className="px-4 py-2 rounded-lg bg-[#12458D] text-white text-sm font-semibold hover:bg-[#0e3670] transition"
              >
                Go to Customer Portal
              </Link>
            )}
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
              frostbyte-prod
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              {firestoreConnected ? "Live" : "Sync"}
            </span>
          </div>

          {/* Primary Navigation */}
          <div className="p-3 space-y-1">
            <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Operations & Dispatch
            </p>
            <button
              id="admin-tab-overview"
              type="button"
              onClick={() => setActiveTab("overview")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === "overview"
                  ? "bg-sky-500/15 text-sky-400 border border-sky-500/30"
                  : "text-slate-300 hover:bg-slate-900 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <BarChart3 className="w-4 h-4" />
                Fleet Analytics
              </span>
            </button>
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
                Bookings & Dispatch
              </span>
              {kpis.pending > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 font-extrabold text-[10px]">
                  {kpis.pending}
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

            <button
              id="admin-tab-admins"
              type="button"
              onClick={() => setActiveTab("admins")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === "admins"
                  ? "bg-sky-500/15 text-sky-400 border border-sky-500/30"
                  : "text-slate-300 hover:bg-slate-900 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4" />
                Admin &amp; Drivers
              </span>
              <span className="text-[11px] text-slate-500 font-mono">
                {staffUsers.length}
              </span>
            </button>

            <button
              id="admin-tab-coverage"
              type="button"
              onClick={() => setActiveTab("coverage")}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition ${
                activeTab === "coverage"
                  ? "bg-sky-500/15 text-sky-400 border border-sky-500/30"
                  : "text-slate-300 hover:bg-slate-900 hover:text-white"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Sliders className="w-4 h-4" />
                Peak Dates, Counties &amp; I/O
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
              onClick={() => setShowBlockoutModal(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-amber-300 hover:bg-slate-900 transition"
            >
              <Lock className="w-4 h-4" />
              Block-Book Trailer Dates
            </button>
            <button
              type="button"
              onClick={() => setShowAddUnitModal(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-300 hover:bg-slate-900 transition"
            >
              <Plus className="w-4 h-4" />
              Add Physical Trailer Unit
            </button>
          </div>
        </div>

        {/* Bottom Portal Jump & Admin Profile */}
        <div className="p-3 border-t border-slate-800 space-y-2 bg-slate-900/50">
          <p className="px-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            External Portals
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() =>
                handleSwitchPortal("customer-cotswold-events", "/portal")
              }
              className="flex items-center justify-center gap-1 px-2 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold transition"
            >
              Customer UI
              <ExternalLink className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (hasDriverAccess(currentUser)) {
                  router.push("/driver");
                } else {
                  handleSwitchPortal("driver-marcus-vance", "/driver");
                }
              }}
              className="flex items-center justify-center gap-1 px-2 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold transition"
            >
              Driver App
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between px-1">
            <div className="truncate">
              <p className="text-xs font-bold text-white truncate">
                {currentUser?.firstName || "Dan"}{" "}
                {currentUser?.lastName || "Kershaw"}
              </p>
              <p className="text-[10px] text-slate-400 truncate">
                {currentUser?.email || "dankershaw4@gmail.com"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                logout();
                router.push("/login");
              }}
              title="Sign Out"
              className="p-1.5 rounded hover:bg-slate-800 text-slate-400 hover:text-red-400 transition"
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
              {activeTab === "overview" && "Fleet Utilization & Revenue Analytics"}
              {activeTab === "bookings" && "Bookings Control & Driver Dispatch"}
              {activeTab === "calendar" &&
                "Fleet Resource Gantt & Schedule Calendar"}
              {activeTab === "fleet" &&
                "Physical Trailer Stock & Maintenance Block-Outs"}
              {activeTab === "categories" &&
                "CoolHire Trailer Categories & Tiered Pricing"}
              {activeTab === "customers" &&
                "Customer Management & Account Dossiers"}
              {activeTab === "admins" &&
                "Admin & Driver Access Management"}
              {activeTab === "coverage" &&
                "Peak Dates, Delivery Counties & Data Backup"}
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
            <button
              type="button"
              onClick={() => reseedDefaultData()}
              title="Reset / Re-sync Default Seed Data to Firestore"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-medium transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Sync DB
            </button>
          </div>
        </header>

        {/* Workspace Body */}
        <div className="p-6 flex-1 overflow-y-auto space-y-4">
          {/* VIEW 1: HIGH-DENSITY BOOKINGS & DISPATCH DATA GRID */}
          {activeTab === "bookings" && (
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
                    onClick={() => setStatusFilter("ALL")}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold transition ${
                      statusFilter === "ALL"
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
                        Drop-Off / Pick-Up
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
                    {filteredBookings.map((bk) => (
                      <tr
                        key={bk.id}
                        className={`hover:bg-slate-50/90 align-top ${
                          bk.status === "Pending Approval" ||
                          bk.status === "Change Requested"
                            ? "bg-amber-50/30"
                            : ""
                        }`}
                      >
                        {/* Col 1: Ref & Status Dropdown */}
                        <td className="py-3 px-3 whitespace-nowrap space-y-1.5">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-slate-900 bg-slate-100 border border-slate-300 px-1.5 py-0.5 rounded">
                              {bk.bookingReference}
                            </span>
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
                              IN:
                            </span>{" "}
                            {bk.dropOffDate}
                          </div>
                          <div className="font-semibold text-slate-900">
                            <span className="text-indigo-700 font-bold">
                              OUT:
                            </span>{" "}
                            {bk.pickUpDate}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {bk.hireDays} {bk.hireDays === 1 ? "night" : "nights"}
                          </div>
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
                        <td className="py-3 px-3 space-y-1.5 min-w-[210px]">
                          {bk.trailers.map((tr) => {
                            const categoryUnits = units.filter(
                              (u) => u.categoryId === tr.categoryId
                            );
                            return (
                              <div
                                key={tr.itemId}
                                className="p-1.5 rounded bg-slate-50 border border-slate-200 space-y-1"
                              >
                                <div className="flex items-center justify-between gap-1 text-[10px]">
                                  <span className="font-bold text-slate-800 truncate">
                                    {tr.categoryName}
                                  </span>
                                  <span className="text-[#12458D] font-semibold shrink-0">
                                    {tr.storageTemperature.split(" ")[0]}
                                  </span>
                                </div>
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
                                  className="w-full rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[11px] font-mono font-bold text-slate-900"
                                >
                                  <option value="">-- Unassigned --</option>
                                  {categoryUnits.map((u) => (
                                    <option key={u.id} value={u.id}>
                                      #{u.unitCode} ({u.registrationPlate})
                                    </option>
                                  ))}
                                </select>
                              </div>
                            );
                          })}
                        </td>

                        {/* Col 6: Driver Allocation */}
                        <td className="py-3 px-3 space-y-1.5 min-w-[185px]">
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] font-bold text-slate-400 w-7">
                              DEL:
                            </span>
                            <select
                              aria-label="Delivery Driver"
                              value={bk.deliveryDriverId || ""}
                              onChange={(e) =>
                                handleAssignDeliveryDriver(bk, e.target.value)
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
                                handleAssignCollectionDriver(bk, e.target.value)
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
                        </td>

                        {/* Col 7: Financials & POD Status */}
                        <td className="py-3 px-3 text-right whitespace-nowrap space-y-1">
                          <div className="font-mono font-extrabold text-slate-900 text-sm">
                            £{bk.totalPrice.toFixed(2)}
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
                              title="Inspect all 24 booking fields & POD signatures"
                              className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold inline-flex items-center gap-1 transition"
                            >
                              <Eye className="w-3 h-3" />
                              Inspect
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
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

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
                                onChange={(e) =>
                                  saveUnit({
                                    ...u,
                                    status: e.target.value as TrailerUnitStatus,
                                  })
                                }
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
                                <button
                                  type="button"
                                  onClick={() => setUnitToDelete(u)}
                                  className="text-slate-400 hover:text-red-600 p-1"
                                  title="Remove unit"
                                >
                                  <Trash2 className="w-4 h-4" />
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
                ? previewCalc.netLineTotal + previewCat.deliveryFee
                : 0;
            const previewVat = Number((previewNetWithDelivery * 0.2).toFixed(2));
            const previewTotalIncVat = Number(
              (previewNetWithDelivery + previewVat).toFixed(2)
            );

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
                      <span className="font-bold text-slate-900 block">Deposit (Fixed / Unit)</span>
                      <span className="text-slate-600">
                        Refundable security deposit per trailer. <strong>VAT-exempt</strong> &amp; shown separately.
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
                              VAT (20%)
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
                              Deposit (No VAT)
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

          {/* VIEW 0: FLEET ANALYTICS & UTILIZATION */}
          {activeTab === "overview" && <FleetAnalyticsPanel />}

          {/* VIEW 6: ADMIN & DRIVER MANAGEMENT */}
          {activeTab === "admins" && (
            <AdminStaffManager
              staffUsers={staffUsers}
              currentUser={currentUser}
              onSaveStaff={saveUserProfile}
              onDeleteStaff={deleteUserProfile}
            />
          )}

          {/* VIEW 7: PEAK DATES, COUNTIES & DATA I/O */}
          {activeTab === "coverage" && <FridgeBridgeSettingsManager />}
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

      {/* Modal: Confirm Remove Unit */}
      {unitToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl border border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              Remove Unit #{unitToDelete.unitCode}?
            </h3>
            <p className="text-xs text-slate-600">
              Are you sure you want to permanently remove{" "}
              <strong>{unitToDelete.name}</strong> from your fleet?
            </p>
            {bookings.some(
              (b) =>
                b.status !== "Cancelled" &&
                b.status !== "Completed" &&
                b.trailers.some((t) => t.allocatedUnitId === unitToDelete.id)
            ) && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-900">
                <strong>Warning:</strong> This unit has active or upcoming
                bookings allocated to it. Consider setting its status to{" "}
                <strong>Retired</strong> instead or reallocating those bookings
                first.
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setUnitToDelete(null)}
                className="px-3 py-1.5 rounded border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteUnit(unitToDelete.id);
                  setUnitToDelete(null);
                }}
                className="px-3 py-1.5 rounded bg-red-600 text-white text-xs font-bold hover:bg-red-700"
              >
                Remove Unit
              </button>
            </div>
          </div>
        </div>
      )}

      <AdminPhoneBookingModal
        isOpen={showPhoneBookingModal}
        onClose={() => setShowPhoneBookingModal(false)}
      />
    </div>
  );
}
