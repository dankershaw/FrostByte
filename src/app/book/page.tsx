"use client";

import React, { Suspense, useState, useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useFrostByte } from "@/context/FrostByteContext";
import {
  Booking,
  BookedTrailerItem,
  LocationAccessOption,
  QuoteEnquiry,
  SiteQuestion,
  StorageTemperatureOption,
  SurfaceLevelOption,
  SurfaceTypeOption,
} from "@/types";
import {
  addWorkingDays,
  calculateBookingPricing,
  getAvailableUnitsForCategory,
  isValidWhat3Words,
  normalizeWhat3Words,
} from "@/lib/availability";
import { What3WordsPicker } from "@/components/What3WordsPicker";
import {
  Calendar,
  CheckCircle2,
  Plus,
  Trash2,
  ThermometerSnowflake,
  FileText,
  User,
  AlertTriangle,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Info,
  Lock,
  PauseCircle,
  Tag,
} from "lucide-react";

const STORAGE_TEMPS: StorageTemperatureOption[] = [
  "+3 / +5c – Food",
  "+8 / +10c – Drinks",
  "-18c / -21c Frozen",
];

function BookingFormInner({ embed = false }: { embed?: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    currentUser,
    categories,
    units,
    bookings,
    blockouts,
    users,
    premiumDates,
    counties,
    addons,
    siteQuestions,
    publicBookingSettings,
    quoteEnquiries,
    vatRate,
    saveBooking,
    saveUserProfile,
    saveQuoteEnquiry,
  } = useFrostByte();

  // 3-step gated flow: 1 = Dates/Trailers/Add-Ons/Site, 2 = Contact/Delivery Gate, 3 = Quote Revealed & Confirm
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [activeQuoteEnquiry, setActiveQuoteEnquiry] =
    useState<QuoteEnquiry | null>(null);
  const [loadedQuoteKey, setLoadedQuoteKey] = useState<string | null>(null);

  // 1. Customer Contact (blank initial state — zero PII pre-fill)
  const [customerFirstName, setCustomerFirstName] = useState("");
  const [customerLastName, setCustomerLastName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");

  // 2. Invoice Details (blank initial state)
  const [companyName, setCompanyName] = useState("");
  const [invoiceStreet1, setInvoiceStreet1] = useState("");
  const [invoiceStreet2, setInvoiceStreet2] = useState("");
  const [invoiceCity, setInvoiceCity] = useState("");
  const [invoiceCounty, setInvoiceCounty] = useState("");
  const [invoicePostCode, setInvoicePostCode] = useState("");
  const [invoicePhone, setInvoicePhone] = useState("");
  const [invoiceEmail, setInvoiceEmail] = useState("");

  // 3. Delivery Address & Contact (blank initial state)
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

  // 4. Event & Hire Dates
  const [eventName, setEventName] = useState("");
  const [eventDate, setEventDate] = useState(() =>
    new Date(Date.now() + 4 * 86400000).toISOString().split("T")[0]
  );
  const [dropOffDate, setDropOffDate] = useState(() =>
    new Date(Date.now() + 3 * 86400000).toISOString().split("T")[0]
  );
  const [pickUpDate, setPickUpDate] = useState(() =>
    new Date(Date.now() + 6 * 86400000).toISOString().split("T")[0]
  );
  const [preferredDropOffWindow, setPreferredDropOffWindow] =
    useState("08:00 - 12:00");
  const [preferredPickUpWindow, setPreferredPickUpWindow] =
    useState("09:00 - 13:00");

  // 5. Trailer Selection & Product Storage Temperature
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

  // 6. Dynamic Section 5 Questionnaire & Level Trailer Notice
  const [questionnaireAnswers, setQuestionnaireAnswers] = useState<
    Record<string, string | boolean>
  >({});
  const [unevenSurfaceAcknowledged, setUnevenSurfaceAcknowledged] =
    useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(
    null
  );

  const enabledAddons = useMemo(
    () =>
      [...addons]
        .filter((a) => a.enabled)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [addons]
  );

  const enabledSiteQuestions = useMemo(
    () =>
      [...siteQuestions]
        .filter((q) => q.enabled)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [siteQuestions]
  );

  // Resume saved QuoteEnquiry via ?quote=<id>&token=<resumeToken>
  useEffect(() => {
    const quoteId = searchParams.get("quote");
    const token = searchParams.get("token");
    if (!quoteId || !token) return;
    const key = `${quoteId}:${token}`;
    if (loadedQuoteKey === key) return;

    const matched = quoteEnquiries.find(
      (q) => q.id === quoteId && q.resumeToken === token
    );
    if (!matched) return;

    const timer = setTimeout(() => {
      setLoadedQuoteKey(key);
      setActiveQuoteEnquiry(matched);
      setCustomerFirstName(matched.customerFirstName);
      setCustomerLastName(matched.customerLastName);
      setCustomerEmail(matched.customerEmail);
      setCustomerPhone(matched.customerPhone);
      setCompanyName(matched.companyName || "");
      setSameDeliveryAsInvoice(false);
      setDeliveryStreet1(matched.deliveryAddress.street1 || "");
      setDeliveryStreet2(matched.deliveryAddress.street2 || "");
      setDeliveryCity(matched.deliveryAddress.city || "");
      setDeliveryCounty(matched.deliveryAddress.county || "");
      setDeliveryPostCode(matched.deliveryAddress.postCode || "");
      setDeliveryWhat3Words(matched.deliveryWhat3Words || "");
      setInvoiceStreet1((prev) => prev || matched.deliveryAddress.street1 || "");
      setInvoiceStreet2((prev) => prev || matched.deliveryAddress.street2 || "");
      setInvoiceCity((prev) => prev || matched.deliveryAddress.city || "");
      setInvoiceCounty((prev) => prev || matched.deliveryAddress.county || "");
      setInvoicePostCode((prev) => prev || matched.deliveryAddress.postCode || "");
      setDropOffDate(matched.dropOffDate);
      setPickUpDate(matched.pickUpDate);
      setPreferredDropOffWindow(
        matched.preferredDropOffWindow || "08:00 - 12:00"
      );
      setPreferredPickUpWindow(
        matched.preferredPickUpWindow || "09:00 - 13:00"
      );
      setEventName(matched.eventName || "");
      setEventDate(matched.eventDate || "");
      if (matched.requestedTrailers?.length > 0) {
        setRequestedTrailers(matched.requestedTrailers);
      }
      setSelectedAddonIds(matched.selectedAddonIds || []);
      if (matched.questionnaireAnswers) {
        setQuestionnaireAnswers(matched.questionnaireAnswers);
      }
      setStep(3);
    }, 0);

    return () => clearTimeout(timer);
  }, [searchParams, quoteEnquiries, loadedQuoteKey]);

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

  // Base pricing (before any admin discount offer)
  const basePricing = useMemo(() => {
    return calculateBookingPricing(
      requestedTrailers,
      selectedAddonIds,
      dropOffDate,
      pickUpDate,
      categories,
      0,
      premiumDates,
      vatRate,
      addons
    );
  }, [
    requestedTrailers,
    selectedAddonIds,
    dropOffDate,
    pickUpDate,
    categories,
    premiumDates,
    vatRate,
    addons,
  ]);

  // Compute admin discount adjustment if a QuoteEnquiry has a discountOffer
  const adminDiscountAmount = useMemo(() => {
    if (!activeQuoteEnquiry?.discountOfferValue) return 0;
    const val = Number(activeQuoteEnquiry.discountOfferValue) || 0;
    if (val <= 0) return 0;
    if (activeQuoteEnquiry.discountOfferType === "percent") {
      return Number(((basePricing.subtotalHire * val) / 100).toFixed(2));
    }
    return Number(val.toFixed(2));
  }, [activeQuoteEnquiry, basePricing.subtotalHire]);

  const pricing = useMemo(() => {
    return calculateBookingPricing(
      requestedTrailers,
      selectedAddonIds,
      dropOffDate,
      pickUpDate,
      categories,
      adminDiscountAmount,
      premiumDates,
      vatRate,
      addons
    );
  }, [
    requestedTrailers,
    selectedAddonIds,
    dropOffDate,
    pickUpDate,
    categories,
    adminDiscountAmount,
    premiumDates,
    vatRate,
    addons,
  ]);

  const matchedCountyRule = useMemo(() => {
    const trimmed = deliveryCounty.trim().toLowerCase();
    if (!trimmed) return null;
    return counties.find((c) => c.county.toLowerCase() === trimmed) || null;
  }, [deliveryCounty, counties]);

  const countyBlocked = Boolean(matchedCountyRule && !matchedCountyRule.deliver);

  const minWorkingDropoffIso = useMemo(() => {
    const minDate = addWorkingDays(new Date(), 2);
    const y = minDate.getFullYear();
    const m = String(minDate.getMonth() + 1).padStart(2, "0");
    const d = String(minDate.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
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

  const setQuestionAnswer = (
    questionId: string,
    value: string | boolean
  ) => {
    setQuestionnaireAnswers((prev) => ({
      ...prev,
      [questionId]: value,
    }));
  };

  // Sync legacy fields from dynamic siteQuestions answers
  const extractLegacySiteFields = () => {
    let locationAccess: LocationAccessOption = "Easy";
    let surfaceType: SurfaceTypeOption = "Hard Standing";
    let surfaceLevel: SurfaceLevelOption = "Flat";
    let assistanceAvailable: "Yes" | "No" = "Yes";
    let additionalComments = "";

    for (const q of enabledSiteQuestions) {
      const ans = questionnaireAnswers[q.id];
      if (ans === undefined || ans === null) continue;
      const strAns = typeof ans === "boolean" ? (ans ? "Yes" : "No") : String(ans);

      switch (q.legacyFieldKey) {
        case "locationAccess":
          if (
            strAns === "Easy" ||
            strAns === "Not so Easy" ||
            strAns === "Secured"
          ) {
            locationAccess = strAns;
          }
          break;
        case "surfaceType":
          if (
            strAns === "Field" ||
            strAns === "Gravel" ||
            strAns === "Hard Standing"
          ) {
            surfaceType = strAns;
          }
          break;
        case "surfaceLevel":
          if (
            strAns === "Flat" ||
            strAns === "Slightly Sloped" ||
            strAns === "Hill"
          ) {
            surfaceLevel = strAns;
          }
          break;
        case "assistanceAvailable":
          if (strAns === "Yes" || strAns === "No") {
            assistanceAvailable = strAns;
          }
          break;
        case "additionalComments":
          additionalComments = strAns.trim();
          break;
        default:
          break;
      }
    }

    return {
      locationAccess,
      surfaceType,
      surfaceLevel,
      assistanceAvailable,
      additionalComments,
    };
  };

  const validateStep1 = (): string | null => {
    if (!dropOffDate || !pickUpDate) {
      return "Please select both Drop Off and Pick Up dates.";
    }
    if (dropOffDate > pickUpDate) {
      return "Pick Up Date must be on or after Drop Off Date.";
    }
    const unallocated = allocationPreview.find((a) => !a.allocatedUnit);
    if (unallocated) {
      const cat = categories.find((c) => c.id === unallocated.categoryId);
      return `No available physical unit in "${
        cat?.name || "selected category"
      }" for ${dropOffDate} to ${pickUpDate}. Please choose an alternative trailer size or adjust your dates.`;
    }
    for (const q of enabledSiteQuestions) {
      if (!q.required) continue;
      const ans = questionnaireAnswers[q.id];
      if (q.type === "checkbox") {
        if (ans !== true) {
          return `Please complete required question: "${q.label}".`;
        }
      } else if (!ans || String(ans).trim() === "") {
        return `Please answer required question: "${q.label}".`;
      }
    }
    if (!unevenSurfaceAcknowledged) {
      return "Please acknowledge the uneven surface notice before continuing.";
    }
    return null;
  };

  const validateStep2 = (): string | null => {
    if (
      !customerFirstName.trim() ||
      !customerLastName.trim() ||
      !customerPhone.trim() ||
      !customerEmail.trim()
    ) {
      return "Please fill in all required Customer Contact fields.";
    }
    if (
      !invoiceStreet1.trim() ||
      !invoiceCity.trim() ||
      !invoiceCounty.trim() ||
      !invoicePostCode.trim()
    ) {
      return "Please fill in all required Invoice Address fields.";
    }
    if (
      !deliveryStreet1.trim() ||
      !deliveryCity.trim() ||
      !deliveryCounty.trim() ||
      !deliveryPostCode.trim()
    ) {
      return "Please fill in all required Delivery Address fields.";
    }
    if (countyBlocked) {
      return `We are currently unable to deliver to ${matchedCountyRule?.county}. Please select a deliverable county.`;
    }
    if (deliveryWhat3Words.trim() && !isValidWhat3Words(deliveryWhat3Words)) {
      return "what3words address must be in the format ///word.word.word (3 words separated by dots).";
    }
    return null;
  };

  const handleStep1Continue = () => {
    setSubmitError(null);
    const err = validateStep1();
    if (err) {
      setSubmitError(err);
      return;
    }
    setStep(2);
    if (!embed) window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleUnlockQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const err1 = validateStep1();
    if (err1) {
      setSubmitError(err1);
      setStep(1);
      return;
    }
    const err2 = validateStep2();
    if (err2) {
      setSubmitError(err2);
      return;
    }

    setSubmitting(true);
    try {
      const nowIso = new Date().toISOString();
      const enquiryId = activeQuoteEnquiry?.id || `quote-${Date.now()}`;
      const resumeToken =
        activeQuoteEnquiry?.resumeToken ||
        `${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;

      const enquiry: QuoteEnquiry = {
        id: enquiryId,
        quoteReference:
          activeQuoteEnquiry?.quoteReference ||
          `FBQ-2026-${Math.floor(1000 + Math.random() * 8900)}`,
        resumeToken,
        status: activeQuoteEnquiry?.status || "New",
        customerFirstName: customerFirstName.trim(),
        customerLastName: customerLastName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        companyName: companyName.trim() || undefined,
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
        dropOffDate,
        pickUpDate,
        preferredDropOffWindow,
        preferredPickUpWindow,
        eventName: eventName.trim() || undefined,
        eventDate: eventDate || undefined,
        requestedTrailers,
        selectedAddonIds,
        questionnaireAnswers,
        subtotalHire: pricing.subtotalHire,
        addonsTotal: pricing.addonsTotal,
        deliveryFeeTotal: pricing.deliveryFeeTotal,
        depositTotal: pricing.depositTotal,
        premiumSurchargeTotal: pricing.premiumSurchargeTotal,
        vatAmount: pricing.vatAmount,
        totalPrice: pricing.totalPrice,
        discountOfferType: activeQuoteEnquiry?.discountOfferType,
        discountOfferValue: activeQuoteEnquiry?.discountOfferValue,
        discountOfferNote: activeQuoteEnquiry?.discountOfferNote,
        followUpNotes: activeQuoteEnquiry?.followUpNotes,
        convertedBookingId: activeQuoteEnquiry?.convertedBookingId,
        createdAt: activeQuoteEnquiry?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      await saveQuoteEnquiry(enquiry);
      setActiveQuoteEnquiry(enquiry);
      setStep(3);
      if (!embed) window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : "Failed to generate instant quote."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmBooking = async () => {
    setSubmitError(null);
    const err1 = validateStep1();
    if (err1) {
      setSubmitError(err1);
      return;
    }
    const err2 = validateStep2();
    if (err2) {
      setSubmitError(err2);
      return;
    }

    setSubmitting(true);
    try {
      const normalizedEmail = customerEmail.trim().toLowerCase();
      let resolvedCustomer =
        users.find((u) => u.email.toLowerCase() === normalizedEmail) ||
        (currentUser && currentUser.email.toLowerCase() === normalizedEmail
          ? currentUser
          : undefined);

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
      } else {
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

      const legacySite = extractLegacySiteFields();
      const nowIso = new Date().toISOString();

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
        locationAccess: legacySite.locationAccess,
        surfaceType: legacySite.surfaceType,
        surfaceLevel: legacySite.surfaceLevel,
        unevenSurfaceAcknowledged,
        assistanceAvailable: legacySite.assistanceAvailable,
        additionalComments: legacySite.additionalComments || undefined,
        questionnaireAnswers,
        subtotalHire: pricing.subtotalHire,
        discountAmount: pricing.discountAmount,
        adminDiscountAdjustment:
          adminDiscountAmount > 0 ? adminDiscountAmount : undefined,
        priceOverrideNote: activeQuoteEnquiry?.discountOfferNote || undefined,
        premiumSurchargeTotal: pricing.premiumSurchargeTotal,
        addonsTotal: pricing.addonsTotal,
        deliveryFeeTotal: pricing.deliveryFeeTotal,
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
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await saveBooking(newBooking);

      if (activeQuoteEnquiry) {
        const convertedEnquiry: QuoteEnquiry = {
          ...activeQuoteEnquiry,
          status: "Converted",
          convertedBookingId: newBooking.id,
          updatedAt: nowIso,
        };
        await saveQuoteEnquiry(convertedEnquiry);
        setActiveQuoteEnquiry(convertedEnquiry);
      }

      setConfirmedBooking(newBooking);
      if (!embed) window.scrollTo({ top: 0, behavior: "smooth" });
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

  // 1. Public Booking Toggle check
  if (!publicBookingSettings.publicBookingEnabled) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <PauseCircle className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            {publicBookingSettings.disabledTitle ||
              "Online Bookings Temporarily Paused"}
          </h1>
          <p className="text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
            {publicBookingSettings.disabledMessage ||
              "We are currently taking bookings by phone or email only. Please contact our team and we will be happy to arrange your refrigerated trailer hire."}
          </p>
        </div>
      </div>
    );
  }

  // Confirmed Booking View
  if (confirmedBooking) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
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
                Booking Request Received &amp; Fleet Unit Reserved!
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

            <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <p className="text-xs text-slate-500">
                  Total Hire &amp; Deposit Estimate (inc. 20% UK VAT &amp;
                  Delivery)
                </p>
                <p className="text-2xl font-bold text-[#12458D]">
                  £{confirmedBooking.totalPrice.toFixed(2)}
                </p>
                {(confirmedBooking.depositTotal ?? 0) > 0 && (
                  <p className="text-xs font-semibold text-amber-700 mt-0.5">
                    Includes £{(confirmedBooking.depositTotal ?? 0).toFixed(2)}{" "}
                    Non-Refundable Booking Deposit (subject to 20% UK VAT)
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmedBooking(null);
                    setActiveQuoteEnquiry(null);
                    setStep(1);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100 transition"
                >
                  Book Another Trailer
                </button>
                {!embed && (
                  <button
                    type="button"
                    onClick={() => router.push("/")}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#12458D] text-white text-xs font-semibold hover:bg-[#0e3670] transition shadow-sm"
                  >
                    Back to Home
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const renderSiteQuestionField = (q: SiteQuestion) => {
    const val = questionnaireAnswers[q.id];

    if (q.type === "radio") {
      const options = q.options || [];
      return (
        <div key={q.id} className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700">
            {q.label} {q.required && <span className="text-red-600">*</span>}
          </label>
          {q.helpText && (
            <p className="text-[11px] text-slate-500">{q.helpText}</p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {options.map((opt) => {
              const selected = val === opt;
              return (
                <label
                  key={opt}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-medium cursor-pointer transition ${
                    selected
                      ? "border-[#12458D] bg-sky-50 text-[#12458D] font-bold"
                      : "border-slate-200 hover:bg-slate-50 text-slate-700"
                  }`}
                >
                  <input
                    type="radio"
                    name={`sq-${q.id}`}
                    checked={selected}
                    onChange={() => setQuestionAnswer(q.id, opt)}
                  />
                  {opt}
                </label>
              );
            })}
          </div>
        </div>
      );
    }

    if (q.type === "select") {
      const options = q.options || [];
      return (
        <div key={q.id} className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">
            {q.label} {q.required && <span className="text-red-600">*</span>}
          </label>
          {q.helpText && (
            <p className="text-[11px] text-slate-500">{q.helpText}</p>
          )}
          <select
            value={typeof val === "string" ? val : ""}
            onChange={(e) => setQuestionAnswer(q.id, e.target.value)}
            required={q.required}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 bg-white"
          >
            <option value="">Select an option...</option>
            {options.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      );
    }

    if (q.type === "checkbox") {
      const checked = val === true;
      return (
        <div key={q.id} className="space-y-1">
          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer text-xs">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setQuestionAnswer(q.id, e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-[#12458D]"
            />
            <div>
              <span className="font-semibold text-slate-800">
                {q.label}{" "}
                {q.required && <span className="text-red-600">*</span>}
              </span>
              {q.helpText && (
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {q.helpText}
                </p>
              )}
            </div>
          </label>
        </div>
      );
    }

    if (q.type === "textarea") {
      return (
        <div key={q.id} className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">
            {q.label} {q.required && <span className="text-red-600">*</span>}
          </label>
          {q.helpText && (
            <p className="text-[11px] text-slate-500">{q.helpText}</p>
          )}
          <textarea
            rows={3}
            required={q.required}
            value={typeof val === "string" ? val : ""}
            onChange={(e) => setQuestionAnswer(q.id, e.target.value)}
            className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 focus:border-[#12458D] focus:outline-none"
          />
        </div>
      );
    }

    // default: text
    return (
      <div key={q.id} className="space-y-1.5">
        <label className="block text-xs font-semibold text-slate-700">
          {q.label} {q.required && <span className="text-red-600">*</span>}
        </label>
        {q.helpText && (
          <p className="text-[11px] text-slate-500">{q.helpText}</p>
        )}
        <input
          type="text"
          required={q.required}
          value={typeof val === "string" ? val : ""}
          onChange={(e) => setQuestionAnswer(q.id, e.target.value)}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#12458D] focus:outline-none"
        />
      </div>
    );
  };

  return (
    <div
      className={
        embed
          ? "max-w-7xl mx-auto px-3 sm:px-4 py-4"
          : "max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8"
      }
    >
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-[#0B2B5B] to-[#12458D] rounded-2xl p-6 sm:p-8 text-white mb-6 shadow-md">
        <div className="max-w-3xl space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-sky-200 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5 text-sky-300" />
            CoolHire Online Booking Request &amp; Instant Quote
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Refrigerated Trailer Booking Request Form
          </h1>
          <p className="text-sky-100 text-sm">
            Choose your dates, trailer configuration, and site details, then
            enter your contact &amp; delivery details to unlock your instant
            itemized quote.
          </p>
        </div>

        {/* 3-Step Progress Indicator */}
        <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-4 max-w-2xl">
          {[
            { num: 1, label: "1. Dates, Trailers & Site" },
            { num: 2, label: "2. Contact & Delivery" },
            { num: 3, label: "3. Quote & Confirm" },
          ].map((s) => {
            const active = step === s.num;
            const completed = step > s.num;
            return (
              <div
                key={s.num}
                className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
                  active
                    ? "bg-white text-[#0B2B5B] shadow-sm"
                    : completed
                    ? "bg-emerald-500/25 text-emerald-100 border border-emerald-300/30"
                    : "bg-white/10 text-sky-200"
                }`}
              >
                {completed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                ) : (
                  <span className="w-5 h-5 rounded-full bg-current/15 flex items-center justify-center text-[11px] shrink-0">
                    {s.num}
                  </span>
                )}
                <span className="truncate">{s.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {submitError && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>{submitError}</div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 8 Columns */}
        <div className="lg:col-span-8 space-y-6">
          {/* STEP 1: Dates, Trailers, Add-Ons & Site Questionnaire (NO PRICES) */}
          {step === 1 && (
            <>
              {/* SECTION 1: Hire Dates & Event Details */}
              <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                  <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#12458D] flex items-center justify-center font-bold text-sm">
                    1
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Event &amp; Hire Dates
                    </h2>
                    <p className="text-xs text-slate-500">
                      Select your Drop Off and Pick Up dates to check live fleet
                      availability
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Drop Off Date <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="booking-dropoff-date"
                      type="date"
                      required
                      value={dropOffDate}
                      onChange={(e) => setDropOffDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#12458D] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Pick Up Date <span className="text-red-600">*</span>
                    </label>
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

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Event Name (Optional)
                    </label>
                    <input
                      id="booking-event-name"
                      type="text"
                      value={eventName}
                      onChange={(e) => setEventName(e.target.value)}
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
                      onChange={(e) =>
                        setPreferredDropOffWindow(e.target.value)
                      }
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 bg-white"
                    >
                      <option value="08:00 - 12:00">
                        Morning (08:00 - 12:00)
                      </option>
                      <option value="12:00 - 16:00">
                        Afternoon (12:00 - 16:00)
                      </option>
                      <option value="16:00 - 19:00">
                        Evening (16:00 - 19:00)
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Preferred Pick Up Window
                    </label>
                    <select
                      value={preferredPickUpWindow}
                      onChange={(e) => setPreferredPickUpWindow(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 bg-white"
                    >
                      <option value="09:00 - 13:00">
                        Morning (09:00 - 13:00)
                      </option>
                      <option value="13:00 - 17:00">
                        Afternoon (13:00 - 17:00)
                      </option>
                    </select>
                  </div>
                </div>

                <p className="text-xs text-slate-500 flex items-start gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5">
                  <Info className="w-4 h-4 text-[#12458D] shrink-0 mt-0.5" />
                  <span>
                    Please note: preferred drop-off and pick-up times cannot be
                    guaranteed, though we will do our best to accommodate them.
                  </span>
                </p>

                {leadTimeWarning && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-800 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>
                      Standard notice is 2 working days (earliest{" "}
                      <strong>{minWorkingDropoffIso}</strong>). Short-notice
                      bookings are subject to dispatch confirmation.
                    </span>
                  </div>
                )}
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
                        Trailer Selection &amp; Product Storage Temperature
                      </h2>
                      <p className="text-xs text-slate-500">
                        Choose from our commercial chiller &amp; freezer trailer
                        categories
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

                {/* Quick Category Stock Cards (Specs & Availability ONLY — NO PRICES) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {categories.map((cat) => {
                    const availUnits = categoryAvailabilityMap[cat.id] || [];
                    const isSelectedInFirst =
                      requestedTrailers[0]?.categoryId === cat.id;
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
                        <div className="flex items-center justify-between mt-3 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
                          <span className="font-medium">
                            {cat.internalDimensions}
                          </span>
                          <span className="text-slate-500">
                            {cat.capacityCubicMeters} m³ · {cat.payloadKg} kg
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Configured Trailer Units List */}
                <div className="space-y-3 pt-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Selected Trailers &amp; Temperature Setpoints (
                    {requestedTrailers.length})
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
                              Available for Dates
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
                            Trailer Selection{" "}
                            <span className="text-red-600">*</span>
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
                                  {c.name} ({count > 0 ? `${count} Available` : "Sold Out"})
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
                  ))}
                </div>

                {/* Optional Equipment Add-Ons (NO PRICES in Step 1) */}
                {enabledAddons.length > 0 && (
                  <div className="pt-2 space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      Optional Power &amp; Loading Add-Ons
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {enabledAddons.map((addon) => {
                        const checked = selectedAddonIds.includes(addon.id);
                        return (
                          <label
                            key={addon.id}
                            className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer text-xs transition ${
                              checked
                                ? "border-[#12458D] bg-sky-50/70 font-semibold"
                                : "border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleAddon(addon.id)}
                              className="mt-0.5 rounded border-slate-300 text-[#12458D]"
                            />
                            <div>
                              <span className="text-slate-800 block">
                                {addon.name}
                              </span>
                              {addon.description && (
                                <span className="text-[11px] font-normal text-slate-500 block mt-0.5">
                                  {addon.description}
                                </span>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>

              {/* SECTION 5: Dynamic Site Access, Surface Type, Level & Special Requests */}
              <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
                <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                  <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#12458D] flex items-center justify-center font-bold text-sm">
                    3
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Trailer Location, Surface &amp; Site Access
                    </h2>
                    <p className="text-xs text-slate-500">
                      Required site assessment so our driver brings the right
                      towing vehicle and levelling equipment
                    </p>
                  </div>
                </div>

                <div className="space-y-5">
                  {enabledSiteQuestions.map((q) => renderSiteQuestionField(q))}
                </div>

                {/* CoolHire Surface Level Notice (initial state false, required) */}
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
                  <div className="flex items-center gap-2">
                    <Info className="w-4 h-4 text-amber-700 shrink-0" />
                    <span className="font-semibold">
                      Notice: We cannot guarantee level trailer if surface is
                      too uneven.
                    </span>
                  </div>
                  <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer shrink-0">
                    <input
                      id="uneven-surface-ack"
                      type="checkbox"
                      checked={unevenSurfaceAcknowledged}
                      onChange={(e) =>
                        setUnevenSurfaceAcknowledged(e.target.checked)
                      }
                    />
                    Acknowledged <span className="text-red-600">*</span>
                  </label>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    id="step1-continue-btn"
                    type="button"
                    onClick={handleStep1Continue}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#12458D] hover:bg-[#0e3670] text-white text-sm font-bold transition shadow-md"
                  >
                    Continue to Contact &amp; Delivery
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </section>
            </>
          )}

          {/* STEP 2: Contact & Delivery Details Gate (NO placeholders, NO PII pre-fill) */}
          {step === 2 && (
            <form onSubmit={handleUnlockQuote} className="space-y-6">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setSubmitError(null);
                    setStep(1);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#12458D] transition"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to Dates &amp; Trailers
                </button>
              </div>

              {/* Customer Contact & Invoice Details */}
              <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
                <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                  <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#12458D] flex items-center justify-center font-bold text-sm">
                    1
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Customer Contact &amp; Invoice Details
                    </h2>
                    <p className="text-xs text-slate-500">
                      Enter your details to unlock your instant itemized quote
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
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Invoice Street Address{" "}
                        <span className="text-red-600">*</span>
                      </label>
                      <input
                        id="invoice-street1"
                        type="text"
                        required
                        value={invoiceStreet1}
                        onChange={(e) => setInvoiceStreet1(e.target.value)}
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
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                      />
                    </div>
                  </div>
                </div>
              </section>

              {/* Delivery Address & On-Site Contact */}
              <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-sky-50 text-[#12458D] flex items-center justify-center font-bold text-sm">
                      2
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-slate-900">
                        Delivery Address &amp; On-Site Contact
                      </h2>
                      <p className="text-xs text-slate-500">
                        Exact location where the driver will deliver and
                        position the trailer
                      </p>
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#12458D] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sameDeliveryAsInvoice}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setSameDeliveryAsInvoice(checked);
                        if (checked) {
                          setDeliveryStreet1(invoiceStreet1);
                          setDeliveryStreet2(invoiceStreet2);
                          setDeliveryCity(invoiceCity);
                          setDeliveryCounty(invoiceCounty);
                          setDeliveryPostCode(invoicePostCode);
                        }
                      }}
                      className="rounded border-slate-300"
                    />
                    Same as Invoice Address
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Delivery Street Address{" "}
                      <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="delivery-street1"
                      type="text"
                      required
                      value={deliveryStreet1}
                      onChange={(e) => setDeliveryStreet1(e.target.value)}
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
                        Unlisted county — delivery coverage will be confirmed on
                        dispatch.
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
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      what3words Location{" "}
                      <span className="font-normal text-slate-400">
                        (optional — pinpoints exact drop-off spot)
                      </span>
                    </label>
                    <What3WordsPicker
                      value={deliveryWhat3Words}
                      onChange={setDeliveryWhat3Words}
                      id="delivery-w3w"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <User className="w-4 h-4 text-[#12458D]" />
                      On-Site Delivery Contact (Who will meet our driver &amp;
                      sign POD)
                    </h3>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#12458D] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sameContactAsCustomer}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setSameContactAsCustomer(checked);
                          if (checked) {
                            setDeliveryContactFirstName(customerFirstName);
                            setDeliveryContactLastName(customerLastName);
                            setDeliveryContactPhone(customerPhone);
                            setDeliveryContactEmail(customerEmail);
                          }
                        }}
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
                        onChange={(e) =>
                          setDeliveryContactFirstName(e.target.value)
                        }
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
                        onChange={(e) =>
                          setDeliveryContactLastName(e.target.value)
                        }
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
                        onChange={(e) =>
                          setDeliveryContactPhone(e.target.value)
                        }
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
                        onChange={(e) =>
                          setDeliveryContactEmail(e.target.value)
                        }
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitError(null);
                      setStep(1);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back
                  </button>
                  <button
                    id="unlock-instant-quote-btn"
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#12458D] hover:bg-[#0e3670] text-white text-sm font-bold transition shadow-md disabled:opacity-50"
                  >
                    <Lock className="w-4 h-4" />
                    {submitting ? "Generating Quote..." : "Unlock Instant Quote"}
                  </button>
                </div>
              </section>
            </form>
          )}

          {/* STEP 3: Quote Revealed & Confirm Booking */}
          {step === 3 && (
            <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <span className="text-[11px] uppercase tracking-wider font-bold text-[#12458D] bg-sky-50 px-2.5 py-1 rounded-full">
                    {activeQuoteEnquiry?.quoteReference || "Instant Quote"}
                  </span>
                  <h2 className="text-xl font-bold text-slate-900 mt-2">
                    Your Itemized Refrigerated Trailer Quote
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Review your breakdown below and confirm to reserve your
                    physical fleet unit(s).
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitError(null);
                      setStep(2);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Edit Contact &amp; Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitError(null);
                      setStep(1);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Edit Dates / Trailers
                  </button>
                </div>
              </div>

              {activeQuoteEnquiry?.status === "Converted" && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  This quote has already been converted to a booking request.
                </div>
              )}

              {adminDiscountAmount > 0 && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-start gap-2.5">
                  <Tag className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">
                      Special Discount Offer Applied (-£
                      {adminDiscountAmount.toFixed(2)})
                    </p>
                    {activeQuoteEnquiry?.discountOfferNote && (
                      <p className="text-emerald-800 mt-0.5">
                        {activeQuoteEnquiry.discountOfferNote}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Summary of Customer & Delivery */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50 rounded-xl p-4 border border-slate-200">
                <div>
                  <p className="font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1">
                    Customer
                  </p>
                  <p className="font-semibold text-slate-900">
                    {customerFirstName} {customerLastName}
                    {companyName ? ` (${companyName})` : ""}
                  </p>
                  <p className="text-slate-600">{customerEmail}</p>
                  <p className="text-slate-600">{customerPhone}</p>
                </div>
                <div>
                  <p className="font-bold text-slate-700 uppercase tracking-wider text-[10px] mb-1">
                    Delivery Location &amp; Dates
                  </p>
                  <p className="font-semibold text-slate-900">
                    {deliveryStreet1}, {deliveryCity}, {deliveryPostCode}
                  </p>
                  <p className="text-slate-600">
                    {dropOffDate} → {pickUpDate} ({pricing.hireDays}{" "}
                    {pricing.hireDays === 1 ? "night" : "nights"})
                  </p>
                  {deliveryWhat3Words && (
                    <p className="text-[#12458D] font-mono">
                      {deliveryWhat3Words}
                    </p>
                  )}
                </div>
              </div>

              {/* Itemized Trailer Lines */}
              <div className="space-y-2.5">
                <p className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">
                  Trailers &amp; Auto-Allocated Fleet Units
                </p>
                {allocationPreview.map((item, idx) => {
                  const cat = categories.find((c) => c.id === item.categoryId);
                  const line = pricing.lineBreakdown[idx];
                  return (
                    <div
                      key={item.key}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900 text-sm">
                          {cat?.name}
                        </p>
                        {line?.breakdownSummary && (
                          <p className="text-[11px] font-medium text-[#12458D]">
                            {line.breakdownSummary}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-600 flex items-center gap-1 mt-0.5">
                          <ThermometerSnowflake className="w-3 h-3 text-[#12458D]" />
                          {item.storageTemperature}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        {item.allocatedUnit ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                            Unit #{item.allocatedUnit.unitCode}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 font-bold">
                            Unavailable
                          </span>
                        )}
                        <span className="font-bold text-slate-900 text-sm">
                          £{line?.netLineTotal.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Level Notice reminder if needed */}
              {!unevenSurfaceAcknowledged && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
                  <div className="flex items-center gap-2">
                    <Info className="w-4 h-4 text-amber-700 shrink-0" />
                    <span className="font-semibold">
                      Notice: We cannot guarantee level trailer if surface is
                      too uneven.
                    </span>
                  </div>
                  <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={unevenSurfaceAcknowledged}
                      onChange={(e) =>
                        setUnevenSurfaceAcknowledged(e.target.checked)
                      }
                    />
                    Acknowledged <span className="text-red-600">*</span>
                  </label>
                </div>
              )}

              <button
                id="submit-booking-request-btn"
                type="button"
                onClick={handleConfirmBooking}
                disabled={
                  submitting ||
                  allocationPreview.some((a) => !a.allocatedUnit)
                }
                className="w-full py-3.5 px-5 rounded-xl bg-[#12458D] hover:bg-[#0e3670] text-white font-bold text-sm transition shadow-md disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4" />
                {submitting
                  ? "Reserving Unit & Submitting..."
                  : "Confirm & Submit Booking Request"}
              </button>

              <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                Confirming immediately reserves your allocated physical trailer
                unit(s) and places your booking in{" "}
                <strong>Pending Approval</strong> for Admin review.
              </p>
            </section>
          )}
        </div>

        {/* Right 4 Columns: Sticky Sidebar (NO PRICES in Step 1 or Step 2; FULL QUOTE in Step 3) */}
        <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-md overflow-hidden">
            <div className="bg-[#12458D] text-white p-5">
              <span className="text-[11px] uppercase tracking-wider text-sky-200 font-bold">
                {step === 3
                  ? "Itemized Hire Quote"
                  : "Your Trailer Selection"}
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
              {step < 3 ? (
                <>
                  {/* Step 1 & 2 Sidebar: NO PRICES */}
                  <div className="space-y-2">
                    <p className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">
                      Selected Trailers ({allocationPreview.length})
                    </p>
                    {allocationPreview.map((item) => {
                      const cat = categories.find(
                        (c) => c.id === item.categoryId
                      );
                      return (
                        <div
                          key={item.key}
                          className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-bold text-slate-900">
                              {cat?.name}
                            </span>
                            {item.allocatedUnit ? (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                                Available
                              </span>
                            ) : (
                              <span className="px-1.5 py-0.5 rounded bg-red-100 text-red-800 font-bold text-[10px]">
                                Unavailable
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 text-[11px] text-slate-600">
                            <ThermometerSnowflake className="w-3 h-3 text-[#12458D]" />
                            {item.storageTemperature}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {selectedAddonIds.length > 0 && (
                    <div className="space-y-1.5 border-t border-slate-100 pt-3">
                      <p className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">
                        Selected Add-Ons
                      </p>
                      {enabledAddons
                        .filter((a) => selectedAddonIds.includes(a.id))
                        .map((a) => (
                          <div
                            key={a.id}
                            className="text-slate-700 flex items-center gap-1.5"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#12458D] shrink-0" />
                            <span>{a.name}</span>
                          </div>
                        ))}
                    </div>
                  )}

                  <div className="rounded-xl bg-sky-50 border border-sky-200 p-3.5 text-slate-700 space-y-1.5">
                    <div className="flex items-center gap-1.5 font-bold text-[#12458D]">
                      <Lock className="w-3.5 h-3.5" />
                      Instant Quote Gated
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-600">
                      {step === 1
                        ? "Complete your site details and continue to Step 2 to unlock your instant itemized quote."
                        : "Enter your contact and delivery details and click 'Unlock Instant Quote' to view full pricing."}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  {/* Step 3 Sidebar: Full Itemized Quote */}
                  <div className="space-y-2">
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
                      <span>Delivery, Positioning &amp; Collection</span>
                      <span className="font-medium text-slate-900">
                        £{pricing.deliveryFeeTotal.toFixed(2)}
                      </span>
                    </div>

                    {pricing.depositTotal > 0 && (
                      <div className="flex justify-between text-slate-700">
                        <div>
                          <span className="font-medium block">
                            Non-Refundable Booking Deposit
                          </span>
                          <span className="text-[10px] text-slate-500">
                            Subject to 20% UK VAT
                          </span>
                        </div>
                        <span className="font-medium text-slate-900">
                          £{pricing.depositTotal.toFixed(2)}
                        </span>
                      </div>
                    )}

                    {adminDiscountAmount > 0 && (
                      <div className="flex justify-between text-emerald-700 font-semibold">
                        <span>Admin Discount Offer</span>
                        <span>-£{adminDiscountAmount.toFixed(2)}</span>
                      </div>
                    )}

                    <div className="flex justify-between text-slate-600 border-t border-slate-100 pt-2">
                      <span>UK VAT (20%)</span>
                      <span className="font-medium text-slate-900">
                        £{pricing.vatAmount.toFixed(2)}
                      </span>
                    </div>

                    <div className="flex justify-between items-baseline border-t-2 border-slate-200 pt-3">
                      <div>
                        <span className="text-sm font-bold text-slate-900 block">
                          Total Estimate
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Inc. 20% UK VAT &amp; Deposit
                        </span>
                      </div>
                      <span className="text-2xl font-extrabold text-[#12458D]">
                        £{pricing.totalPrice.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function BookingFormContent({ embed = false }: { embed?: boolean }) {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-12 text-center text-sm text-slate-500">
          Loading booking form...
        </div>
      }
    >
      <BookingFormInner embed={embed} />
    </Suspense>
  );
}

export default function BookingPage() {
  return <BookingFormContent embed={false} />;
}
