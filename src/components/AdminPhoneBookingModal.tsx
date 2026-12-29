"use client";

import React, { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useFrostByte } from "@/context/FrostByteContext";
import {
  Booking,
  BookedTrailerItem,
  BookingEmailControls,
  StorageTemperatureOption,
  UserProfile,
} from "@/types";
import {
  calculateBookingPricing,
  getAvailableUnitsForCategory,
  isValidWhat3Words,
  normalizeWhat3Words,
} from "@/lib/availability";
import { DEFAULT_BOOKING_EMAIL_CONTROLS } from "@/lib/emailTemplates";
import {
  X,
  PhoneCall,
  UserPlus,
  Search,
  CheckCircle2,
  Calendar,
  ThermometerSnowflake,
  Plus,
  Trash2,
  Mail,
  Copy,
  Check,
  ExternalLink,
  AlertCircle,
  Sparkles,
} from "lucide-react";

interface AdminPhoneBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const STORAGE_TEMPS: StorageTemperatureOption[] = [
  "+3 / +5c – Food",
  "+8 / +10c – Drinks",
  "-18c / -21c Frozen",
];

export function AdminPhoneBookingModal({
  isOpen,
  onClose,
}: AdminPhoneBookingModalProps) {
  const router = useRouter();
  const {
    categories,
    units,
    bookings,
    blockouts,
    users,
    addons,
    premiumDates,
    vatRate,
    saveBooking,
    saveUserProfile,
    switchPreviewUser,
  } = useFrostByte();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 1: Customer Lookup / Create
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(
    null
  );
  const [createNewCustomer, setCreateNewCustomer] = useState(false);
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newCompany, setNewCompany] = useState("");

  // Step 2: Dates & Trailers
  const [dropOffDate, setDropOffDate] = useState("2026-12-03");
  const [pickUpDate, setPickUpDate] = useState("2026-12-06");
  const [eventName, setEventName] = useState("");
  const [eventDate, setEventDate] = useState("2026-12-04");
  const [deliveryWhat3Words, setDeliveryWhat3Words] = useState("");

  React.useEffect(() => {
    queueMicrotask(() => {
      const now = Date.now();
      setDropOffDate(new Date(now + 3 * 86400000).toISOString().split("T")[0]);
      setEventDate(new Date(now + 4 * 86400000).toISOString().split("T")[0]);
      setPickUpDate(new Date(now + 6 * 86400000).toISOString().split("T")[0]);
    });
  }, []);

  const [requestedTrailers, setRequestedTrailers] = useState<
    {
      key: string;
      categoryId: string;
      storageTemperature: StorageTemperatureOption;
      preferredUnitId?: string;
    }[]
  >([
    {
      key: "phone-tr-1",
      categoryId: categories[0]?.id || "cat-event-small-shelved",
      storageTemperature: "+3 / +5c – Food",
    },
  ]);

  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);

  // Step 3: Admin Pricing Adjustment & Notes
  const [adminDiscount, setAdminDiscount] = useState<string>("0");
  const [priceOverrideNote, setPriceOverrideNote] = useState("");
  const [adminInternalNotes, setAdminInternalNotes] = useState("");
  const [emailControls, setEmailControls] = useState<BookingEmailControls>({
    ...DEFAULT_BOOKING_EMAIL_CONTROLS,
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Step 4: Generated Booking & Firebase Email Status
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);
  const [createdCustomer, setCreatedCustomer] = useState<UserProfile | null>(
    null
  );
  const [wasNewCustomer, setWasNewCustomer] = useState(false);
  const [copiedLink, setCopiedLink] = useState<"invite" | "portal" | null>(
    null
  );

  const existingCustomers = useMemo(
    () => users.filter((u) => u.role === "customer"),
    [users]
  );

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return existingCustomers;
    return existingCustomers.filter(
      (c) =>
        `${c.firstName} ${c.lastName}`.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.companyName || "").toLowerCase().includes(q)
    );
  }, [existingCustomers, customerSearch]);

  const selectedCustomerObj = useMemo(
    () => existingCustomers.find((c) => c.uid === selectedCustomerId) || null,
    [existingCustomers, selectedCustomerId]
  );

  // Live availability per requested trailer
  const trailerAllocationPreview = useMemo(() => {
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
      const chosen =
        avail.find((u) => u.id === req.preferredUnitId) || avail[0] || null;
      if (chosen) claimedIds.push(chosen.id);
      return {
        ...req,
        availableUnits: avail,
        allocatedUnit: chosen,
      };
    });
  }, [requestedTrailers, dropOffDate, pickUpDate, units, bookings, blockouts]);

  const allTrailersAvailable = trailerAllocationPreview.every(
    (t) => t.allocatedUnit !== null
  );

  const enabledAddons = useMemo(
    () =>
      [...addons]
        .filter((a) => a.enabled)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [addons]
  );

  const pricing = useMemo(
    () =>
      calculateBookingPricing(
        requestedTrailers,
        selectedAddonIds,
        dropOffDate,
        pickUpDate,
        categories,
        Number(adminDiscount) || 0,
        premiumDates,
        vatRate,
        addons
      ),
    [
      requestedTrailers,
      selectedAddonIds,
      dropOffDate,
      pickUpDate,
      categories,
      adminDiscount,
      premiumDates,
      vatRate,
      addons,
    ]
  );

  if (!isOpen) return null;

  const resetAndClose = () => {
    setStep(1);
    setCustomerSearch("");
    setSelectedCustomerId(null);
    setCreateNewCustomer(false);
    setNewFirstName("");
    setNewLastName("");
    setNewEmail("");
    setNewPhone("");
    setNewCompany("");
    setEventName("");
    setDeliveryWhat3Words("");
    setAdminDiscount("0");
    setPriceOverrideNote("");
    setAdminInternalNotes("");
    setEmailControls({ ...DEFAULT_BOOKING_EMAIL_CONTROLS });
    setErrorMsg(null);
    setCreatedBooking(null);
    setCreatedCustomer(null);
    setWasNewCustomer(false);
    onClose();
  };

  const handleAddTrailer = () => {
    setRequestedTrailers((prev) => [
      ...prev,
      {
        key: `phone-tr-${Date.now()}`,
        categoryId: categories[0]?.id || "cat-event-small-shelved",
        storageTemperature: "+3 / +5c – Food",
      },
    ]);
  };

  const handleRemoveTrailer = (key: string) => {
    if (requestedTrailers.length <= 1) return;
    setRequestedTrailers((prev) => prev.filter((t) => t.key !== key));
  };

  const toggleAddon = (id: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((a) => a !== id) : [...prev, id]
    );
  };

  const canProceedStep1 = createNewCustomer
    ? Boolean(
        newFirstName.trim() &&
          newLastName.trim() &&
          newEmail.trim() &&
          newPhone.trim()
      )
    : Boolean(selectedCustomerObj);

  const trimmedW3w = deliveryWhat3Words.trim();
  const isW3wInvalid = Boolean(trimmedW3w) && !isValidWhat3Words(trimmedW3w);
  const normalizedW3w = trimmedW3w ? normalizeWhat3Words(trimmedW3w) : null;

  const handleGenerateBooking = async () => {
    setErrorMsg(null);
    if (isW3wInvalid) {
      setErrorMsg(
        "Please enter a valid 3-word what3words address (e.g. ///filled.count.soap) or leave it blank."
      );
      return;
    }
    if (!allTrailersAvailable) {
      setErrorMsg(
        "One or more selected trailer categories have no available units for these dates."
      );
      return;
    }

    setSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      let customerProfile = selectedCustomerObj;
      let isNew = false;

      if (createNewCustomer) {
        // Check if email already exists
        const existingByEmail = existingCustomers.find(
          (c) => c.email.toLowerCase() === newEmail.trim().toLowerCase()
        );
        if (existingByEmail) {
          customerProfile = existingByEmail;
        } else {
          isNew = true;
          const inviteToken = `inv-${Date.now()}-${Math.random()
            .toString(36)
            .slice(2, 8)}`;
          const newProfile: UserProfile = {
            uid: `customer-${Date.now()}`,
            email: newEmail.trim(),
            firstName: newFirstName.trim(),
            lastName: newLastName.trim(),
            phone: newPhone.trim(),
            role: "customer",
            companyName: newCompany.trim() || undefined,
            inviteToken,
            inviteCreatedAt: nowIso,
            sendWelcomeEmail: emailControls.sendAccountWelcomeEmail,
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          await saveUserProfile(newProfile);
          customerProfile = newProfile;
        }
      }

      if (!customerProfile) {
        setErrorMsg("Please select or create a customer.");
        setSubmitting(false);
        return;
      }

      const bookingRef = `FB-${new Date().getFullYear()}-${Math.floor(
        1000 + Math.random() * 9000
      )}`;

      const bookedItems: BookedTrailerItem[] = trailerAllocationPreview.map(
        (tr, idx) => {
          const cat = categories.find((c) => c.id === tr.categoryId);
          const line = pricing.lineBreakdown[idx];
          return {
            itemId: `item-${Date.now()}-${idx}`,
            categoryId: tr.categoryId,
            categoryName: cat?.name || "Refrigerated Trailer",
            storageTemperature: tr.storageTemperature,
            allocatedUnitId: tr.allocatedUnit?.id || null,
            allocatedUnitCode: tr.allocatedUnit?.unitCode || null,
            dailyRate: line?.dailyRate || cat?.dailyRate || 0,
            lineTotal: line?.netLineTotal || 0,
            deliveryDriverId: null,
            deliveryDriverName: null,
            collectionDriverId: null,
            collectionDriverName: null,
          };
        }
      );

      const newBooking: Booking = {
        id: `bk-${Date.now()}`,
        bookingReference: bookingRef,
        customerId: customerProfile.uid,
        customerFirstName: customerProfile.firstName,
        customerLastName: customerProfile.lastName,
        customerPhone: customerProfile.phone,
        customerEmail: customerProfile.email,
        companyName: customerProfile.companyName,
        invoiceAddress: customerProfile.invoiceAddress || {
          street1: "Pending customer questionnaire",
          city: "",
          county: "",
          postCode: "TBD",
        },
        invoicePhone: customerProfile.invoicePhone || customerProfile.phone,
        invoiceEmail: customerProfile.invoiceEmail || customerProfile.email,
        deliveryAddress: customerProfile.defaultDeliveryAddress || {
          street1: "Pending customer questionnaire",
          city: "",
          county: "",
          postCode: "TBD",
        },
        deliveryContactFirstName: customerProfile.firstName,
        deliveryContactLastName: customerProfile.lastName,
        deliveryContactPhone: customerProfile.phone,
        deliveryContactEmail: customerProfile.email,
        eventName: eventName.trim() || "Phone Booking Event",
        eventDate: eventDate || dropOffDate,
        dropOffDate,
        pickUpDate,
        preferredDropOffWindow: "08:00 - 12:00",
        preferredPickUpWindow: "09:00 - 13:00",
        hireDays: pricing.hireDays,
        trailers: bookedItems,
        selectedAddons: pricing.addonsBreakdown,
        locationAccess: "Easy",
        surfaceType: "Hard Standing",
        surfaceLevel: "Flat",
        unevenSurfaceAcknowledged: false,
        assistanceAvailable: "Yes",
        additionalComments: "",
        subtotalHire: pricing.subtotalHire,
        discountAmount: pricing.discountAmount,
        adminDiscountAdjustment: pricing.adminDiscountAdjustment,
        priceOverrideNote: priceOverrideNote.trim() || undefined,
        addonsTotal: pricing.addonsTotal,
        deliveryFeeTotal: pricing.deliveryFeeTotal,
        vatRate: pricing.vatRate,
        vatAmount: pricing.vatAmount,
        totalPrice: pricing.totalPrice,
        depositAmount: pricing.depositAmount,
        depositPaid: false,
        questionnaireCompleted: false,
        createdByAdmin: true,
        status: "Awaiting Deposit & Info",
        deliveryDriverId: null,
        deliveryDriverName: null,
        collectionDriverId: null,
        collectionDriverName: null,
        deliveryWhat3Words: normalizedW3w || undefined,
        adminInternalNotes:
          adminInternalNotes.trim() ||
          "Created by admin via phone booking desk.",
        emailControls: { ...emailControls },
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await saveBooking(newBooking);
      setCreatedCustomer(customerProfile);
      setCreatedBooking(newBooking);
      setWasNewCustomer(isNew);
      setStep(4);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to generate booking."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const origin =
    typeof window !== "undefined" ? window.location.origin : "";
  const inviteUrl = createdCustomer?.inviteToken
    ? `${origin}/login?invite=${createdCustomer.inviteToken}`
    : `${origin}/login`;
  const portalUrl = `${origin}/book`;

  const copyToClipboard = (text: string, type: "invite" | "portal") => {
    navigator.clipboard.writeText(text);
    setCopiedLink(type);
    setTimeout(() => setCopiedLink(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 flex flex-col">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-slate-950 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-500 text-slate-950 flex items-center justify-center">
              <PhoneCall className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                Admin Phone Booking & Quote Desk
              </h2>
              <p className="text-xs text-slate-400">
                Step {step} of 4 •{" "}
                {step === 1 && "Customer Lookup / Create"}
                {step === 2 && "Dates & Live Trailer Availability"}
                {step === 3 && "Phone Price Quote & Generate Booking"}
                {step === 4 && "Email Dispatch & Customer Links"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stepper Bar */}
        <div className="grid grid-cols-4 bg-slate-100 border-b border-slate-200 text-[11px] font-bold">
          {[
            { num: 1, label: "1. Customer" },
            { num: 2, label: "2. Dates & Fleet" },
            { num: 3, label: "3. Quote & Confirm" },
            { num: 4, label: "4. Emails & Links" },
          ].map((s) => (
            <div
              key={s.num}
              className={`py-2.5 px-3 text-center border-r last:border-r-0 border-slate-200 ${
                step === s.num
                  ? "bg-white text-[#12458D] border-b-2 border-b-[#12458D]"
                  : step > s.num
                  ? "bg-emerald-50 text-emerald-700"
                  : "text-slate-400"
              }`}
            >
              {s.label}
            </div>
          ))}
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 flex-1">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {errorMsg}
            </div>
          )}

          {/* STEP 1: CUSTOMER LOOKUP / CREATE */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Find Existing Customer or Register New Caller
                  </h3>
                  <p className="text-xs text-slate-500">
                    New customers automatically receive an account login link
                    when the booking is generated.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCreateNewCustomer(!createNewCustomer);
                    setSelectedCustomerId(null);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                    createNewCustomer
                      ? "bg-slate-200 text-slate-800"
                      : "bg-[#12458D] text-white hover:bg-[#0e3670]"
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {createNewCustomer
                    ? "Back to Customer Search"
                    : "+ Create New Customer"}
                </button>
              </div>

              {!createNewCustomer ? (
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder="Search by customer name, email, phone, or company..."
                      className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-[#12458D] focus:outline-none"
                    />
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl">
                    {filteredCustomers.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        No matching customers found. Click{" "}
                        <strong>+ Create New Customer</strong> above.
                      </div>
                    ) : (
                      filteredCustomers.map((cust) => {
                        const isSelected = selectedCustomerId === cust.uid;
                        return (
                          <button
                            key={cust.uid}
                            type="button"
                            onClick={() => setSelectedCustomerId(cust.uid)}
                            className={`w-full text-left px-4 py-3 flex items-center justify-between transition ${
                              isSelected
                                ? "bg-sky-50 border-l-4 border-l-[#12458D]"
                                : "hover:bg-slate-50"
                            }`}
                          >
                            <div>
                              <p className="text-sm font-bold text-slate-900">
                                {cust.firstName} {cust.lastName}{" "}
                                {cust.companyName && (
                                  <span className="text-xs font-semibold text-[#12458D]">
                                    • {cust.companyName}
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-slate-500">
                                {cust.email} • {cust.phone}
                              </p>
                            </div>
                            {isSelected && (
                              <CheckCircle2 className="w-5 h-5 text-[#12458D]" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      First Name *
                    </label>
                    <input
                      type="text"
                      value={newFirstName}
                      onChange={(e) => setNewFirstName(e.target.value)}
                      placeholder="e.g. Sarah"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Last Name *
                    </label>
                    <input
                      type="text"
                      value={newLastName}
                      onChange={(e) => setNewLastName(e.target.value)}
                      placeholder="e.g. Jenkins"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="sarah@example.co.uk"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Phone Number *
                    </label>
                    <input
                      type="tel"
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="07700 900123"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Company / Organization (Optional)
                    </label>
                    <input
                      type="text"
                      value={newCompany}
                      onChange={(e) => setNewCompany(e.target.value)}
                      placeholder="e.g. Cotswold Catering Ltd"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 2: DATES & LIVE AVAILABILITY */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Drop Off Date *
                  </label>
                  <input
                    type="date"
                    value={dropOffDate}
                    onChange={(e) => setDropOffDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Collection Date *
                  </label>
                  <input
                    type="date"
                    value={pickUpDate}
                    min={dropOffDate}
                    onChange={(e) => setPickUpDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Event Date
                  </label>
                  <input
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Event Name
                  </label>
                  <input
                    type="text"
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value)}
                    placeholder="e.g. Summer Wedding"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div className="sm:col-span-4 pt-1 border-t border-slate-200/80">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Delivery Site what3words (Optional)
                    </label>
                    <a
                      href={
                        normalizedW3w
                          ? `https://what3words.com/${normalizedW3w}`
                          : "https://what3words.com/"
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#12458D] hover:underline"
                    >
                      Find on map
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <input
                    type="text"
                    value={deliveryWhat3Words}
                    onChange={(e) => setDeliveryWhat3Words(e.target.value)}
                    placeholder="e.g. ///filled.count.soap"
                    className={`w-full rounded-xl border bg-white px-3 py-2 text-sm text-slate-900 ${
                      isW3wInvalid
                        ? "border-red-400 focus:outline-none focus:border-red-500"
                        : "border-slate-300"
                    }`}
                  />
                  {isW3wInvalid && (
                    <p className="text-[11px] text-red-600 font-medium mt-1">
                      Enter a valid 3-word address (e.g. ///filled.count.soap).
                    </p>
                  )}
                </div>
              </div>

              {/* Live Category Availability Overview */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#12458D]" />
                  Live Fleet Availability ({dropOffDate} to {pickUpDate} •{" "}
                  {pricing.hireDays} days)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {categories.map((cat) => {
                    const freeCount = getAvailableUnitsForCategory(
                      cat.id,
                      dropOffDate,
                      pickUpDate,
                      units,
                      bookings,
                      blockouts
                    ).length;
                    return (
                      <div
                        key={cat.id}
                        className={`p-3 rounded-xl border text-xs ${
                          freeCount > 0
                            ? "bg-emerald-50/50 border-emerald-200"
                            : "bg-red-50/50 border-red-200"
                        }`}
                      >
                        <p className="font-bold text-slate-900 truncate">
                          {cat.name}
                        </p>
                        <p className="text-slate-600 mt-0.5">
                          £{cat.dailyRate}/day • Del £{cat.deliveryFee}
                        </p>
                        <p
                          className={`font-bold mt-1 ${
                            freeCount > 0
                              ? "text-emerald-700"
                              : "text-red-700"
                          }`}
                        >
                          {freeCount > 0
                            ? `${freeCount} unit(s) available`
                            : "Fully booked"}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Trailer Selection */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Selected Trailer(s)
                  </h4>
                  <button
                    type="button"
                    onClick={handleAddTrailer}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-[#12458D] text-xs font-bold border border-sky-200 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Another Trailer
                  </button>
                </div>

                {trailerAllocationPreview.map((item, idx) => (
                  <div
                    key={item.key}
                    className="p-3.5 rounded-xl border border-slate-200 bg-white grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                  >
                    <div className="md:col-span-5">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Trailer Category #{idx + 1}
                      </label>
                      <select
                        value={item.categoryId}
                        onChange={(e) => {
                          const val = e.target.value;
                          setRequestedTrailers((prev) =>
                            prev.map((t) =>
                              t.key === item.key
                                ? { ...t, categoryId: val, preferredUnitId: undefined }
                                : t
                            )
                          );
                        }}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-semibold text-slate-900"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} (£{c.dailyRate}/day)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Temperature
                      </label>
                      <select
                        value={item.storageTemperature}
                        onChange={(e) => {
                          const val = e.target.value as StorageTemperatureOption;
                          setRequestedTrailers((prev) =>
                            prev.map((t) =>
                              t.key === item.key
                                ? { ...t, storageTemperature: val }
                                : t
                            )
                          );
                        }}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-900"
                      >
                        {STORAGE_TEMPS.map((temp) => (
                          <option key={temp} value={temp}>
                            {temp}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Reserved Unit
                      </label>
                      {item.availableUnits.length > 0 ? (
                        <select
                          value={item.allocatedUnit?.id || ""}
                          onChange={(e) => {
                            const val = e.target.value;
                            setRequestedTrailers((prev) =>
                              prev.map((t) =>
                                t.key === item.key
                                  ? { ...t, preferredUnitId: val }
                                  : t
                              )
                            );
                          }}
                          className="w-full rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-2 text-xs font-bold text-emerald-900"
                        >
                          {item.availableUnits.map((u) => (
                            <option key={u.id} value={u.id}>
                              #{u.unitCode} ({u.name})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="px-2.5 py-2 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-bold">
                          None available
                        </div>
                      )}
                    </div>

                    <div className="md:col-span-1 flex justify-end">
                      {requestedTrailers.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveTrailer(item.key)}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Add-ons */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Optional Hire Add-Ons
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {enabledAddons.map((addon) => {
                    const checked = selectedAddonIds.includes(addon.id);
                    return (
                      <label
                        key={addon.id}
                        className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer text-xs transition ${
                          checked
                            ? "bg-sky-50 border-[#12458D]"
                            : "bg-white border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleAddon(addon.id)}
                            className="rounded text-[#12458D]"
                          />
                          <span className="font-semibold text-slate-800">
                            {addon.name}
                          </span>
                        </div>
                        <span className="font-bold text-slate-900">
                          £{addon.price}
                          {addon.billingType === "per_day" ? "/day" : " flat"}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: PHONE QUOTE & CONFIRM */}
          {step === 3 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-6 space-y-4">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">
                    Optional Phone Price Adjustment
                  </h3>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Admin Custom Discount (£ off pre-VAT)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="5"
                      value={adminDiscount}
                      onChange={(e) => setAdminDiscount(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Discount / Quote Note
                    </label>
                    <input
                      type="text"
                      value={priceOverrideNote}
                      onChange={(e) => setPriceOverrideNote(e.target.value)}
                      placeholder="e.g. Returning customer loyalty discount"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Internal Admin Notes
                    </label>
                    <textarea
                      rows={2}
                      value={adminInternalNotes}
                      onChange={(e) => setAdminInternalNotes(e.target.value)}
                      placeholder="Notes from phone call..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                </div>

                {/* Email Notification Controls */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#12458D]" />
                    <h3 className="text-sm font-bold text-slate-900">
                      Email Notification Controls
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Choose which automated Firebase emails are queued for this
                    booking.
                  </p>
                  <div className="space-y-2 text-xs">
                    <label
                      className={`flex items-start gap-2.5 p-2.5 rounded-lg border bg-white cursor-pointer transition ${
                        createNewCustomer
                          ? "border-slate-200 hover:border-[#12458D]"
                          : "border-slate-100 opacity-60"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={emailControls.sendAccountWelcomeEmail}
                        onChange={(e) =>
                          setEmailControls((prev) => ({
                            ...prev,
                            sendAccountWelcomeEmail: e.target.checked,
                          }))
                        }
                        className="mt-0.5 rounded text-[#12458D]"
                      />
                      <div>
                        <span className="font-semibold text-slate-900 block">
                          Account Welcome &amp; SSO Link
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {createNewCustomer
                            ? "Sends passwordless sign-in link to new customer."
                            : "Applies when creating a new customer account."}
                        </span>
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-white hover:border-[#12458D] cursor-pointer transition">
                      <input
                        type="checkbox"
                        checked={emailControls.sendNewBookingEmail}
                        onChange={(e) =>
                          setEmailControls((prev) => ({
                            ...prev,
                            sendNewBookingEmail: e.target.checked,
                          }))
                        }
                        className="mt-0.5 rounded text-[#12458D]"
                      />
                      <div>
                        <span className="font-semibold text-slate-900 block">
                          New Booking Received
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Sends booking reference and date summary.
                        </span>
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-white hover:border-[#12458D] cursor-pointer transition">
                      <input
                        type="checkbox"
                        checked={emailControls.sendCompleteFormEmail}
                        onChange={(e) =>
                          setEmailControls((prev) => ({
                            ...prev,
                            sendCompleteFormEmail: e.target.checked,
                          }))
                        }
                        className="mt-0.5 rounded text-[#12458D]"
                      />
                      <div>
                        <span className="font-semibold text-slate-900 block">
                          Complete Booking Form &amp; Deposit Link
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Prompts customer to pay deposit and finish delivery
                          details.
                        </span>
                      </div>
                    </label>

                    <label className="flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 bg-white hover:border-[#12458D] cursor-pointer transition">
                      <input
                        type="checkbox"
                        checked={emailControls.sendCompletionReviewEmail}
                        onChange={(e) =>
                          setEmailControls((prev) => ({
                            ...prev,
                            sendCompletionReviewEmail: e.target.checked,
                          }))
                        }
                        className="mt-0.5 rounded text-[#12458D]"
                      />
                      <div>
                        <span className="font-semibold text-slate-900 block">
                          Booking Completed &amp; Google Review Request
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Automatically sent when hire status moves to
                          Completed.
                        </span>
                      </div>
                    </label>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                  <p className="font-bold">What happens next?</p>
                  <p>
                    1. Unit(s) are immediately held on the calendar as{" "}
                    <strong>Awaiting Deposit &amp; Info</strong>.
                  </p>
                  <p>
                    2. Customer logs in via their email link to pay the{" "}
                    <strong>£{pricing.depositAmount.toFixed(2)} deposit</strong>{" "}
                    and complete the <strong>Delivery Questionnaire</strong>.
                  </p>
                  <p>
                    3. Once complete, the booking moves to{" "}
                    <strong>Pending Approval</strong> for final sign-off &amp;
                    driver allocation.
                  </p>
                </div>
              </div>

              {/* Quote Summary Card */}
              <div className="lg:col-span-6 bg-[#12458D] text-white rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-white/15 pb-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-sky-200 font-bold">
                      Phone Quote Summary
                    </p>
                    <h3 className="text-lg font-bold">
                      {createNewCustomer
                        ? `${newFirstName} ${newLastName}`
                        : `${selectedCustomerObj?.firstName} ${selectedCustomerObj?.lastName}`}
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-white/15 text-xs font-bold">
                    {pricing.hireDays} Hire Days
                  </span>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-sky-100">
                      Trailer Hire ({requestedTrailers.length}x trailer)
                    </span>
                    <span className="font-semibold">
                      £{pricing.subtotalHire.toFixed(2)}
                    </span>
                  </div>
                  {pricing.discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-300">
                      <span>Multi-Day Discount</span>
                      <span>-£{pricing.discountAmount.toFixed(2)}</span>
                    </div>
                  )}
                  {pricing.adminDiscountAdjustment > 0 && (
                    <div className="flex justify-between text-emerald-300">
                      <span>Admin Phone Adjustment</span>
                      <span>
                        -£{pricing.adminDiscountAdjustment.toFixed(2)}
                      </span>
                    </div>
                  )}
                  {pricing.addonsTotal > 0 && (
                    <div className="flex justify-between">
                      <span className="text-sky-100">Hire Add-Ons</span>
                      <span>£{pricing.addonsTotal.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-sky-100">
                      Delivery &amp; Collection Fee
                    </span>
                    <span>£{pricing.deliveryFeeTotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-sky-100">UK VAT ({vatRate}%)</span>
                    <span>£{pricing.vatAmount.toFixed(2)}</span>
                  </div>
                </div>

                <div className="border-t border-white/20 pt-3 flex items-baseline justify-between">
                  <span className="text-sm font-bold">
                    Total Quote (inc. VAT)
                  </span>
                  <span className="text-2xl font-extrabold">
                    £{pricing.totalPrice.toFixed(2)}
                  </span>
                </div>

                <div className="bg-white/10 rounded-xl p-3 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-sky-200">
                      Non-Refundable Booking Deposit Due
                    </p>
                    <p className="text-[11px] text-sky-100">
                      Subject to 20% UK VAT • Remaining balance: £
                      {Math.max(
                        0,
                        pricing.totalPrice - pricing.depositAmount
                      ).toFixed(2)}
                    </p>
                  </div>
                  <span className="text-xl font-extrabold text-sky-300">
                    £{pricing.depositAmount.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: FIREBASE EMAIL DISPATCH & CUSTOMER LINKS */}
          {step === 4 && createdBooking && createdCustomer && (() => {
            const liveCreatedBooking =
              bookings.find((b) => b.id === createdBooking.id) || createdBooking;
            const controls =
              liveCreatedBooking.emailControls || DEFAULT_BOOKING_EMAIL_CONTROLS;
            const logs = liveCreatedBooking.emailLogs || [];

            const getTemplateLog = (key: string) =>
              [...logs].reverse().find((l) => l.templateKey === key);

            const renderStatusBadge = (
              enabled: boolean,
              templateKey: string,
              notApplicableLabel?: string
            ) => {
              if (notApplicableLabel) {
                return (
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                    {notApplicableLabel}
                  </span>
                );
              }
              const log = getTemplateLog(templateKey);
              if (log) {
                const badgeClass =
                  log.status === "queued"
                    ? "bg-emerald-100 text-emerald-800"
                    : log.status === "failed"
                    ? "bg-red-100 text-red-800"
                    : "bg-slate-200 text-slate-700";
                const label =
                  log.status === "queued"
                    ? "Queued via Firebase"
                    : log.status === "skipped_by_admin"
                    ? "Skipped by Admin"
                    : log.status === "skipped_disabled"
                    ? "Template Disabled"
                    : "Failed";
                return (
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${badgeClass}`}
                  >
                    {label}
                  </span>
                );
              }
              return enabled ? (
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                  Queued via Firebase
                </span>
              ) : (
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                  Skipped by Admin
                </span>
              );
            };

            return (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                    <div>
                      <h3 className="text-sm font-bold text-emerald-950">
                        Booking {liveCreatedBooking.bookingReference} Created
                        (Awaiting Deposit &amp; Info)
                      </h3>
                      <p className="text-xs text-emerald-800">
                        Unit(s){" "}
                        {liveCreatedBooking.trailers
                          .map((t) => `#${t.allocatedUnitCode}`)
                          .join(", ")}{" "}
                        reserved for {liveCreatedBooking.dropOffDate} to{" "}
                        {liveCreatedBooking.pickUpDate}.
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-orange-100 text-orange-900 border border-orange-300 text-xs font-bold shrink-0">
                    Not Yet Confirmed
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Email 1: New Account Welcome & SSO Link */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#12458D]">
                        <Mail className="w-4 h-4 shrink-0" />
                        {wasNewCustomer
                          ? "Account Welcome & SSO Link"
                          : "Existing Customer Account"}
                      </span>
                      {renderStatusBadge(
                        controls.sendAccountWelcomeEmail,
                        "account_welcome_sso",
                        wasNewCustomer ? undefined : "Existing Account"
                      )}
                    </div>
                    <p className="text-xs text-slate-600">
                      {wasNewCustomer
                        ? controls.sendAccountWelcomeEmail
                          ? `Firebase will email a passwordless SSO sign-in link to ${createdCustomer.email}.`
                          : `Welcome email was skipped by admin. Share this sign-in link manually if needed:`
                        : `${createdCustomer.firstName} already has an account (${createdCustomer.email}) and can sign in directly:`}
                    </p>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={inviteUrl}
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-mono text-slate-700"
                      />
                      <button
                        type="button"
                        onClick={() => copyToClipboard(inviteUrl, "invite")}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-700"
                      >
                        {copiedLink === "invite" ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        Copy
                      </button>
                    </div>
                  </div>

                  {/* Email 2: Booking Received & Complete Form */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                        <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                        Booking Confirmation &amp; Form
                      </span>
                      {renderStatusBadge(
                        controls.sendNewBookingEmail,
                        "new_booking"
                      )}
                    </div>
                    <div className="bg-white rounded-lg border border-slate-200 p-3 text-xs text-slate-700 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">
                          New Booking Email
                        </span>
                        {renderStatusBadge(
                          controls.sendNewBookingEmail,
                          "new_booking"
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">
                          Complete Booking Form Email
                        </span>
                        {renderStatusBadge(
                          controls.sendCompleteFormEmail,
                          "complete_booking_form"
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">
                          Post-Hire Google Review Email
                        </span>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-sky-100 text-[#12458D]">
                          {controls.sendCompletionReviewEmail
                            ? "Armed for Completion"
                            : "Skipped by Admin"}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={portalUrl}
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-mono text-slate-700"
                      />
                      <button
                        type="button"
                        onClick={() => copyToClipboard(portalUrl, "portal")}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-700"
                      >
                        {copiedLink === "portal" ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        Copy
                      </button>
                    </div>
                  </div>
                </div>

                {/* Live Email Delivery Logs */}
                {logs.length > 0 && (
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Live Firebase Email Delivery Log ({logs.length})
                    </h4>
                    <div className="divide-y divide-slate-100 text-xs">
                      {logs.map((log) => (
                        <div
                          key={log.id}
                          className="py-2 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div>
                            <span className="font-semibold text-slate-900">
                              {log.templateKey}
                            </span>
                            <span className="text-slate-500 ml-2">
                              → {log.to}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                                log.status === "queued"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : log.status === "failed"
                                  ? "bg-red-100 text-red-800"
                                  : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {log.status}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              {new Date(log.sentAt).toLocaleTimeString()}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <div>
            {step > 1 && step < 4 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700"
              >
                ← Back
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {step < 4 ? (
              <button
                type="button"
                onClick={resetAndClose}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                Cancel
              </button>
            ) : null}

            {step === 1 && (
              <button
                type="button"
                disabled={!canProceedStep1}
                onClick={() => setStep(2)}
                className="px-5 py-2 rounded-xl bg-[#12458D] hover:bg-[#0e3670] disabled:opacity-40 text-white text-xs font-bold transition"
              >
                Next: Dates &amp; Availability →
              </button>
            )}

            {step === 2 && (
              <button
                type="button"
                disabled={!allTrailersAvailable || isW3wInvalid}
                onClick={() => setStep(3)}
                className="px-5 py-2 rounded-xl bg-[#12458D] hover:bg-[#0e3670] disabled:opacity-40 text-white text-xs font-bold transition"
              >
                Next: Review Phone Quote →
              </button>
            )}

            {step === 3 && (
              <button
                type="button"
                disabled={submitting || !allTrailersAvailable}
                onClick={handleGenerateBooking}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold transition flex items-center gap-1.5"
              >
                <ThermometerSnowflake className="w-4 h-4" />
                {submitting
                  ? "Generating..."
                  : "Confirm & Generate Unconfirmed Booking"}
              </button>
            )}

            {step === 4 && (
              <button
                type="button"
                onClick={resetAndClose}
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
              >
                Done &amp; Return to Admin
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
