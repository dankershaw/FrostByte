"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useFrostByte } from "@/context/FrostByteContext";
import {
  Booking,
  BookingStatus,
  TrailerBlockout,
  TrailerUnit,
  TrailerUnitStatus,
  UserProfile,
} from "@/types";
import { datesOverlap } from "@/lib/availability";
import { BookingDetailModal } from "@/components/BookingDetailModal";
import {
  LayoutDashboard,
  Calendar,
  Boxes,
  Users,
  CheckCircle2,
  XCircle,
  Truck,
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
} from "lucide-react";

type AdminTab = "bookings" | "calendar" | "fleet" | "users";

const ALL_STATUSES: BookingStatus[] = [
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
  const {
    currentUser,
    categories,
    units,
    bookings,
    blockouts,
    users,
    saveBooking,
    deleteBooking,
    saveUnit,
    deleteUnit,
    saveBlockout,
    deleteBlockout,
    saveUserProfile,
    deleteUserProfile,
    reseedDefaultData,
  } = useFrostByte();

  const [activeTab, setActiveTab] = useState<AdminTab>("bookings");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBookingForModal, setSelectedBookingForModal] =
    useState<Booking | null>(null);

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

  // New Customer / Driver Modal State
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [newUserRole, setNewUserRole] = useState<"customer" | "driver" | "admin">(
    "customer"
  );
  const [newUserFirst, setNewUserFirst] = useState("");
  const [newUserLast, setNewUserLast] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPhone, setNewUserPhone] = useState("");
  const [newUserCompany, setNewUserCompany] = useState("");
  const [newUserStreet, setNewUserStreet] = useState("");
  const [newUserCity, setNewUserCity] = useState("");
  const [newUserCounty, setNewUserCounty] = useState("");
  const [newUserPostCode, setNewUserPostCode] = useState("");
  const [newUserVehicleReg, setNewUserVehicleReg] = useState("");

  const drivers = useMemo(
    () => users.filter((u) => u.role === "driver"),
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

  // Update Driver Assignment (Delivery Driver defaults Collection Driver as well if Collection Driver wasn't set)
  const handleAssignDeliveryDriver = async (
    bk: Booking,
    driverId: string
  ) => {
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
    };
    await saveUnit(unit);
    setShowAddUnitModal(false);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const profile: UserProfile = {
      uid: `${newUserRole}-${Date.now()}`,
      email: newUserEmail.trim(),
      firstName: newUserFirst.trim(),
      lastName: newUserLast.trim(),
      phone: newUserPhone.trim(),
      role: newUserRole,
      companyName: newUserCompany.trim() || undefined,
      invoiceAddress: newUserStreet
        ? {
            street1: newUserStreet.trim(),
            city: newUserCity.trim(),
            county: newUserCounty.trim(),
            postCode: newUserPostCode.trim(),
          }
        : undefined,
      vehicleReg: newUserVehicleReg.trim() || undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await saveUserProfile(profile);
    setShowAddUserModal(false);
    setNewUserFirst("");
    setNewUserLast("");
    setNewUserEmail("");
    setNewUserPhone("");
    setNewUserCompany("");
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

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Admin Header */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-400 text-slate-950">
              <LayoutDashboard className="w-3.5 h-3.5" />
              Administrator Operations Console
            </span>
            <span className="text-xs text-slate-300">
              Signed in as{" "}
              <strong className="text-white">
                {currentUser?.email || "dankershaw4@gmail.com"}
              </strong>
            </span>
          </div>
          <h1 className="text-2xl font-bold mt-1.5">
            FrostByte Fleet, Booking & Driver Allocation Suite
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowBlockoutModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition"
          >
            <Lock className="w-3.5 h-3.5" />
            Block-Out Trailer Dates
          </button>
          <Link
            href="/book"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            Create Customer Booking
          </Link>
          <button
            type="button"
            onClick={() => reseedDefaultData()}
            title="Reset / Re-sync Demo Fleet & Bookings in Firestore"
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Sync Seed Data
          </button>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
            Awaiting Admin Action
          </span>
          <p className="text-3xl font-extrabold text-slate-900 mt-1">
            {kpis.pending}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Pending approvals & change requests
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-[#12458D]">
            Active & Confirmed Hires
          </span>
          <p className="text-3xl font-extrabold text-slate-900 mt-1">
            {kpis.activeHires}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Allocated or currently on customer site
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            Operational Trailer Fleet
          </span>
          <p className="text-3xl font-extrabold text-slate-900 mt-1">
            {kpis.availableFleet} / {units.length}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Physical units across {categories.length} CoolHire categories
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Booked Hire Value (inc. VAT)
          </span>
          <p className="text-3xl font-extrabold text-[#12458D] mt-1">
            £{kpis.totalRevenue.toFixed(2)}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Total active & completed bookings
          </p>
        </div>
      </div>

      {/* Admin Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          id="admin-tab-bookings"
          type="button"
          onClick={() => setActiveTab("bookings")}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
            activeTab === "bookings"
              ? "bg-[#12458D] text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <LayoutDashboard className="w-4 h-4" />
          Bookings & Driver Allocation ({bookings.length})
        </button>

        <button
          id="admin-tab-calendar"
          type="button"
          onClick={() => setActiveTab("calendar")}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
            activeTab === "calendar"
              ? "bg-[#12458D] text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Calendar className="w-4 h-4" />
          Fleet Calendar & Gantt Timeline
        </button>

        <button
          id="admin-tab-fleet"
          type="button"
          onClick={() => setActiveTab("fleet")}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
            activeTab === "fleet"
              ? "bg-[#12458D] text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Boxes className="w-4 h-4" />
          Trailer Stock, Inventory & Block-Outs ({units.length})
        </button>

        <button
          id="admin-tab-users"
          type="button"
          onClick={() => setActiveTab("users")}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
            activeTab === "users"
              ? "bg-[#12458D] text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Users className="w-4 h-4" />
          Customers & Drivers ({users.length})
        </button>
      </div>

      {/* TAB 1: BOOKINGS & DRIVER ALLOCATION */}
      {activeTab === "bookings" && (
        <div className="space-y-4">
          {/* Filters & Search */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by booking ref, customer name, company, event, or postcode..."
                className="w-full rounded-xl border border-slate-300 pl-9 pr-4 py-2 text-xs text-slate-900"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStatusFilter("ALL")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  statusFilter === "ALL"
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                All ({bookings.length})
              </button>
              {ALL_STATUSES.map((st) => {
                const count = bookings.filter((b) => b.status === st).length;
                if (count === 0 && st !== "Pending Approval") return null;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                      statusFilter === st
                        ? "bg-[#12458D] text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {st} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bookings List */}
          <div className="space-y-4">
            {filteredBookings.map((bk) => (
              <div
                key={bk.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
              >
                {/* Top Row: Reference, Status Controls & Price */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-xs font-extrabold px-2.5 py-1 rounded bg-slate-900 text-white">
                      {bk.bookingReference}
                    </span>
                    <select
                      aria-label="Booking Status"
                      value={bk.status}
                      onChange={(e) =>
                        saveBooking({
                          ...bk,
                          status: e.target.value as BookingStatus,
                        })
                      }
                      className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-bold text-slate-900 bg-slate-50"
                    >
                      {ALL_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          Status: {st}
                        </option>
                      ))}
                    </select>

                    {bk.status === "Pending Approval" && (
                      <button
                        type="button"
                        onClick={() => handleApproveBooking(bk)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve & Confirm Booking
                      </button>
                    )}

                    {bk.deliveryProof && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                        ✓ Delivery POD Signed ({bk.deliveryProof.signeeName})
                      </span>
                    )}
                    {bk.collectionProof && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold">
                        ✓ Collection POD Signed ({bk.collectionProof.signeeName})
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="text-[11px] text-slate-500 block">
                        {bk.hireDays} Days (inc. VAT)
                      </span>
                      <span className="text-lg font-extrabold text-[#12458D]">
                        £{bk.totalPrice.toFixed(2)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedBookingForModal(bk)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      All 24 Fields & POD
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteBooking(bk.id)}
                      title="Delete booking"
                      className="p-2 rounded-xl border border-slate-200 text-slate-400 hover:text-red-600 hover:border-red-200 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Middle Grid: Customer, Dates/Site, Unit Allocation, Driver Dispatch */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
                  {/* Col 1: Customer & Event */}
                  <div className="lg:col-span-3 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Customer & Event
                    </span>
                    <p className="font-bold text-slate-900 text-sm">
                      {bk.customerFirstName} {bk.customerLastName}
                    </p>
                    {bk.companyName && (
                      <p className="font-semibold text-[#12458D]">
                        {bk.companyName}
                      </p>
                    )}
                    <p className="text-slate-600">
                      {bk.customerPhone} • {bk.customerEmail}
                    </p>
                    {bk.eventName && (
                      <p className="text-slate-800 font-medium pt-1">
                        Event: {bk.eventName}
                      </p>
                    )}
                  </div>

                  {/* Col 2: Dates & Site Conditions */}
                  <div className="lg:col-span-3 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Schedule & Delivery Location
                    </span>
                    <p className="font-bold text-slate-900">
                      Drop-Off: {bk.dropOffDate} → Pick-Up: {bk.pickUpDate}
                    </p>
                    <p className="text-slate-700 font-medium">
                      {bk.deliveryAddress.street1}, {bk.deliveryAddress.city},{" "}
                      <strong>{bk.deliveryAddress.postCode}</strong>
                    </p>
                    <p className="text-slate-500">
                      Access: <strong>{bk.locationAccess}</strong> • Surface:{" "}
                      <strong>{bk.surfaceType}</strong> ({bk.surfaceLevel})
                    </p>
                  </div>

                  {/* Col 3: Physical Trailer Unit Allocation Control */}
                  <div className="lg:col-span-3 space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Allocated Physical Trailer Unit(s)
                    </span>
                    {bk.trailers.map((tr) => {
                      const categoryUnits = units.filter(
                        (u) => u.categoryId === tr.categoryId
                      );
                      return (
                        <div
                          key={tr.itemId}
                          className="p-2 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-800 truncate">
                              {tr.categoryName}
                            </span>
                            <span className="text-[10px] text-[#12458D] font-semibold flex items-center gap-0.5">
                              <ThermometerSnowflake className="w-3 h-3" />
                              {tr.storageTemperature}
                            </span>
                          </div>
                          <select
                            aria-label="Allocated Physical Unit"
                            value={tr.allocatedUnitId || ""}
                            onChange={(e) =>
                              handleSwapAllocatedUnit(
                                bk,
                                tr.itemId,
                                e.target.value
                              )
                            }
                            className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-900"
                          >
                            <option value="">-- Unassigned --</option>
                            {categoryUnits.map((u) => (
                              <option key={u.id} value={u.id}>
                                Unit #{u.unitCode} — {u.name} ({u.status})
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>

                  {/* Col 4: Delivery & Collection Driver Allocation */}
                  <div className="lg:col-span-3 space-y-2 bg-sky-50/60 p-3 rounded-xl border border-sky-200/80">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#12458D] flex items-center gap-1">
                      <Truck className="w-3.5 h-3.5" />
                      Driver Dispatch Allocation
                    </span>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                        Delivery Driver
                      </label>
                      <select
                        aria-label="Delivery Driver"
                        value={bk.deliveryDriverId || ""}
                        onChange={(e) =>
                          handleAssignDeliveryDriver(bk, e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
                      >
                        <option value="">-- Assign Delivery Driver --</option>
                        {drivers.map((drv) => (
                          <option key={drv.uid} value={drv.uid}>
                            {drv.firstName} {drv.lastName} (
                            {drv.vehicleReg?.split(" ")[0] || "Driver"})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                        Collection Driver
                      </label>
                      <select
                        aria-label="Collection Driver"
                        value={
                          bk.collectionDriverId || bk.deliveryDriverId || ""
                        }
                        onChange={(e) =>
                          handleAssignCollectionDriver(bk, e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
                      >
                        <option value="">-- Assign Collection Driver --</option>
                        {drivers.map((drv) => (
                          <option key={drv.uid} value={drv.uid}>
                            {drv.firstName} {drv.lastName}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {bk.customerChangeRequestNote && (
                  <div className="p-3 rounded-xl bg-purple-50 border border-purple-200 text-xs text-purple-950 flex items-center justify-between">
                    <span>
                      <strong>Customer Change Request:</strong>{" "}
                      {bk.customerChangeRequestNote}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        saveBooking({
                          ...bk,
                          status: "Confirmed",
                          customerChangeRequestNote: undefined,
                        })
                      }
                      className="px-2.5 py-1 rounded bg-purple-700 text-white font-bold text-[11px]"
                    >
                      Mark Resolved
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: DUAL CALENDAR & RESOURCE TIMELINE */}
      {activeTab === "calendar" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Fleet Availability Calendar & Resource Gantt Timeline
              </h2>
              <p className="text-xs text-slate-500">
                Inspect all physical units across dates, view active customer
                hires, pending holds, and manual maintenance block-outs
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setCalendarMode("gantt")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    calendarMode === "gantt"
                      ? "bg-[#12458D] text-white"
                      : "text-slate-600"
                  }`}
                >
                  Unit Resource Timeline (Gantt)
                </button>
                <button
                  type="button"
                  onClick={() => setCalendarMode("month")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    calendarMode === "month"
                      ? "bg-[#12458D] text-white"
                      : "text-slate-600"
                  }`}
                >
                  Daily Schedule Grid
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => shiftTimeline(-7)}
                  className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50"
                  title="Previous 7 days"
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
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold hover:bg-slate-50"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => shiftTimeline(7)}
                  className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50"
                  title="Next 7 days"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-emerald-500" />
              Confirmed / Allocated / On Hire
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-amber-400" />
              Pending Approval (Auto-Allocated Hold)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-red-500" />
              Manual Admin Maintenance / Block-Out
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-slate-400" />
              Completed Past Hire
            </span>
          </div>

          {calendarMode === "gantt" ? (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full border-collapse text-xs min-w-[900px]">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                    <th className="py-3 px-3 text-left font-bold w-56 sticky left-0 bg-slate-100 z-10 border-r border-slate-200">
                      Physical Trailer Unit
                    </th>
                    {timelineDays.map((day) => {
                      const dObj = new Date(day + "T00:00:00");
                      const isToday = day === todayIso;
                      return (
                        <th
                          key={day}
                          className={`py-2 px-1.5 text-center font-semibold border-r border-slate-200 ${
                            isToday ? "bg-sky-100 text-[#12458D]" : ""
                          }`}
                        >
                          <div className="text-[10px] uppercase text-slate-500">
                            {dObj.toLocaleDateString("en-GB", {
                              weekday: "short",
                            })}
                          </div>
                          <div className="font-bold">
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
                    <tr key={unit.id} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 sticky left-0 bg-white z-10 border-r border-slate-200">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-slate-900">
                            #{unit.unitCode}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                            {unit.registrationPlate}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">
                          {unit.categoryName}
                        </p>
                      </td>

                      {timelineDays.map((day) => {
                        // Find booking on this day for this unit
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
                            datesOverlap(day, day, bl.startDate, bl.endDate)
                        );

                        return (
                          <td
                            key={day}
                            className="p-1 border-r border-slate-100 text-center align-middle h-14"
                          >
                            {matchedBlockout ? (
                              <div
                                title={`BLOCKED: ${matchedBlockout.reason} (${matchedBlockout.startDate} to ${matchedBlockout.endDate})`}
                                className="w-full h-full rounded-md bg-red-500 text-white p-1 flex flex-col justify-center text-[10px] font-bold leading-tight overflow-hidden"
                              >
                                <span className="truncate">BLOCKED</span>
                              </div>
                            ) : matchedBooking ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedBookingForModal(matchedBooking)
                                }
                                title={`${matchedBooking.bookingReference} - ${matchedBooking.customerFirstName} ${matchedBooking.customerLastName} (${matchedBooking.status})`}
                                className={`w-full h-full rounded-md p-1 flex flex-col justify-center text-[10px] font-bold leading-tight overflow-hidden transition ${
                                  matchedBooking.status === "Pending Approval"
                                    ? "bg-amber-400 text-slate-950 hover:bg-amber-500"
                                    : matchedBooking.status === "Completed"
                                    ? "bg-slate-400 text-white"
                                    : "bg-emerald-600 text-white hover:bg-emerald-700"
                                }`}
                              >
                                <span className="truncate">
                                  {matchedBooking.customerLastName}
                                </span>
                                <span className="text-[9px] opacity-90 truncate">
                                  {matchedBooking.bookingReference.slice(-4)}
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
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
                    className="rounded-xl border border-slate-200 p-3 bg-slate-50/50 space-y-2 min-h-[160px]"
                  >
                    <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                      <span className="text-xs font-bold text-slate-900">
                        {dObj.toLocaleDateString("en-GB", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                      <span className="text-[10px] text-slate-400">{day}</span>
                    </div>

                    <div className="space-y-1.5 text-[11px]">
                      {dayDeliveries.map((b) => (
                        <button
                          key={`del-${b.id}`}
                          type="button"
                          onClick={() => setSelectedBookingForModal(b)}
                          className="w-full text-left p-1.5 rounded bg-emerald-100 text-emerald-950 border border-emerald-300 font-semibold block truncate"
                        >
                          ↓ Drop: {b.customerLastName} (
                          {b.trailers
                            .map((t) => t.allocatedUnitCode)
                            .join(", ")}
                          )
                        </button>
                      ))}

                      {dayCollections.map((b) => (
                        <button
                          key={`col-${b.id}`}
                          type="button"
                          onClick={() => setSelectedBookingForModal(b)}
                          className="w-full text-left p-1.5 rounded bg-indigo-100 text-indigo-950 border border-indigo-300 font-semibold block truncate"
                        >
                          ↑ Pick: {b.customerLastName} (
                          {b.trailers
                            .map((t) => t.allocatedUnitCode)
                            .join(", ")}
                          )
                        </button>
                      ))}

                      {dayActive.map((b) => (
                        <button
                          key={`act-${b.id}`}
                          type="button"
                          onClick={() => setSelectedBookingForModal(b)}
                          className="w-full text-left p-1 rounded bg-sky-100/80 text-[#12458D] text-[10px] font-medium block truncate"
                        >
                          • On Hire: {b.customerLastName}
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

      {/* TAB 3: FLEET STOCK, PHYSICAL UNITS & MANUAL BLOCK-OUTS */}
      {activeTab === "fleet" && (
        <div className="space-y-6">
          {/* Physical Trailer Units Section */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Physical Trailer Fleet Stock ({units.length} Units)
                </h2>
                <p className="text-xs text-slate-500">
                  Add or remove physical units, update registration plates, or
                  place units into Maintenance
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowBlockoutModal(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold"
                >
                  <Lock className="w-3.5 h-3.5" />
                  Manual Date Block-Out
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddUnitModal(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#12458D] text-white text-xs font-bold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Physical Trailer Unit
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                    <th className="py-3 px-4 font-bold">Unit ID</th>
                    <th className="py-3 px-4 font-bold">CoolHire Category</th>
                    <th className="py-3 px-4 font-bold">Fleet Name & Serial</th>
                    <th className="py-3 px-4 font-bold">Reg Plate</th>
                    <th className="py-3 px-4 font-bold">Operational Status</th>
                    <th className="py-3 px-4 font-bold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {units.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-extrabold text-slate-900">
                        #{u.unitCode}
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#12458D]">
                        {u.categoryName}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {u.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          S/N: {u.serialNumber} • Last Service:{" "}
                          {u.lastServicedDate}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded bg-amber-100 border border-amber-300 text-slate-900 font-bold">
                          {u.registrationPlate}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label="Unit Status"
                          value={u.status}
                          onChange={(e) =>
                            saveUnit({
                              ...u,
                              status: e.target.value as TrailerUnitStatus,
                            })
                          }
                          className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                            u.status === "Available"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                              : u.status === "Maintenance"
                              ? "bg-red-50 text-red-800 border-red-300"
                              : "bg-sky-50 text-[#12458D] border-sky-300"
                          }`}
                        >
                          <option value="Available">Available</option>
                          <option value="On Hire">On Hire</option>
                          <option value="Maintenance">Maintenance</option>
                          <option value="Retired">Retired</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => deleteUnit(u.id)}
                          className="text-slate-400 hover:text-red-600 p-1"
                          title="Remove trailer unit"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Active Manual Block-Outs List */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Wrench className="w-4 h-4 text-amber-600" />
              Active Manual Maintenance & Date Block-Outs ({blockouts.length})
            </h3>
            {blockouts.length === 0 ? (
              <p className="text-xs text-slate-500">
                No manual date block-outs currently active.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {blockouts.map((bl) => (
                  <div
                    key={bl.id}
                    className="p-4 rounded-xl border border-red-200 bg-red-50/50 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="px-2 py-0.5 rounded bg-red-600 text-white font-bold">
                        Unit #{bl.unitCode}
                      </span>
                      <span className="ml-2 font-bold text-slate-900">
                        {bl.startDate} → {bl.endDate}
                      </span>
                      <p className="text-slate-700 mt-1">{bl.reason}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteBlockout(bl.id)}
                      className="p-2 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-100"
                      title="Remove block-out"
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

      {/* TAB 4: CUSTOMERS & DRIVERS */}
      {activeTab === "users" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Customer Accounts & Fleet Drivers
              </h2>
              <p className="text-xs text-slate-500">
                Register new customers on their behalf, onboard new towing
                drivers, or update account roles
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAddUserModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#12458D] text-white text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Customer or Driver
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                  <th className="py-3 px-4 font-bold">Name & Company</th>
                  <th className="py-3 px-4 font-bold">Email & Phone</th>
                  <th className="py-3 px-4 font-bold">Role</th>
                  <th className="py-3 px-4 font-bold">
                    Address / Towing Vehicle
                  </th>
                  <th className="py-3 px-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {users.map((usr) => (
                  <tr key={usr.uid} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">
                        {usr.firstName} {usr.lastName}
                      </div>
                      {usr.companyName && (
                        <div className="text-slate-500">{usr.companyName}</div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-800">
                        {usr.email}
                      </div>
                      <div className="text-slate-500">{usr.phone}</div>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        aria-label="User Role"
                        value={usr.role}
                        onChange={(e) =>
                          saveUserProfile({
                            ...usr,
                            role: e.target.value as
                              | "customer"
                              | "driver"
                              | "admin",
                          })
                        }
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold bg-white text-slate-900"
                      >
                        <option value="customer">Customer</option>
                        <option value="driver">Driver</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {usr.role === "driver"
                        ? usr.vehicleReg || "Fleet Towing Vehicle"
                        : usr.invoiceAddress
                        ? `${usr.invoiceAddress.street1}, ${usr.invoiceAddress.city} (${usr.invoiceAddress.postCode})`
                        : "—"}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => deleteUserProfile(usr.uid)}
                        className="text-slate-400 hover:text-red-600 p-1"
                        title="Delete user"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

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
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200"
          >
            <h3 className="text-base font-bold text-slate-900">
              Manually Block-Book Trailer Unit
            </h3>
            <p className="text-xs text-slate-500">
              Blocked units cannot be auto-allocated to online customer bookings
              during the selected dates.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Select Physical Trailer Unit
              </label>
              <select
                value={blockUnitId}
                onChange={(e) => setBlockUnitId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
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
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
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
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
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
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowBlockoutModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold"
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
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200"
          >
            <h3 className="text-base font-bold text-slate-900">
              Add Physical Trailer Unit to Fleet Stock
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Unit Code *
                </label>
                <input
                  type="text"
                  required
                  value={newUnitCode}
                  onChange={(e) => setNewUnitCode(e.target.value)}
                  placeholder="FB-501"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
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
                  placeholder="FB26 CHL"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                CoolHire Trailer Category *
              </label>
              <select
                value={newUnitCategoryId}
                onChange={(e) => setNewUnitCategoryId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (£{c.dailyRate}/day)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Unit Description / Fleet Nickname *
              </label>
              <input
                type="text"
                required
                value={newUnitName}
                onChange={(e) => setNewUnitName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Chassis Serial Number
              </label>
              <input
                type="text"
                value={newUnitSerial}
                onChange={(e) => setNewUnitSerial(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddUnitModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#12458D] text-white text-xs font-bold"
              >
                Add Trailer to Stock
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Add Customer or Driver */}
      {showAddUserModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleCreateUser}
            className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200"
          >
            <h3 className="text-base font-bold text-slate-900">
              Register New Customer or Fleet Driver
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Account Role
              </label>
              <select
                value={newUserRole}
                onChange={(e) =>
                  setNewUserRole(
                    e.target.value as "customer" | "driver" | "admin"
                  )
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              >
                <option value="customer">Customer Account</option>
                <option value="driver">Fleet Towing Driver</option>
                <option value="admin">System Administrator</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  First Name *
                </label>
                <input
                  type="text"
                  required
                  value={newUserFirst}
                  onChange={(e) => setNewUserFirst(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Last Name *
                </label>
                <input
                  type="text"
                  required
                  value={newUserLast}
                  onChange={(e) => setNewUserLast(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={newUserPhone}
                  onChange={(e) => setNewUserPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
            </div>

            {newUserRole === "driver" ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Towing Vehicle Registration & Model
                </label>
                <input
                  type="text"
                  value={newUserVehicleReg}
                  onChange={(e) => setNewUserVehicleReg(e.target.value)}
                  placeholder="e.g. LR25 TOW (Land Rover Defender)"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
            ) : (
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Company Name
                  </label>
                  <input
                    type="text"
                    value={newUserCompany}
                    onChange={(e) => setNewUserCompany(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Invoice Street Address
                  </label>
                  <input
                    type="text"
                    value={newUserStreet}
                    onChange={(e) => setNewUserStreet(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newUserCity}
                    onChange={(e) => setNewUserCity(e.target.value)}
                    placeholder="City"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                  <input
                    type="text"
                    value={newUserCounty}
                    onChange={(e) => setNewUserCounty(e.target.value)}
                    placeholder="County"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                  <input
                    type="text"
                    value={newUserPostCode}
                    onChange={(e) => setNewUserPostCode(e.target.value)}
                    placeholder="Post Code"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddUserModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#12458D] text-white text-xs font-bold"
              >
                Save Account
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
