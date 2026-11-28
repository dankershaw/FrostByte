"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useFrostByte } from "@/context/FrostByteContext";
import { Booking } from "@/types";
import { BookingDetailModal } from "@/components/BookingDetailModal";
import {
  CalendarPlus,
  Clock,
  CheckCircle2,
  MapPin,
  ThermometerSnowflake,
  Truck,
  FileText,
  XCircle,
  MessageSquarePlus,
  UserCheck,
  Building2,
  Eye,
  History,
  Calendar,
} from "lucide-react";

type TabType = "current" | "future" | "past" | "profile";

export default function CustomerPortalPage() {
  const {
    currentUser,
    users,
    bookings,
    saveBooking,
    saveUserProfile,
    switchPreviewUser,
  } = useFrostByte();

  const [activeTab, setActiveTab] = useState<TabType>("current");
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [changeRequestModalBooking, setChangeRequestModalBooking] =
    useState<Booking | null>(null);
  const [changeNote, setChangeNote] = useState("");
  const [profileSavedToast, setProfileSavedToast] = useState(false);

  // If no user is currently selected or logged in, default to the primary demo customer or allow switching
  const customerList = useMemo(
    () => users.filter((u) => u.role === "customer"),
    [users]
  );

  const activeCustomer = useMemo(() => {
    if (currentUser && currentUser.role === "customer") return currentUser;
    return customerList[0] || currentUser;
  }, [currentUser, customerList]);

  // Filter bookings belonging to the active customer (matching UID or email)
  const myBookings = useMemo(() => {
    if (!activeCustomer) return [];
    return bookings.filter(
      (b) =>
        b.customerId === activeCustomer.uid ||
        b.customerEmail.toLowerCase() === activeCustomer.email.toLowerCase()
    );
  }, [bookings, activeCustomer]);

  const [todayStr, setTodayStr] = useState("2025-11-28");
  React.useEffect(() => {
    setTodayStr(new Date().toISOString().split("T")[0]);
  }, []);

  const categorizedBookings = useMemo(() => {
    const past: Booking[] = [];
    const current: Booking[] = [];
    const future: Booking[] = [];

    myBookings.forEach((bk) => {
      if (bk.status === "Completed" || bk.status === "Cancelled") {
        past.push(bk);
      } else if (bk.pickUpDate < todayStr) {
        past.push(bk);
      } else if (
        bk.status === "Delivered / On Hire" ||
        bk.status === "Out for Delivery" ||
        bk.status === "Collection Scheduled" ||
        (bk.dropOffDate <= todayStr && bk.pickUpDate >= todayStr)
      ) {
        current.push(bk);
      } else {
        future.push(bk);
      }
    });

    return { past, current, future };
  }, [myBookings, todayStr]);

  // Profile Editor State
  const [firstName, setFirstName] = useState(activeCustomer?.firstName || "");
  const [lastName, setLastName] = useState(activeCustomer?.lastName || "");
  const [phone, setPhone] = useState(activeCustomer?.phone || "");
  const [companyName, setCompanyName] = useState(
    activeCustomer?.companyName || ""
  );
  const [street1, setStreet1] = useState(
    activeCustomer?.invoiceAddress?.street1 || ""
  );
  const [street2, setStreet2] = useState(
    activeCustomer?.invoiceAddress?.street2 || ""
  );
  const [city, setCity] = useState(activeCustomer?.invoiceAddress?.city || "");
  const [county, setCounty] = useState(
    activeCustomer?.invoiceAddress?.county || ""
  );
  const [postCode, setPostCode] = useState(
    activeCustomer?.invoiceAddress?.postCode || ""
  );

  React.useEffect(() => {
    if (activeCustomer) {
      setFirstName(activeCustomer.firstName || "");
      setLastName(activeCustomer.lastName || "");
      setPhone(activeCustomer.phone || "");
      setCompanyName(activeCustomer.companyName || "");
      setStreet1(activeCustomer.invoiceAddress?.street1 || "");
      setStreet2(activeCustomer.invoiceAddress?.street2 || "");
      setCity(activeCustomer.invoiceAddress?.city || "");
      setCounty(activeCustomer.invoiceAddress?.county || "");
      setPostCode(activeCustomer.invoiceAddress?.postCode || "");
    }
  }, [activeCustomer]);

  const handleCancelPendingBooking = async (bk: Booking) => {
    await saveBooking({
      ...bk,
      status: "Cancelled",
      customerChangeRequestNote: "Cancelled directly by customer in portal.",
    });
  };

  const handleSubmitChangeRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!changeRequestModalBooking || !changeNote.trim()) return;
    await saveBooking({
      ...changeRequestModalBooking,
      status: "Change Requested",
      customerChangeRequestNote: changeNote.trim(),
    });
    setChangeRequestModalBooking(null);
    setChangeNote("");
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCustomer) return;
    await saveUserProfile({
      ...activeCustomer,
      firstName,
      lastName,
      phone,
      companyName,
      invoiceAddress: {
        street1,
        street2,
        city,
        county,
        postCode,
      },
    });
    setProfileSavedToast(true);
    setTimeout(() => setProfileSavedToast(false), 3000);
  };

  const getStatusBadgeStyle = (status: Booking["status"]) => {
    switch (status) {
      case "Pending Approval":
        return "bg-amber-100 text-amber-900 border-amber-300";
      case "Confirmed":
      case "Allocated":
        return "bg-sky-100 text-[#12458D] border-sky-300";
      case "Out for Delivery":
      case "Delivered / On Hire":
      case "Collection Scheduled":
        return "bg-emerald-100 text-emerald-900 border-emerald-300";
      case "Completed":
        return "bg-slate-200 text-slate-800 border-slate-300";
      case "Cancelled":
        return "bg-red-100 text-red-800 border-red-300";
      case "Change Requested":
        return "bg-purple-100 text-purple-900 border-purple-300";
      default:
        return "bg-slate-100 text-slate-700";
    }
  };

  const displayedList =
    activeTab === "current"
      ? categorizedBookings.current
      : activeTab === "future"
      ? categorizedBookings.future
      : categorizedBookings.past;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Customer Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-100 text-[#12458D]">
              <UserCheck className="w-3.5 h-3.5" />
              Customer Management Panel
            </span>
            {customerList.length > 1 && (
              <select
                aria-label="Switch Customer Account"
                value={activeCustomer?.uid || ""}
                onChange={(e) => {
                  const found = users.find((u) => u.uid === e.target.value);
                  if (found) switchPreviewUser(found);
                }}
                className="text-xs rounded-lg border border-slate-300 px-2.5 py-1 bg-slate-50 text-slate-800 font-semibold"
              >
                {customerList.map((c) => (
                  <option key={c.uid} value={c.uid}>
                    Viewing: {c.firstName} {c.lastName} (
                    {c.companyName || c.email})
                  </option>
                ))}
              </select>
            )}
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            Welcome back, {activeCustomer?.firstName} {activeCustomer?.lastName}
          </h1>
          <p className="text-xs text-slate-500">
            {activeCustomer?.companyName
              ? `${activeCustomer.companyName} • `
              : ""}
            {activeCustomer?.email} • Manage your past, current, and future
            refrigerated trailer bookings
          </p>
        </div>

        <Link
          href="/book"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#12458D] hover:bg-[#0e3670] text-white text-sm font-bold transition shadow-sm"
        >
          <CalendarPlus className="w-4 h-4" />
          Book New Refrigerated Trailer
        </Link>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab("current")}
          className={`p-5 rounded-2xl border text-left transition ${
            activeTab === "current"
              ? "bg-[#12458D] text-white border-[#12458D] shadow-md"
              : "bg-white text-slate-900 border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-xs font-bold uppercase tracking-wider ${
                activeTab === "current" ? "text-sky-200" : "text-slate-500"
              }`}
            >
              Current / Active Hires
            </span>
            <Clock
              className={`w-5 h-5 ${
                activeTab === "current" ? "text-sky-300" : "text-[#12458D]"
              }`}
            />
          </div>
          <p className="text-3xl font-extrabold mt-2">
            {categorizedBookings.current.length}
          </p>
          <p
            className={`text-xs mt-1 ${
              activeTab === "current" ? "text-sky-100" : "text-slate-500"
            }`}
          >
            Trailers currently on site or out for delivery
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("future")}
          className={`p-5 rounded-2xl border text-left transition ${
            activeTab === "future"
              ? "bg-[#12458D] text-white border-[#12458D] shadow-md"
              : "bg-white text-slate-900 border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-xs font-bold uppercase tracking-wider ${
                activeTab === "future" ? "text-sky-200" : "text-slate-500"
              }`}
            >
              Future Bookings
            </span>
            <Calendar
              className={`w-5 h-5 ${
                activeTab === "future" ? "text-sky-300" : "text-[#12458D]"
              }`}
            />
          </div>
          <p className="text-3xl font-extrabold mt-2">
            {categorizedBookings.future.length}
          </p>
          <p
            className={`text-xs mt-1 ${
              activeTab === "future" ? "text-sky-100" : "text-slate-500"
            }`}
          >
            Upcoming confirmed & pending reservations
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("past")}
          className={`p-5 rounded-2xl border text-left transition ${
            activeTab === "past"
              ? "bg-[#12458D] text-white border-[#12458D] shadow-md"
              : "bg-white text-slate-900 border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span
              className={`text-xs font-bold uppercase tracking-wider ${
                activeTab === "past" ? "text-sky-200" : "text-slate-500"
              }`}
            >
              Past & Completed Hires
            </span>
            <History
              className={`w-5 h-5 ${
                activeTab === "past" ? "text-sky-300" : "text-[#12458D]"
              }`}
            />
          </div>
          <p className="text-3xl font-extrabold mt-2">
            {categorizedBookings.past.length}
          </p>
          <p
            className={`text-xs mt-1 ${
              activeTab === "past" ? "text-sky-100" : "text-slate-500"
            }`}
          >
            Completed bookings with signed POD certificates
          </p>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("current")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === "current"
              ? "bg-[#12458D] text-white"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          Current Bookings ({categorizedBookings.current.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("future")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === "future"
              ? "bg-[#12458D] text-white"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          Future Bookings ({categorizedBookings.future.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("past")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
            activeTab === "past"
              ? "bg-[#12458D] text-white"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          Past Bookings ({categorizedBookings.past.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("profile")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            activeTab === "profile"
              ? "bg-[#12458D] text-white"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          Company & Billing Profile
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === "profile" ? (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs max-w-2xl space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Saved Customer & Invoice Profile
              </h2>
              <p className="text-xs text-slate-500">
                These details automatically pre-fill the CoolHire booking wizard
              </p>
            </div>
            {profileSavedToast && (
              <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                ✓ Profile Saved to Firestore
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                First Name
              </label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Last Name
              </label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Company Name
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Invoice Street Address
              </label>
              <input
                type="text"
                value={street1}
                onChange={(e) => setStreet1(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Address Line 2
              </label>
              <input
                type="text"
                value={street2}
                onChange={(e) => setStreet2(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                City
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                County
              </label>
              <input
                type="text"
                value={county}
                onChange={(e) => setCounty(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Post Code
              </label>
              <input
                type="text"
                value={postCode}
                onChange={(e) => setPostCode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-[#12458D] hover:bg-[#0e3670] text-white text-xs font-bold transition"
          >
            Save Customer Profile
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          {displayedList.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
              <FileText className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-base font-bold text-slate-800">
                No {activeTab} bookings found
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                You don&apos;t have any {activeTab} refrigerated trailer hires
                yet. Click below to book a new chiller or freezer unit online.
              </p>
              <Link
                href="/book"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#12458D] text-white text-xs font-bold"
              >
                <CalendarPlus className="w-4 h-4" />
                Make a Booking Request
              </Link>
            </div>
          ) : (
            displayedList.map((bk) => (
              <div
                key={bk.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-slate-300 transition space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-slate-900 text-white">
                        {bk.bookingReference}
                      </span>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${getStatusBadgeStyle(
                          bk.status
                        )}`}
                      >
                        {bk.status}
                      </span>
                      {bk.deliveryProof && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="w-3 h-3" /> Delivery POD
                          Signed
                        </span>
                      )}
                      {bk.collectionProof && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                          <CheckCircle2 className="w-3 h-3" /> Collection POD
                          Signed
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-1.5">
                      {bk.eventName || "Refrigerated Trailer Hire"}
                    </h3>
                  </div>

                  <div className="text-right">
                    <span className="text-xs text-slate-500 block">
                      Total Hire (inc. VAT)
                    </span>
                    <span className="text-xl font-extrabold text-[#12458D]">
                      £{bk.totalPrice.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Dates, Location & Units */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="space-y-1">
                    <span className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                      Hire Schedule ({bk.hireDays} Days)
                    </span>
                    <p className="font-bold text-slate-900">
                      Drop Off: {bk.dropOffDate}
                    </p>
                    <p className="font-bold text-slate-900">
                      Pick Up: {bk.pickUpDate}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <span className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                      Delivery Site & Access
                    </span>
                    <p className="font-semibold text-slate-800 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#12458D] shrink-0" />
                      {bk.deliveryAddress.street1}, {bk.deliveryAddress.city} (
                      {bk.deliveryAddress.postCode})
                    </p>
                    <p className="text-slate-500">
                      Access: {bk.locationAccess} • Surface: {bk.surfaceType} (
                      {bk.surfaceLevel})
                    </p>
                  </div>

                  <div className="space-y-1">
                    <span className="text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                      Allocated Trailers & Driver
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {bk.trailers.map((tr) => (
                        <span
                          key={tr.itemId}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 text-[#12458D] border border-sky-200 font-semibold"
                        >
                          <ThermometerSnowflake className="w-3 h-3" />
                          {tr.categoryName} (
                          {tr.allocatedUnitCode
                            ? `#${tr.allocatedUnitCode}`
                            : "Pending"}
                          )
                        </span>
                      ))}
                    </div>
                    <p className="text-slate-600 flex items-center gap-1 pt-0.5">
                      <Truck className="w-3.5 h-3.5 text-slate-400" />
                      Driver: {bk.deliveryDriverName || "To be assigned"}
                    </p>
                  </div>
                </div>

                {bk.customerChangeRequestNote && (
                  <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-xs text-purple-900">
                    <strong>Customer Note / Request:</strong>{" "}
                    {bk.customerChangeRequestNote}
                  </div>
                )}

                {/* Actions Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setSelectedBooking(bk)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    View Full Summary & POD Certificates
                  </button>

                  <div className="flex items-center gap-2">
                    {bk.status === "Pending Approval" && (
                      <button
                        type="button"
                        onClick={() => handleCancelPendingBooking(bk)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold transition"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Cancel Request
                      </button>
                    )}

                    {bk.status !== "Completed" && bk.status !== "Cancelled" && (
                      <button
                        type="button"
                        onClick={() => {
                          setChangeRequestModalBooking(bk);
                          setChangeNote(bk.customerChangeRequestNote || "");
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold transition"
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5" />
                        Request Date / Unit Change
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Full Booking Detail & POD Modal */}
      <BookingDetailModal
        booking={selectedBooking}
        onClose={() => setSelectedBooking(null)}
      />

      {/* Customer Change Request Modal */}
      {changeRequestModalBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSubmitChangeRequest}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl border border-slate-200"
          >
            <h3 className="text-base font-bold text-slate-900">
              Request Modification for{" "}
              {changeRequestModalBooking.bookingReference}
            </h3>
            <p className="text-xs text-slate-600">
              Let our Admin team know what changes you need (e.g. updated drop
              off time, additional shelving, date extension, or cancellation).
            </p>
            <textarea
              required
              rows={4}
              value={changeNote}
              onChange={(e) => setChangeNote(e.target.value)}
              placeholder="Describe the requested change..."
              className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setChangeRequestModalBooking(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold"
              >
                Close
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#12458D] text-white text-xs font-bold"
              >
                Send Request to Admin
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
