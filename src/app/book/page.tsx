"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useFrostByte } from "@/context/FrostByteContext";
import {
  Booking,
  BookedTrailerItem,
  LocationAccessOption,
  StorageTemperatureOption,
  SurfaceLevelOption,
  SurfaceTypeOption,
  UnitImage,
} from "@/types";
import {
  addWorkingDays,
  calculateBookingPricing,
  getAvailableUnitsForCategory,
  isValidWhat3Words,
  normalizeWhat3Words,
} from "@/lib/availability";
import { DEFAULT_BOOKING_ADDONS } from "@/lib/seedData";
import {
  Calendar,
  CheckCircle2,
  Plus,
  Trash2,
  ThermometerSnowflake,
  MapPin,
  FileText,
  User,
  AlertTriangle,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  Info,
  ExternalLink,
} from "lucide-react";

const STORAGE_TEMPS: StorageTemperatureOption[] = [
  "+3 / +5c – Food",
  "+8 / +10c Wine Beer",
  "-18c / -21c Frozen",
];

const ACCESS_OPTIONS: LocationAccessOption[] = [
  "Easy",
  "Not so Easy",
  "Secured",
];

const SURFACE_TYPES: SurfaceTypeOption[] = [
  "Field",
  "Gravel",
  "Hard Standing",
];

const SURFACE_LEVELS: SurfaceLevelOption[] = [
  "Flat",
  "Slightly Sloped",
  "Hill",
];

export default function BookingPage() {
  const router = useRouter();
  const {
    currentUser,
    categories,
    units,
    bookings,
    blockouts,
    users,
    premiumDates,
    counties,
    vatRate,
    saveBooking,
    saveUserProfile,
    switchPreviewUser,
  } = useFrostByte();

  // 1. Customer Contact (CoolHire fields 1-3)
  const [customerFirstName, setCustomerFirstName] = useState("");
  const [customerLastName, setCustomerLastName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");

  // 2. Invoice Details (CoolHire fields 4-7)
  const [companyName, setCompanyName] = useState("");
  const [invoiceStreet1, setInvoiceStreet1] = useState("");
  const [invoiceStreet2, setInvoiceStreet2] = useState("");
  const [invoiceCity, setInvoiceCity] = useState("");
  const [invoiceCounty, setInvoiceCounty] = useState("");
  const [invoicePostCode, setInvoicePostCode] = useState("");
  const [invoicePhone, setInvoicePhone] = useState("");
  const [invoiceEmail, setInvoiceEmail] = useState("");

  // 3. Delivery Address & Contact (CoolHire fields 8-11)
  const [sameDeliveryAsInvoice, setSameDeliveryAsInvoice] = useState(false);
  const [sameContactAsCustomer, setSameContactAsCustomer] = useState(true);
  const [deliveryStreet1, setDeliveryStreet1] = useState("");
  const [deliveryStreet2, setDeliveryStreet2] = useState("");
  const [deliveryCity, setDeliveryCity] = useState("");
  const [deliveryCounty, setDeliveryCounty] = useState("");
  const [deliveryPostCode, setDeliveryPostCode] = useState("");
  const [deliveryWhat3Words, setDeliveryWhat3Words] = useState("");
  const [deliveryContactFirstName, setDeliveryContactFirstName] = useState("");
  const [deliveryContactLastName, setDeliveryContactLastName] = useState("");
  const [deliveryContactPhone, setDeliveryContactPhone] = useState("");
  const [deliveryContactEmail, setDeliveryContactEmail] = useState("");

  // 4. Event & Hire Dates (CoolHire fields 12-15)
  const [eventName, setEventName] = useState("");
  const [eventDate, setEventDate] = useState("2025-12-02");
  const [dropOffDate, setDropOffDate] = useState("2025-12-01");
  const [pickUpDate, setPickUpDate] = useState("2025-12-04");
  const [preferredDropOffWindow, setPreferredDropOffWindow] =
    useState("08:00 - 12:00");
  const [preferredPickUpWindow, setPreferredPickUpWindow] =
    useState("09:00 - 13:00");

  useEffect(() => {
    const now = Date.now();
    setDropOffDate(new Date(now + 3 * 86400000).toISOString().split("T")[0]);
    setEventDate(new Date(now + 4 * 86400000).toISOString().split("T")[0]);
    setPickUpDate(new Date(now + 6 * 86400000).toISOString().split("T")[0]);
  }, []);

  // 5. Trailer Selection & Product Storage Temperature (CoolHire fields 17-18)
  const [requestedTrailers, setRequestedTrailers] = useState<
    {
      key: string;
      categoryId: string;
      storageTemperature: StorageTemperatureOption;
    }[]
  >([
    {
      key: "tr-init-1",
      categoryId: "cat-event-small-shelved",
      storageTemperature: "+3 / +5c – Food",
    },
  ]);

  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);

  // 6. Site & Location Assessment (CoolHire fields 19-24)
  const [locationAccess, setLocationAccess] =
    useState<LocationAccessOption>("Easy");
  const [surfaceType, setSurfaceType] =
    useState<SurfaceTypeOption>("Hard Standing");
  const [surfaceLevel, setSurfaceLevel] =
    useState<SurfaceLevelOption>("Flat");
  const [unevenSurfaceAcknowledged, setUnevenSurfaceAcknowledged] =
    useState(true);
  const [assistanceAvailable, setAssistanceAvailable] = useState<"Yes" | "No">(
    "Yes"
  );
  const [additionalComments, setAdditionalComments] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(
    null
  );

  // Pre-fill from logged-in customer profile
  useEffect(() => {
    if (currentUser) {
      setCustomerFirstName((prev) => prev || currentUser.firstName || "");
      setCustomerLastName((prev) => prev || currentUser.lastName || "");
      setCustomerPhone((prev) => prev || currentUser.phone || "");
      setCustomerEmail((prev) => prev || currentUser.email || "");
      setCompanyName((prev) => prev || currentUser.companyName || "");
      if (currentUser.invoiceAddress) {
        setInvoiceStreet1(
          (prev) => prev || currentUser.invoiceAddress?.street1 || ""
        );
        setInvoiceStreet2(
          (prev) => prev || currentUser.invoiceAddress?.street2 || ""
        );
        setInvoiceCity(
          (prev) => prev || currentUser.invoiceAddress?.city || ""
        );
        setInvoiceCounty(
          (prev) => prev || currentUser.invoiceAddress?.county || ""
        );
        setInvoicePostCode(
          (prev) => prev || currentUser.invoiceAddress?.postCode || ""
        );
      }
      setInvoicePhone(
        (prev) => prev || currentUser.invoicePhone || currentUser.phone || ""
      );
      setInvoiceEmail(
        (prev) => prev || currentUser.invoiceEmail || currentUser.email || ""
      );
      if (currentUser.defaultDeliveryAddress) {
        setDeliveryStreet1(
          (prev) => prev || currentUser.defaultDeliveryAddress?.street1 || ""
        );
        setDeliveryStreet2(
          (prev) => prev || currentUser.defaultDeliveryAddress?.street2 || ""
        );
        setDeliveryCity(
          (prev) => prev || currentUser.defaultDeliveryAddress?.city || ""
        );
        setDeliveryCounty(
          (prev) => prev || currentUser.defaultDeliveryAddress?.county || ""
        );
        setDeliveryPostCode(
          (prev) => prev || currentUser.defaultDeliveryAddress?.postCode || ""
        );
      }
    }
  }, [currentUser]);

  // Keep delivery address or contact synced when toggle is enabled
  useEffect(() => {
    if (sameDeliveryAsInvoice) {
      setDeliveryStreet1(invoiceStreet1);
      setDeliveryStreet2(invoiceStreet2);
      setDeliveryCity(invoiceCity);
      setDeliveryCounty(invoiceCounty);
      setDeliveryPostCode(invoicePostCode);
    }
  }, [
    sameDeliveryAsInvoice,
    invoiceStreet1,
    invoiceStreet2,
    invoiceCity,
    invoiceCounty,
    invoicePostCode,
  ]);

  useEffect(() => {
    if (sameContactAsCustomer) {
      setDeliveryContactFirstName(customerFirstName);
      setDeliveryContactLastName(customerLastName);
      setDeliveryContactPhone(customerPhone);
      setDeliveryContactEmail(customerEmail);
    }
  }, [
    sameContactAsCustomer,
    customerFirstName,
    customerLastName,
    customerPhone,
    customerEmail,
  ]);

  // Calculate live availability per category for selected dates
  const categoryAvailabilityMap = useMemo(() => {
    const map: Record<string, ReturnType<typeof getAvailableUnitsForCategory>> =
      {};
    categories.forEach((cat) => {
      map[cat.id] = getAvailableUnitsForCategory(
        cat.id,
        dropOffDate,
        pickUpDate,
        units,
        bookings,
        blockouts
      );
    });
    return map;
  }, [categories, units, bookings, blockouts, dropOffDate, pickUpDate]);

  // Simulate auto-allocation across all requested trailers
  const allocationPreview = useMemo(() => {
    const claimedIds: string[] = [];
    return requestedTrailers.map((req) => {
      const avail = getAvailableUnitsForCategory(
        req.categoryId,
        dropOffDate,
        pickUpDate,
        units,
        bookings,
        blockouts,
        undefined,
        claimedIds
      );
      const chosen = avail[0] || null;
      if (chosen) {
        claimedIds.push(chosen.id);
      }
      return {
        ...req,
        allocatedUnit: chosen,
      };
    });
  }, [requestedTrailers, dropOffDate, pickUpDate, units, bookings, blockouts]);

  const pricing = useMemo(() => {
    return calculateBookingPricing(
      requestedTrailers,
      selectedAddonIds,
      dropOffDate,
      pickUpDate,
      categories,
      0,
      premiumDates,
      vatRate
    );
  }, [
    requestedTrailers,
    selectedAddonIds,
    dropOffDate,
    pickUpDate,
    categories,
    premiumDates,
    vatRate,
  ]);

  const matchedCountyRule = useMemo(() => {
    const trimmed = deliveryCounty.trim().toLowerCase();
    if (!trimmed) return null;
    return counties.find((c) => c.county.toLowerCase() === trimmed) || null;
  }, [deliveryCounty, counties]);

  const countyBlocked = Boolean(matchedCountyRule && !matchedCountyRule.deliver);

  const [minWorkingDropoffIso, setMinWorkingDropoffIso] = useState("");
  useEffect(() => {
    const minDate = addWorkingDays(new Date(), 2);
    const y = minDate.getFullYear();
    const m = String(minDate.getMonth() + 1).padStart(2, "0");
    const d = String(minDate.getDate()).padStart(2, "0");
    setMinWorkingDropoffIso(`${y}-${m}-${d}`);
  }, []);

  const leadTimeWarning = Boolean(
    minWorkingDropoffIso && dropOffDate && dropOffDate < minWorkingDropoffIso
  );

  const addTrailerRow = (defaultCategoryId?: string) => {
    setRequestedTrailers((prev) => [
      ...prev,
      {
        key: `tr-${Date.now()}-${prev.length}`,
        categoryId: defaultCategoryId || categories[0]?.id || "",
        storageTemperature: "+3 / +5c – Food",
      },
    ]);
  };

  const removeTrailerRow = (key: string) => {
    if (requestedTrailers.length <= 1) return;
    setRequestedTrailers((prev) => prev.filter((r) => r.key !== key));
  };

  const updateTrailerRow = (
    key: string,
    patch: Partial<{
      categoryId: string;
      storageTemperature: StorageTemperatureOption;
    }>
  ) => {
    setRequestedTrailers((prev) =>
      prev.map((r) => (r.key === key ? { ...r, ...patch } : r))
    );
  };

  const toggleAddon = (addonId: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(addonId)
        ? prev.filter((id) => id !== addonId)
        : [...prev, addonId]
    );
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (dropOffDate > pickUpDate) {
      setSubmitError("Collection Date must be on or after Drop Off Date.");
      return;
    }

    if (countyBlocked) {
      setSubmitError(
        `We are currently unable to deliver to ${matchedCountyRule?.county}. Please select a deliverable county.`
      );
      return;
    }

    if (deliveryWhat3Words.trim() && !isValidWhat3Words(deliveryWhat3Words)) {
      setSubmitError(
        "what3words address must be in the format ///word.word.word (3 words separated by dots)."
      );
      return;
    }

    // Verify all requested trailers have an available physical unit
    const unallocated = allocationPreview.find((a) => !a.allocatedUnit);
    if (unallocated) {
      const cat = categories.find((c) => c.id === unallocated.categoryId);
      setSubmitError(
        `No available physical unit in "${
          cat?.name || "selected category"
        }" for ${dropOffDate} to ${pickUpDate}. Please choose an alternative trailer size or adjust your dates.`
      );
      return;
    }

    setSubmitting(true);
    try {
      // Auto-link or create customer profile by email if guest
      const normalizedEmail = customerEmail.trim().toLowerCase();
      let resolvedCustomer =
        currentUser ||
        users.find((u) => u.email.toLowerCase() === normalizedEmail);

      if (!resolvedCustomer) {
        resolvedCustomer = {
          uid: `customer-${Date.now()}`,
          email: customerEmail.trim(),
          firstName: customerFirstName.trim(),
          lastName: customerLastName.trim(),
          phone: customerPhone.trim(),
          role: "customer",
          companyName: companyName.trim() || undefined,
          invoiceAddress: {
            street1: invoiceStreet1.trim(),
            street2: invoiceStreet2.trim() || undefined,
            city: invoiceCity.trim(),
            county: invoiceCounty.trim(),
            postCode: invoicePostCode.trim(),
          },
          invoicePhone: invoicePhone.trim() || customerPhone.trim(),
          invoiceEmail: invoiceEmail.trim() || customerEmail.trim(),
          defaultDeliveryAddress: {
            street1: deliveryStreet1.trim(),
            street2: deliveryStreet2.trim() || undefined,
            city: deliveryCity.trim(),
            county: deliveryCounty.trim(),
            postCode: deliveryPostCode.trim(),
          },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await saveUserProfile(resolvedCustomer);
        switchPreviewUser(resolvedCustomer);
      } else {
        // Update saved profile with latest invoice & delivery addresses
        const updatedProfile = {
          ...resolvedCustomer,
          firstName: customerFirstName.trim() || resolvedCustomer.firstName,
          lastName: customerLastName.trim() || resolvedCustomer.lastName,
          phone: customerPhone.trim() || resolvedCustomer.phone,
          companyName: companyName.trim() || resolvedCustomer.companyName,
          invoiceAddress: {
            street1: invoiceStreet1.trim(),
            street2: invoiceStreet2.trim() || undefined,
            city: invoiceCity.trim(),
            county: invoiceCounty.trim(),
            postCode: invoicePostCode.trim(),
          },
          defaultDeliveryAddress: {
            street1: deliveryStreet1.trim(),
            street2: deliveryStreet2.trim() || undefined,
            city: deliveryCity.trim(),
            county: deliveryCounty.trim(),
            postCode: deliveryPostCode.trim(),
          },
        };
        await saveUserProfile(updatedProfile);
      }

      const bookedTrailers: BookedTrailerItem[] = allocationPreview.map(
        (item, idx) => {
          const cat = categories.find((c) => c.id === item.categoryId);
          const linePrice = pricing.lineBreakdown[idx];
          return {
            itemId: `item-${Date.now()}-${idx}`,
            categoryId: item.categoryId,
            categoryName: cat?.name || "Refrigerated Trailer",
            storageTemperature: item.storageTemperature,
            allocatedUnitId: item.allocatedUnit?.id || null,
            allocatedUnitCode: item.allocatedUnit?.unitCode || null,
            dailyRate: cat?.dailyRate || 0,
            lineTotal: linePrice?.netLineTotal || 0,
            pricingBreakdownSummary: linePrice?.breakdownSummary || undefined,
            depositAmount: linePrice?.depositAmount || cat?.depositAmount || 0,
          };
        }
      );

      const newBooking: Booking = {
        id: `booking-${Date.now()}`,
        bookingReference: `FB-2026-${Math.floor(1100 + Math.random() * 8800)}`,
        customerId: resolvedCustomer.uid,
        customerFirstName: customerFirstName.trim(),
        customerLastName: customerLastName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim(),
        companyName: companyName.trim() || undefined,
        invoiceAddress: {
          street1: invoiceStreet1.trim(),
          street2: invoiceStreet2.trim() || undefined,
          city: invoiceCity.trim(),
          county: invoiceCounty.trim(),
          postCode: invoicePostCode.trim(),
        },
        invoicePhone: invoicePhone.trim() || customerPhone.trim(),
        invoiceEmail: invoiceEmail.trim() || customerEmail.trim(),
        deliveryAddress: {
          street1: deliveryStreet1.trim(),
          street2: deliveryStreet2.trim() || undefined,
          city: deliveryCity.trim(),
          county: deliveryCounty.trim(),
          postCode: deliveryPostCode.trim(),
        },
        deliveryWhat3Words: deliveryWhat3Words.trim()
          ? normalizeWhat3Words(deliveryWhat3Words) || deliveryWhat3Words.trim()
          : undefined,
        deliveryContactFirstName:
          deliveryContactFirstName.trim() || customerFirstName.trim(),
        deliveryContactLastName:
          deliveryContactLastName.trim() || customerLastName.trim(),
        deliveryContactPhone:
          deliveryContactPhone.trim() || customerPhone.trim(),
        deliveryContactEmail:
          deliveryContactEmail.trim() || customerEmail.trim(),
        eventName: eventName.trim() || undefined,
        eventDate: eventDate || undefined,
        dropOffDate,
        pickUpDate,
        preferredDropOffWindow,
        preferredPickUpWindow,
        hireDays: pricing.hireDays,
        trailers: bookedTrailers,
        selectedAddons: pricing.addonsBreakdown,
        locationAccess,
        surfaceType,
        surfaceLevel,
        unevenSurfaceAcknowledged,
        assistanceAvailable,
        additionalComments: additionalComments.trim() || undefined,
        subtotalHire: pricing.subtotalHire,
        discountAmount: pricing.discountAmount,
        premiumSurchargeTotal: pricing.premiumSurchargeTotal,
        addonsTotal: pricing.addonsTotal,
        deliveryFeeTotal: pricing.deliveryFeeTotal,
        vatRate: pricing.vatRate,
        vatAmount: pricing.vatAmount,
        totalPrice: pricing.totalPrice,
        depositTotal: pricing.depositTotal,
        paymentStatus: "unpaid",
        status: "Pending Approval",
        emailControls: {
          sendAccountWelcomeEmail: true,
          sendNewBookingEmail: true,
          sendCompleteFormEmail: true,
          sendCompletionReviewEmail: true,
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await saveBooking(newBooking);
      setConfirmedBooking(newBooking);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Failed to submit booking request."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedBooking) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="bg-white rounded-2xl border border-emerald-200 shadow-lg overflow-hidden">
          <div className="bg-emerald-600 text-white p-6 flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <span className="text-xs uppercase tracking-wider font-bold bg-white/20 px-2.5 py-0.5 rounded">
                Reference: {confirmedBooking.bookingReference}
              </span>
              <h1 className="text-2xl font-bold mt-1">
                Booking Request Received & Fleet Unit Reserved!
              </h1>
            </div>
          </div>

          <div className="p-6 space-y-6">
            <div className="p-4 rounded-xl bg-sky-50 border border-sky-200 text-sm text-slate-800 space-y-1">
              <p className="font-bold text-[#12458D]">
                Status: Pending Approval (Physical Units Held)
              </p>
              <p className="text-xs text-slate-600">
                Your selected trailer unit(s) have been automatically allocated
                and locked for{" "}
                <strong>
                  {confirmedBooking.dropOffDate} to{" "}
                  {confirmedBooking.pickUpDate}
                </strong>{" "}
                so they cannot be double-booked while our operations team
                confirms your delivery schedule.
              </p>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-900">
                Auto-Allocated Fleet Units
              </h3>
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                {confirmedBooking.trailers.map((t) => (
                  <div
                    key={t.itemId}
                    className="p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-slate-900 text-sm">
                        {t.categoryName}
                      </p>
                      <p className="text-slate-600">
                        Target Temperature: {t.storageTemperature}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="px-2.5 py-1 rounded-md bg-slate-900 text-white font-bold">
                        Allocated Unit #{t.allocatedUnitCode}
                      </span>
                      <span className="font-bold text-slate-900 text-sm">
                        £{t.lineTotal.toFixed(2)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <p className="text-xs text-slate-500">
                  Total Hire Estimate (inc. {confirmedBooking.vatRate ?? vatRate}% VAT &amp; Delivery)
                </p>
                <p className="text-2xl font-bold text-[#12458D]">
                  £{confirmedBooking.totalPrice.toFixed(2)}
                </p>
                {(confirmedBooking.depositTotal ?? 0) > 0 && (
                  <p className="text-xs font-semibold text-amber-700 mt-0.5">
                    + £{(confirmedBooking.depositTotal ?? 0).toFixed(2)} Refundable Security Deposit (VAT-exempt)
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmedBooking(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100 transition"
                >
                  Book Another Trailer
                </button>
                <button
                  type="button"
                  onClick={() => router.push("/")}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#12458D] text-white text-xs font-semibold hover:bg-[#0e3670] transition shadow-sm"
                >
                  Back to Home
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-[#0B2B5B] to-[#12458D] rounded-2xl p-6 sm:p-8 text-white mb-8 shadow-md">
        <div className="max-w-3xl space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-sky-200 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-sky-300" />
            CoolHire Online Booking Request & Instant Fleet Reservation
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Refrigerated Trailer Booking Request Form
          </h1>
          <p className="text-sky-100 text-sm">
            Choose your drop-off & collection dates, select from our 7 commercial
            chiller & freezer trailer configurations, and our system will
            automatically allocate available physical unit(s) for your event.
            All bookings are subject to confirmation and receipt of deposit /
            payment.
          </p>
        </div>
      </div>

      {submitError && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>{submitError}</div>
        </div>
      )}

      <form
        onSubmit={handleBookingSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        {/* Left 8 Columns: All 24 CoolHire Form Fields */}
        <div className="lg:col-span-8 space-y-6">
          {/* SECTION 1: Hire Dates & Event Details */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#12458D] flex items-center justify-center font-bold text-sm">
                1
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Event & Hire Dates
                </h2>
                <p className="text-xs text-slate-500">
                  Select your Drop Off and Collection dates to check live fleet
                  stock and calculate multi-day discounts
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Drop Off Date <span className="text-red-600">*</span>
                </label>
                <div className="relative">
                  <input
                    id="booking-dropoff-date"
                    type="date"
                    required
                    value={dropOffDate}
                    onChange={(e) => setDropOffDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#12458D] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Collection Date <span className="text-red-600">*</span>
                </label>
                <div className="relative">
                  <input
                    id="booking-pickup-date"
                    type="date"
                    required
                    min={dropOffDate}
                    value={pickUpDate}
                    onChange={(e) => setPickUpDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#12458D] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Event Name (Optional)
                </label>
                <input
                  id="booking-event-name"
                  type="text"
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  placeholder="e.g., Smith Wedding / Cotswold Food Festival"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#12458D] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Main Event Date (Optional)
                </label>
                <input
                  id="booking-event-date"
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#12458D] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Preferred Drop Off Window
                </label>
                <select
                  value={preferredDropOffWindow}
                  onChange={(e) => setPreferredDropOffWindow(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 bg-white"
                >
                  <option value="08:00 - 12:00">Morning (08:00 - 12:00)</option>
                  <option value="12:00 - 16:00">
                    Afternoon (12:00 - 16:00)
                  </option>
                  <option value="16:00 - 19:00">Evening (16:00 - 19:00)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Preferred Collection Window
                </label>
                <select
                  value={preferredPickUpWindow}
                  onChange={(e) => setPreferredPickUpWindow(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 bg-white"
                >
                  <option value="09:00 - 13:00">Morning (09:00 - 13:00)</option>
                  <option value="13:00 - 17:00">
                    Afternoon (13:00 - 17:00)
                  </option>
                </select>
              </div>
            </div>
          </section>

          {/* SECTION 2: Trailer Selection & Product Storage Temperature */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#12458D] flex items-center justify-center font-bold text-sm">
                  2
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Trailer Selection & Product Storage Temperature
                  </h2>
                  <p className="text-xs text-slate-500">
                    Choose from our 7 CoolHire trailer categories. Physical
                    units are automatically allocated for your dates.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => addTrailerRow()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#12458D] border border-sky-200 text-xs font-bold transition"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Another Trailer Unit
              </button>
            </div>

            {/* Quick Category Stock Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {categories.map((cat) => {
                const availUnits = categoryAvailabilityMap[cat.id] || [];
                const isSelectedInFirst =
                  requestedTrailers[0]?.categoryId === cat.id;
                const catImages = (cat as { images?: UnitImage[] }).images;
                const catPrimaryImage =
                  catImages?.find((img) => img.isPrimary) || catImages?.[0];
                const nonRetiredUnitWithImg = units.find(
                  (u) =>
                    u.categoryId === cat.id &&
                    u.status !== "Retired" &&
                    u.images &&
                    u.images.length > 0
                );
                const unitPrimaryImage =
                  nonRetiredUnitWithImg?.images?.find((img) => img.isPrimary) ||
                  nonRetiredUnitWithImg?.images?.[0];
                const cardImage = catPrimaryImage || unitPrimaryImage;

                return (
                  <div
                    key={cat.id}
                    onClick={() =>
                      updateTrailerRow(requestedTrailers[0].key, {
                        categoryId: cat.id,
                      })
                    }
                    className={`cursor-pointer rounded-xl border p-3.5 transition flex flex-col justify-between ${
                      isSelectedInFirst
                        ? "border-[#12458D] bg-sky-50/60 ring-2 ring-[#12458D]/20"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div>
                      {cardImage && (
                        <div className="aspect-[16/9] w-full rounded-lg overflow-hidden bg-slate-100 border border-slate-100 mb-2.5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={cardImage.dataUrl}
                            alt={cat.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-slate-900 text-xs sm:text-sm">
                          {cat.name}
                        </h3>
                        <span
                          className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            availUnits.length > 0
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {availUnits.length > 0
                            ? `${availUnits.length} Available`
                            : "Sold Out"}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                        {cat.description}
                      </p>
                    </div>
                    <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100 text-xs">
                      <span className="text-slate-600 font-medium">
                        {cat.internalDimensions}
                      </span>
                      <span className="font-bold text-[#12458D]">
                        £{cat.dailyRate}/night
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-2 gap-y-0.5 mt-1 text-[10px] text-slate-500">
                      <span>Wknd: £{cat.weekendRate}</span>
                      <span>·</span>
                      <span>Wkday: £{cat.weekdayRate}</span>
                      <span>·</span>
                      <span>7n: £{cat.weeklyRate}</span>
                      <span>·</span>
                      <span>Dep: £{cat.depositAmount}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Configured Trailer Units List */}
            <div className="space-y-3 pt-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Selected Trailers & Temperature Setpoints ({requestedTrailers.length})
              </p>

              {allocationPreview.map((item, index) => (
                <div
                  key={item.key}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">
                      Trailer #{index + 1} Configuration
                    </span>
                    <div className="flex items-center gap-2">
                      {item.allocatedUnit ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-900 text-xs font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                          Auto-Allocated: Unit #{item.allocatedUnit.unitCode} (
                          {item.allocatedUnit.name})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-red-100 text-red-800 text-xs font-bold">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          No Physical Unit Free for Dates
                        </span>
                      )}

                      {requestedTrailers.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeTrailerRow(item.key)}
                          className="p-1 text-slate-400 hover:text-red-600 transition"
                          title="Remove trailer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Trailer Selection <span className="text-red-600">*</span>
                      </label>
                      <select
                        value={item.categoryId}
                        onChange={(e) =>
                          updateTrailerRow(item.key, {
                            categoryId: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-medium"
                      >
                        {categories.map((c) => {
                          const count =
                            categoryAvailabilityMap[c.id]?.length || 0;
                          return (
                            <option key={c.id} value={c.id}>
                              {c.name} — £{c.dailyRate}/night ({count} free)
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Product Storage Temperature{" "}
                        <span className="text-red-600">*</span>
                      </label>
                      <div className="grid grid-cols-1 gap-1.5">
                        <select
                          value={item.storageTemperature}
                          onChange={(e) =>
                            updateTrailerRow(item.key, {
                              storageTemperature: e.target
                                .value as StorageTemperatureOption,
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-medium"
                        >
                          {STORAGE_TEMPS.map((temp) => (
                            <option key={temp} value={temp}>
                              {temp}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Optional Equipment Add-Ons */}
            <div className="pt-2 space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Optional Power & Loading Add-Ons
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DEFAULT_BOOKING_ADDONS.map((addon) => {
                  const checked = selectedAddonIds.includes(addon.id);
                  return (
                    <label
                      key={addon.id}
                      className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer text-xs transition ${
                        checked
                          ? "border-[#12458D] bg-sky-50/70 font-semibold"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAddon(addon.id)}
                          className="rounded border-slate-300 text-[#12458D]"
                        />
                        <span className="text-slate-800">{addon.name}</span>
                      </div>
                      <span className="font-bold text-[#12458D] shrink-0 ml-2">
                        £{addon.price}
                        {addon.billingType === "per_day" ? "/day" : ""}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </section>

          {/* SECTION 3: Customer Contact & Invoice Details */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#12458D] flex items-center justify-center font-bold text-sm">
                3
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Customer Contact & Invoice Details
                </h2>
                <p className="text-xs text-slate-500">
                  Primary booking contact and billing address
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  First Name <span className="text-red-600">*</span>
                </label>
                <input
                  id="customer-first-name"
                  type="text"
                  required
                  value={customerFirstName}
                  onChange={(e) => setCustomerFirstName(e.target.value)}
                  placeholder="First Name"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Last Name <span className="text-red-600">*</span>
                </label>
                <input
                  id="customer-last-name"
                  type="text"
                  required
                  value={customerLastName}
                  onChange={(e) => setCustomerLastName(e.target.value)}
                  placeholder="Last Name"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number <span className="text-red-600">*</span>
                </label>
                <input
                  id="customer-phone"
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="00000 000000"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email <span className="text-red-600">*</span>
                </label>
                <input
                  id="customer-email"
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="example@example.com"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[#12458D]" />
                Invoice Details
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Company Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Company or Organisation Name"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Invoice Street Address <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="invoice-street1"
                    type="text"
                    required
                    value={invoiceStreet1}
                    onChange={(e) => setInvoiceStreet1(e.target.value)}
                    placeholder="Street Address"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Street Address Line 2
                  </label>
                  <input
                    type="text"
                    value={invoiceStreet2}
                    onChange={(e) => setInvoiceStreet2(e.target.value)}
                    placeholder="Apartment, Suite, Unit, Estate"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    City <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="invoice-city"
                    type="text"
                    required
                    value={invoiceCity}
                    onChange={(e) => setInvoiceCity(e.target.value)}
                    placeholder="City / Town"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    County <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="invoice-county"
                    type="text"
                    required
                    value={invoiceCounty}
                    onChange={(e) => setInvoiceCounty(e.target.value)}
                    placeholder="County"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Post Code <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="invoice-postcode"
                    type="text"
                    required
                    value={invoicePostCode}
                    onChange={(e) => setInvoicePostCode(e.target.value)}
                    placeholder="e.g. GL54 1AB"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Accounts Phone Number
                  </label>
                  <input
                    type="tel"
                    value={invoicePhone}
                    onChange={(e) => setInvoicePhone(e.target.value)}
                    placeholder="00000 000000"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Accounts / Invoice Email
                  </label>
                  <input
                    type="email"
                    value={invoiceEmail}
                    onChange={(e) => setInvoiceEmail(e.target.value)}
                    placeholder="accounts@example.com"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 4: Delivery Address & On-Site Contact */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#12458D] flex items-center justify-center font-bold text-sm">
                  4
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Delivery Address & On-Site Contact
                  </h2>
                  <p className="text-xs text-slate-500">
                    Exact location where the driver will deliver and position
                    the trailer
                  </p>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#12458D] cursor-pointer">
                <input
                  type="checkbox"
                  checked={sameDeliveryAsInvoice}
                  onChange={(e) => setSameDeliveryAsInvoice(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Same as Invoice Address
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Delivery Street Address <span className="text-red-600">*</span>
                </label>
                <input
                  id="delivery-street1"
                  type="text"
                  required
                  value={deliveryStreet1}
                  onChange={(e) => setDeliveryStreet1(e.target.value)}
                  placeholder="Venue Name / Street Address"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Delivery Address Line 2
                </label>
                <input
                  type="text"
                  value={deliveryStreet2}
                  onChange={(e) => setDeliveryStreet2(e.target.value)}
                  placeholder="Gate / Paddock / Access Road"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  City <span className="text-red-600">*</span>
                </label>
                <input
                  id="delivery-city"
                  type="text"
                  required
                  value={deliveryCity}
                  onChange={(e) => setDeliveryCity(e.target.value)}
                  placeholder="City / Town"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  County <span className="text-red-600">*</span>
                </label>
                <input
                  id="delivery-county"
                  list="frostbyte-counties"
                  type="text"
                  required
                  value={deliveryCounty}
                  onChange={(e) => setDeliveryCounty(e.target.value)}
                  placeholder="Select or type county"
                  className={`w-full rounded-xl border px-3.5 py-2 text-sm text-slate-900 ${
                    countyBlocked
                      ? "border-red-400 bg-red-50/40"
                      : "border-slate-300"
                  }`}
                />
                <datalist id="frostbyte-counties">
                  {counties.map((c) => (
                    <option key={c.id} value={c.county} />
                  ))}
                </datalist>
                {matchedCountyRule && !matchedCountyRule.deliver && (
                  <p className="text-xs text-red-600 font-medium mt-1">
                    Delivery unavailable in {matchedCountyRule.county} (
                    {matchedCountyRule.zone}).
                  </p>
                )}
                {matchedCountyRule && matchedCountyRule.deliver && (
                  <p className="text-xs text-emerald-700 font-medium mt-1">
                    ✓ Delivery available ({matchedCountyRule.zone})
                  </p>
                )}
                {deliveryCounty.trim() && !matchedCountyRule && (
                  <p className="text-xs text-slate-500 font-medium mt-1">
                    Unlisted county — delivery coverage will be confirmed on dispatch.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Post Code <span className="text-red-600">*</span>
                </label>
                <input
                  id="delivery-postcode"
                  type="text"
                  required
                  value={deliveryPostCode}
                  onChange={(e) => setDeliveryPostCode(e.target.value)}
                  placeholder="e.g. OX20 1PP"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <User className="w-4 h-4 text-[#12458D]" />
                  On-Site Delivery Contact (Who will meet our driver & sign POD)
                </h3>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#12458D] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sameContactAsCustomer}
                    onChange={(e) => setSameContactAsCustomer(e.target.checked)}
                    className="rounded border-slate-300"
                  />
                  Same as Primary Customer
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contact First Name
                  </label>
                  <input
                    type="text"
                    value={deliveryContactFirstName}
                    onChange={(e) => setDeliveryContactFirstName(e.target.value)}
                    placeholder="First Name"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Contact Last Name
                  </label>
                  <input
                    type="text"
                    value={deliveryContactLastName}
                    onChange={(e) => setDeliveryContactLastName(e.target.value)}
                    placeholder="Last Name"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    On-Site Contact Phone
                  </label>
                  <input
                    type="tel"
                    value={deliveryContactPhone}
                    onChange={(e) => setDeliveryContactPhone(e.target.value)}
                    placeholder="07700 900000"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    On-Site Contact Email
                  </label>
                  <input
                    type="email"
                    value={deliveryContactEmail}
                    onChange={(e) => setDeliveryContactEmail(e.target.value)}
                    placeholder="onsite@example.com"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 5: Site Access, Surface Type, Level & Special Requests */}
          <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#12458D] flex items-center justify-center font-bold text-sm">
                5
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Trailer Location, Surface & Site Access
                </h2>
                <p className="text-xs text-slate-500">
                  Required site assessment so our driver brings the right towing
                  vehicle and levelling equipment
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Trailer Location - Access{" "}
                  <span className="text-red-600">*</span>
                </label>
                <div className="space-y-2">
                  {ACCESS_OPTIONS.map((opt) => (
                    <label
                      key={opt}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-medium cursor-pointer transition ${
                        locationAccess === opt
                          ? "border-[#12458D] bg-sky-50 text-[#12458D] font-bold"
                          : "border-slate-200 hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      <input
                        type="radio"
                        name="locationAccess"
                        checked={locationAccess === opt}
                        onChange={() => setLocationAccess(opt)}
                      />
                      {opt}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Trailer Location - Surface Type{" "}
                  <span className="text-red-600">*</span>
                </label>
                <div className="space-y-2">
                  {SURFACE_TYPES.map((opt) => (
                    <label
                      key={opt}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-medium cursor-pointer transition ${
                        surfaceType === opt
                          ? "border-[#12458D] bg-sky-50 text-[#12458D] font-bold"
                          : "border-slate-200 hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      <input
                        type="radio"
                        name="surfaceType"
                        checked={surfaceType === opt}
                        onChange={() => setSurfaceType(opt)}
                      />
                      {opt}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Trailer Location - Surface Level{" "}
                  <span className="text-red-600">*</span>
                </label>
                <div className="space-y-2">
                  {SURFACE_LEVELS.map((opt) => (
                    <label
                      key={opt}
                      className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-medium cursor-pointer transition ${
                        surfaceLevel === opt
                          ? "border-[#12458D] bg-sky-50 text-[#12458D] font-bold"
                          : "border-slate-200 hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      <input
                        type="radio"
                        name="surfaceLevel"
                        checked={surfaceLevel === opt}
                        onChange={() => setSurfaceLevel(opt)}
                      />
                      {opt}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* CoolHire Surface Level Notice */}
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3 text-xs text-amber-900">
              <div className="flex items-center gap-2">
                <Info className="w-4 h-4 text-amber-700 shrink-0" />
                <span className="font-semibold">
                  Notice: We cannot guarantee level trailer if surface is too
                  uneven.
                </span>
              </div>
              <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  required
                  checked={unevenSurfaceAcknowledged}
                  onChange={(e) =>
                    setUnevenSurfaceAcknowledged(e.target.checked)
                  }
                />
                Acknowledged
              </label>
            </div>

            <div>
              <label className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
                <span>
                  what3words Location{" "}
                  <span className="font-normal text-slate-400">
                    (optional — pinpoints exact on-site trailer spot)
                  </span>
                </span>
                <a
                  href={
                    normalizeWhat3Words(deliveryWhat3Words)
                      ? `https://what3words.com/${normalizeWhat3Words(
                          deliveryWhat3Words
                        )}`
                      : "https://what3words.com/"
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#12458D] hover:underline font-medium"
                >
                  <ExternalLink className="w-3 h-3" /> Find on map
                </a>
              </label>
              <input
                id="delivery-w3w"
                type="text"
                value={deliveryWhat3Words}
                onChange={(e) => setDeliveryWhat3Words(e.target.value)}
                placeholder="///filled.count.soap"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
              />
              {deliveryWhat3Words.trim() &&
                !isValidWhat3Words(deliveryWhat3Words) && (
                  <p className="text-xs text-red-600 mt-1">
                    Enter 3 words separated by dots, e.g. ///filled.count.soap
                  </p>
                )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Assistance available to position trailer{" "}
                  <span className="text-red-600">*</span>
                </label>
                <div className="flex items-center gap-3">
                  {(["Yes", "No"] as const).map((opt) => (
                    <label
                      key={opt}
                      className={`flex-1 flex items-center justify-center gap-2 p-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition ${
                        assistanceAvailable === opt
                          ? "border-[#12458D] bg-sky-50 text-[#12458D]"
                          : "border-slate-200 hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      <input
                        type="radio"
                        name="assistanceAvailable"
                        checked={assistanceAvailable === opt}
                        onChange={() => setAssistanceAvailable(opt)}
                      />
                      {opt}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Additional Comments / Special Requests
              </label>
              <textarea
                rows={3}
                value={additionalComments}
                onChange={(e) => setAdditionalComments(e.target.value)}
                placeholder="Gate codes, narrow lane warnings, distance to 13A/16A power socket, marquee positioning instructions..."
                className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 focus:border-[#12458D] focus:outline-none"
              />
            </div>
          </section>
        </div>

        {/* Right 4 Columns: Sticky Live Quote & Auto-Allocation Summary */}
        <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-md overflow-hidden">
            <div className="bg-[#12458D] text-white p-5">
              <span className="text-[11px] uppercase tracking-wider text-sky-200 font-bold">
                Instant Hire Quote & Unit Reservation
              </span>
              <h3 className="text-lg font-bold mt-0.5">
                {pricing.hireDays}-Night Refrigerated Hire
              </h3>
              <p className="text-xs text-sky-100 mt-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                {dropOffDate} → {pickUpDate}
              </p>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {/* Auto-allocated units list */}
              <div className="space-y-2">
                <p className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">
                  Trailers & Auto-Allocated Fleet Units
                </p>
                {allocationPreview.map((item, idx) => {
                  const cat = categories.find((c) => c.id === item.categoryId);
                  const line = pricing.lineBreakdown[idx];
                  return (
                    <div
                      key={item.key}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-slate-900">
                          {cat?.name}
                        </span>
                        <span className="font-bold text-slate-900">
                          £{line?.netLineTotal.toFixed(2)}
                        </span>
                      </div>
                      {line?.breakdownSummary && (
                        <p className="text-[11px] font-medium text-[#12458D]">
                          {line.breakdownSummary}
                        </p>
                      )}
                      <div className="flex items-center justify-between text-[11px] text-slate-600">
                        <span className="flex items-center gap-1">
                          <ThermometerSnowflake className="w-3 h-3 text-[#12458D]" />
                          {item.storageTemperature}
                        </span>
                        {item.allocatedUnit ? (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                            Unit #{item.allocatedUnit.unitCode}
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-800 font-bold">
                            Unavailable
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Price Calculation Breakdown */}
              <div className="border-t border-slate-200 pt-3 space-y-2">
                <div className="flex justify-between text-slate-600">
                  <span>
                    Trailer Hire ({pricing.hireDays}{" "}
                    {pricing.hireDays === 1 ? "night" : "nights"})
                  </span>
                  <span className="font-medium text-slate-900">
                    £{pricing.subtotalHire.toFixed(2)}
                  </span>
                </div>

                {pricing.premiumSurchargeTotal > 0 && (
                  <div className="flex justify-between text-amber-700 font-semibold">
                    <span>Peak / Premium Date Surcharge</span>
                    <span>+£{pricing.premiumSurchargeTotal.toFixed(2)}</span>
                  </div>
                )}

                {pricing.totalSavingsVsDaily > 0 && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Package Rate Savings vs. Daily</span>
                    <span>-£{pricing.totalSavingsVsDaily.toFixed(2)}</span>
                  </div>
                )}

                {leadTimeWarning && (
                  <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>
                      Standard notice is 2 working days (earliest{" "}
                      <strong>{minWorkingDropoffIso}</strong>). Short-notice
                      bookings are subject to dispatch confirmation.
                    </span>
                  </div>
                )}

                {pricing.addonsBreakdown.map((ad) => (
                  <div
                    key={ad.addonId}
                    className="flex justify-between text-slate-600"
                  >
                    <span className="truncate pr-2">{ad.name}</span>
                    <span className="font-medium text-slate-900">
                      £{ad.total.toFixed(2)}
                    </span>
                  </div>
                ))}

                <div className="flex justify-between text-slate-600">
                  <span>Delivery, Positioning & Collection</span>
                  <span className="font-medium text-slate-900">
                    £{pricing.deliveryFeeTotal.toFixed(2)}
                  </span>
                </div>

                <div className="flex justify-between text-slate-600 border-t border-slate-100 pt-2">
                  <span>UK VAT ({vatRate}%)</span>
                  <span className="font-medium text-slate-900">
                    £{pricing.vatAmount.toFixed(2)}
                  </span>
                </div>

                <div className="flex justify-between items-baseline border-t-2 border-slate-200 pt-3">
                  <div>
                    <span className="text-sm font-bold text-slate-900 block">
                      Total Hire Estimate
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Inc. VAT · Subject to Admin confirmation
                    </span>
                  </div>
                  <span className="text-2xl font-extrabold text-[#12458D]">
                    £{pricing.totalPrice.toFixed(2)}
                  </span>
                </div>

                {pricing.depositTotal > 0 && (
                  <div className="flex justify-between items-center rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-amber-900">
                    <div>
                      <span className="font-bold block">
                        Refundable Security Deposit
                      </span>
                      <span className="text-[10px] text-amber-700">
                        Fixed per unit · VAT-exempt
                      </span>
                    </div>
                    <span className="font-mono font-bold text-sm">
                      £{pricing.depositTotal.toFixed(2)}
                    </span>
                  </div>
                )}
              </div>

              <button
                id="submit-booking-request-btn"
                type="submit"
                disabled={
                  submitting ||
                  allocationPreview.some((a) => !a.allocatedUnit)
                }
                className="w-full py-3.5 px-5 rounded-xl bg-[#12458D] hover:bg-[#0e3670] text-white font-bold text-sm transition shadow-md disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                {submitting
                  ? "Allocating Unit & Submitting..."
                  : "Submit Booking Request"}
              </button>

              <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                Submitting immediately reserves your allocated physical trailer
                unit(s) and places your booking in{" "}
                <strong>Pending Approval</strong> for Admin review.
              </p>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
