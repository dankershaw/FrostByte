"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  deleteDoc,
  writeBatch,
  getDocs,
  getDoc,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  User as FirebaseUser,
} from "firebase/auth";
import {
  auth,
  db,
  functions,
  googleProvider,
  isSuperAdminEmail,
} from "@/lib/firebase";
import {
  Booking,
  BookingAddon,
  BookingAuditEntry,
  CountyRule,
  EmailSettings,
  EmailTemplateKey,
  PremiumDate,
  PublicBookingSettings,
  QuoteEnquiry,
  SiteQuestion,
  TrailerBlockout,
  TrailerCategory,
  TrailerUnit,
  UserProfile,
  UserRole,
} from "@/types";
import {
  DEFAULT_TRAILER_CATEGORIES,
  DEFAULT_TRAILER_UNITS,
  DEFAULT_DRIVERS_AND_USERS,
  DEFAULT_PREMIUM_DATES,
  DEFAULT_COUNTIES,
  DEFAULT_BOOKING_ADDONS,
  DEFAULT_SITE_QUESTIONS,
  DEFAULT_PUBLIC_BOOKING_SETTINGS,
  getInitialDemoBookings,
  getInitialDemoBlockouts,
} from "@/lib/seedData";
import {
  DEFAULT_BOOKING_EMAIL_CONTROLS,
  DEFAULT_EMAIL_SETTINGS,
} from "@/lib/emailTemplates";

import { DEFAULT_VAT_RATE } from "@/lib/availability";

export interface FrostByteExportPayload {
  version: number;
  exportedAt: string;
  data: {
    categories: TrailerCategory[];
    units: TrailerUnit[];
    bookings: Booking[];
    blockouts: TrailerBlockout[];
    users: UserProfile[];
    premiumDates: PremiumDate[];
    counties: CountyRule[];
    addons?: BookingAddon[];
    siteQuestions?: SiteQuestion[];
    publicBookingSettings?: PublicBookingSettings;
    quoteEnquiries?: QuoteEnquiry[];
    emailSettings?: EmailSettings;
  };
}

interface FrostByteContextType {
  firebaseUser: FirebaseUser | null;
  currentUser: UserProfile | null;
  authLoading: boolean;
  firestoreConnected: boolean;
  firestoreError: string | null;

  // Data Collections
  categories: TrailerCategory[];
  units: TrailerUnit[];
  bookings: Booking[];
  blockouts: TrailerBlockout[];
  users: UserProfile[];
  premiumDates: PremiumDate[];
  counties: CountyRule[];
  addons: BookingAddon[];
  siteQuestions: SiteQuestion[];
  publicBookingSettings: PublicBookingSettings;
  quoteEnquiries: QuoteEnquiry[];
  vatRate: number;
  emailSettings: EmailSettings;

  // Auth & Quick Persona Switcher
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  registerCustomerWithEmail: (
    email: string,
    pass: string,
    profileData: Partial<UserProfile>
  ) => Promise<UserProfile>;
  loginWithGoogle: () => Promise<UserProfile>;
  logout: () => Promise<void>;
  switchPreviewUser: (user: UserProfile) => void;

  // CRUD Operations (Synced to Firestore + Local State)
  saveBooking: (booking: Booking, auditNote?: string) => Promise<void>;
  deleteBooking: (bookingId: string) => Promise<void>;
  saveCategory: (category: TrailerCategory) => Promise<void>;
  deleteCategory: (categoryId: string) => Promise<void>;
  saveUnit: (unit: TrailerUnit) => Promise<void>;
  deleteUnit: (unitId: string) => Promise<void>;
  saveBlockout: (blockout: TrailerBlockout) => Promise<void>;
  deleteBlockout: (blockoutId: string) => Promise<void>;
  saveUserProfile: (profile: UserProfile) => Promise<void>;
  deleteUserProfile: (uid: string) => Promise<void>;
  savePremiumDate: (pd: PremiumDate) => Promise<void>;
  deletePremiumDate: (id: string) => Promise<void>;
  saveCounty: (county: CountyRule) => Promise<void>;
  deleteCounty: (id: string) => Promise<void>;
  saveAddon: (addon: BookingAddon) => Promise<void>;
  deleteAddon: (id: string) => Promise<void>;
  saveSiteQuestion: (q: SiteQuestion) => Promise<void>;
  deleteSiteQuestion: (id: string) => Promise<void>;
  savePublicBookingSettings: (s: PublicBookingSettings) => Promise<void>;
  saveQuoteEnquiry: (q: QuoteEnquiry) => Promise<void>;
  deleteQuoteEnquiry: (id: string) => Promise<void>;
  exportAllData: () => FrostByteExportPayload;
  importAllData: (payload: FrostByteExportPayload) => Promise<void>;
  saveVatRate: (vatRate: number) => Promise<void>;
  saveEmailSettings: (settings: EmailSettings) => Promise<void>;
  resetEmailSettings: () => Promise<void>;
  resendBookingEmail: (
    bookingId: string,
    templateKey: EmailTemplateKey
  ) => Promise<unknown>;
  reseedDefaultData: () => Promise<void>;
}

const FrostByteContext = createContext<FrostByteContextType | undefined>(
  undefined
);

const LS_KEYS = {
  CATEGORIES: "fb_categories_v1",
  UNITS: "fb_units_v1",
  BOOKINGS: "fb_bookings_v1",
  BLOCKOUTS: "fb_blockouts_v1",
  USERS: "fb_users_v1",
  PREMIUM_DATES: "fb_premium_dates_v1",
  COUNTIES: "fb_counties_v1",
  ADDONS: "fb_addons_v1",
  SITE_QUESTIONS: "fb_site_questions_v1",
  PUBLIC_BOOKING_SETTINGS: "fb_public_booking_settings_v1",
  QUOTE_ENQUIRIES: "fb_quote_enquiries_v1",
  SYSTEM_SETTINGS: "fb_system_settings_v1",
  EMAIL_SETTINGS: "fb_email_settings_v1",
  PREVIEW_UID: "fb_preview_uid_v1",
};

const mergeWithDefaultCounties = (existing: CountyRule[]): { merged: CountyRule[]; missing: CountyRule[] } => {
  const existingIds = new Set(existing.map((c) => c.id));
  const existingNames = new Set(existing.map((c) => c.county.trim().toLowerCase()));
  const missing = DEFAULT_COUNTIES.filter(
    (def) => !existingIds.has(def.id) && !existingNames.has(def.county.trim().toLowerCase())
  );
  const merged = [...existing, ...missing].sort((a, b) =>
    a.county.localeCompare(b.county)
  );
  return { merged, missing };
};

const normalizeEmailSettings = (
  raw?: Partial<EmailSettings> | null
): EmailSettings => {
  const templates = { ...DEFAULT_EMAIL_SETTINGS.templates };
  if (raw?.templates) {
    (Object.keys(DEFAULT_EMAIL_SETTINGS.templates) as EmailTemplateKey[]).forEach(
      (key) => {
        if (raw.templates?.[key]) {
          templates[key] = {
            ...DEFAULT_EMAIL_SETTINGS.templates[key],
            ...raw.templates[key],
            key,
          };
        }
      }
    );
  }
  return {
    ...DEFAULT_EMAIL_SETTINGS,
    ...raw,
    id: raw?.id || "default",
    templates,
  };
};

const normalizeCategory = (cat: Partial<TrailerCategory> & { id: string }): TrailerCategory => {
  const fallback =
    DEFAULT_TRAILER_CATEGORIES.find((d) => d.id === cat.id) ||
    DEFAULT_TRAILER_CATEGORIES[0];
  const dailyRate = cat.dailyRate ?? fallback.dailyRate;
  return {
    ...fallback,
    ...cat,
    dailyRate,
    weekdayRate: cat.weekdayRate ?? fallback.weekdayRate ?? dailyRate * 2,
    weekendRate: cat.weekendRate ?? fallback.weekendRate ?? dailyRate * 3,
    weeklyRate: cat.weeklyRate ?? fallback.weeklyRate ?? dailyRate * 7,
    depositAmount: cat.depositAmount ?? fallback.depositAmount ?? 250,
  };
};

export function FrostByteProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [firestoreConnected, setFirestoreConnected] = useState(false);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);

  const [categories, setCategories] = useState<TrailerCategory[]>(
    DEFAULT_TRAILER_CATEGORIES
  );
  const [units, setUnits] = useState<TrailerUnit[]>(DEFAULT_TRAILER_UNITS);
  const [bookings, setBookings] = useState<Booking[]>(() =>
    getInitialDemoBookings()
  );
  const [blockouts, setBlockouts] = useState<TrailerBlockout[]>(() =>
    getInitialDemoBlockouts()
  );
  const [users, setUsers] = useState<UserProfile[]>(DEFAULT_DRIVERS_AND_USERS);
  const [premiumDates, setPremiumDates] = useState<PremiumDate[]>(
    DEFAULT_PREMIUM_DATES
  );
  const [counties, setCounties] = useState<CountyRule[]>(DEFAULT_COUNTIES);
  const [addons, setAddons] = useState<BookingAddon[]>(DEFAULT_BOOKING_ADDONS);
  const [siteQuestions, setSiteQuestions] = useState<SiteQuestion[]>(
    DEFAULT_SITE_QUESTIONS
  );
  const [publicBookingSettings, setPublicBookingSettings] =
    useState<PublicBookingSettings>(DEFAULT_PUBLIC_BOOKING_SETTINGS);
  const [quoteEnquiries, setQuoteEnquiries] = useState<QuoteEnquiry[]>([]);
  const [vatRate, setVatRate] = useState<number>(DEFAULT_VAT_RATE);
  const [emailSettings, setEmailSettings] = useState<EmailSettings>(
    DEFAULT_EMAIL_SETTINGS
  );

  // Load local storage cache first for instant zero-latency UI, or refresh demo dates to client Date.now()
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const now = Date.now();
        const c = localStorage.getItem(LS_KEYS.CATEGORIES);
        if (c) {
          const parsed = JSON.parse(c) as (Partial<TrailerCategory> & { id: string })[];
          setCategories(parsed.map(normalizeCategory));
        }
        const u = localStorage.getItem(LS_KEYS.UNITS);
        if (u) setUnits(JSON.parse(u));
        const b = localStorage.getItem(LS_KEYS.BOOKINGS);
        if (b) {
          setBookings(JSON.parse(b));
        } else {
          setBookings(getInitialDemoBookings(now));
        }
        const bl = localStorage.getItem(LS_KEYS.BLOCKOUTS);
        if (bl) {
          setBlockouts(JSON.parse(bl));
        } else {
          setBlockouts(getInitialDemoBlockouts(now));
        }
        const us = localStorage.getItem(LS_KEYS.USERS);
        if (us) setUsers(JSON.parse(us));
        const pd = localStorage.getItem(LS_KEYS.PREMIUM_DATES);
        if (pd) setPremiumDates(JSON.parse(pd));
        const ct = localStorage.getItem(LS_KEYS.COUNTIES);
        if (ct) {
          const { merged } = mergeWithDefaultCounties(JSON.parse(ct));
          setCounties(merged);
        }
        const ad = localStorage.getItem(LS_KEYS.ADDONS);
        if (ad) setAddons(JSON.parse(ad));
        const sq = localStorage.getItem(LS_KEYS.SITE_QUESTIONS);
        if (sq) setSiteQuestions(JSON.parse(sq));
        const pbs = localStorage.getItem(LS_KEYS.PUBLIC_BOOKING_SETTINGS);
        if (pbs) setPublicBookingSettings(JSON.parse(pbs));
        const qe = localStorage.getItem(LS_KEYS.QUOTE_ENQUIRIES);
        if (qe) setQuoteEnquiries(JSON.parse(qe));
        const sys = localStorage.getItem(LS_KEYS.SYSTEM_SETTINGS);
        if (sys) {
          const parsedSys = JSON.parse(sys) as { vatRate?: number };
          if (typeof parsedSys.vatRate === "number" && Number.isFinite(parsedSys.vatRate)) {
            setVatRate(parsedSys.vatRate);
          }
        }
        const es = localStorage.getItem(LS_KEYS.EMAIL_SETTINGS);
        if (es) {
          setEmailSettings(normalizeEmailSettings(JSON.parse(es) as Partial<EmailSettings>));
        }
      } catch {
        // ignore local storage parse issue
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Seed Firestore automatically if empty
  const seedFirestoreIfNeeded = async () => {
    try {
      const catSnap = await getDocs(collection(db, "trailerCategories"));
      if (catSnap.empty) {
        const batch = writeBatch(db);
        DEFAULT_TRAILER_CATEGORIES.forEach((cat) => {
          batch.set(doc(db, "trailerCategories", cat.id), cat);
        });
        DEFAULT_TRAILER_UNITS.forEach((unit) => {
          batch.set(doc(db, "trailerUnits", unit.id), unit);
        });
        DEFAULT_DRIVERS_AND_USERS.forEach((usr) => {
          batch.set(doc(db, "users", usr.uid), usr);
        });
        getInitialDemoBookings().forEach((bk) => {
          batch.set(doc(db, "bookings", bk.id), bk);
        });
        getInitialDemoBlockouts().forEach((blk) => {
          batch.set(doc(db, "blockouts", blk.id), blk);
        });
        DEFAULT_PREMIUM_DATES.forEach((pd) => {
          batch.set(doc(db, "premiumDates", pd.id), pd);
        });
        DEFAULT_COUNTIES.forEach((ct) => {
          batch.set(doc(db, "counties", ct.id), ct);
        });
        DEFAULT_BOOKING_ADDONS.forEach((ad) => {
          batch.set(doc(db, "bookingAddons", ad.id), ad);
        });
        DEFAULT_SITE_QUESTIONS.forEach((sq) => {
          batch.set(doc(db, "siteQuestions", sq.id), sq);
        });
        batch.set(
          doc(db, "appSettings", "publicBooking"),
          DEFAULT_PUBLIC_BOOKING_SETTINGS
        );
        batch.set(doc(db, "emailSettings", "default"), DEFAULT_EMAIL_SETTINGS);
        await batch.commit();
      } else {
        // Ensure newer collections/docs are seeded even on existing databases
        const [addonsSnap, sqSnap, pbsSnap] = await Promise.all([
          getDocs(collection(db, "bookingAddons")),
          getDocs(collection(db, "siteQuestions")),
          getDoc(doc(db, "appSettings", "publicBooking")),
        ]);
        if (addonsSnap.empty || sqSnap.empty || !pbsSnap.exists()) {
          const batch = writeBatch(db);
          if (addonsSnap.empty) {
            DEFAULT_BOOKING_ADDONS.forEach((ad) => {
              batch.set(doc(db, "bookingAddons", ad.id), ad);
            });
          }
          if (sqSnap.empty) {
            DEFAULT_SITE_QUESTIONS.forEach((sq) => {
              batch.set(doc(db, "siteQuestions", sq.id), sq);
            });
          }
          if (!pbsSnap.exists()) {
            batch.set(
              doc(db, "appSettings", "publicBooking"),
              DEFAULT_PUBLIC_BOOKING_SETTINGS
            );
          }
          await batch.commit();
        }
      }
      setFirestoreConnected(true);
      setFirestoreError(null);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Firestore connection warning";
      setFirestoreConnected(false);
      setFirestoreError(msg);
    }
  };

  // Real-time Firestore Subscriptions & Live Connection Monitoring
  useEffect(() => {
    void Promise.resolve().then(() => seedFirestoreIfNeeded());

    const handleSnapshotConnected = (fromCache?: boolean) => {
      if (!fromCache) {
        setFirestoreConnected(true);
        setFirestoreError(null);
      }
    };

    const handleSnapshotError = (err: Error) => {
      setFirestoreConnected(false);
      setFirestoreError(err.message);
    };

    const checkFirestoreConnection = async () => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setFirestoreConnected(false);
        setFirestoreError("Browser is offline");
        return;
      }
      try {
        await getDocs(collection(db, "trailerCategories"));
        setFirestoreConnected(true);
        setFirestoreError(null);
      } catch (err: unknown) {
        setFirestoreConnected(false);
        setFirestoreError(
          err instanceof Error ? err.message : "Firestore connection unavailable"
        );
      }
    };

    const handleOnline = () => {
      void checkFirestoreConnection();
    };
    const handleOffline = () => {
      setFirestoreConnected(false);
      setFirestoreError("Browser is offline");
    };
    const handleFocus = () => {
      void checkFirestoreConnection();
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setFirestoreConnected(false);
      setFirestoreError("Browser is offline");
    }

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("focus", handleFocus);
    const intervalId = window.setInterval(() => {
      void checkFirestoreConnection();
    }, 30000);

    const unsubCats = onSnapshot(
      collection(db, "trailerCategories"),
      (snap) => {
        handleSnapshotConnected(snap.metadata?.fromCache);
        if (!snap.empty) {
          const list = snap.docs.map((d) =>
            normalizeCategory(d.data() as Partial<TrailerCategory> & { id: string })
          );
          setCategories(list);
          localStorage.setItem(LS_KEYS.CATEGORIES, JSON.stringify(list));
        }
      },
      handleSnapshotError
    );

    const unsubUnits = onSnapshot(
      collection(db, "trailerUnits"),
      (snap) => {
        handleSnapshotConnected(snap.metadata?.fromCache);
        if (!snap.empty) {
          const list = snap.docs
            .map((d) => d.data() as TrailerUnit)
            .sort((a, b) => a.unitCode.localeCompare(b.unitCode));
          setUnits(list);
          localStorage.setItem(LS_KEYS.UNITS, JSON.stringify(list));
        }
      },
      handleSnapshotError
    );

    const unsubBookings = onSnapshot(
      collection(db, "bookings"),
      (snap) => {
        handleSnapshotConnected(snap.metadata?.fromCache);
        if (!snap.empty) {
          const list = snap.docs
            .map((d) => d.data() as Booking)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          setBookings(list);
          localStorage.setItem(LS_KEYS.BOOKINGS, JSON.stringify(list));
        }
      },
      handleSnapshotError
    );

    const unsubBlockouts = onSnapshot(
      collection(db, "blockouts"),
      (snap) => {
        handleSnapshotConnected(snap.metadata?.fromCache);
        if (!snap.empty) {
          const list = snap.docs.map((d) => d.data() as TrailerBlockout);
          setBlockouts(list);
          localStorage.setItem(LS_KEYS.BLOCKOUTS, JSON.stringify(list));
        }
      },
      handleSnapshotError
    );

    const unsubUsers = onSnapshot(
      collection(db, "users"),
      (snap) => {
        handleSnapshotConnected(snap.metadata?.fromCache);
        if (!snap.empty) {
          const list = snap.docs.map((d) => d.data() as UserProfile);
          setUsers(list);
          localStorage.setItem(LS_KEYS.USERS, JSON.stringify(list));
        }
      },
      handleSnapshotError
    );

    const unsubPremiumDates = onSnapshot(
      collection(db, "premiumDates"),
      (snap) => {
        handleSnapshotConnected(snap.metadata?.fromCache);
        if (!snap.empty) {
          const list = snap.docs
            .map((d) => d.data() as PremiumDate)
            .sort((a, b) => a.startDate.localeCompare(b.startDate));
          setPremiumDates(list);
          localStorage.setItem(LS_KEYS.PREMIUM_DATES, JSON.stringify(list));
        }
      },
      handleSnapshotError
    );

    const unsubCounties = onSnapshot(
      collection(db, "counties"),
      (snap) => {
        handleSnapshotConnected(snap.metadata?.fromCache);
        if (!snap.empty) {
          const existing = snap.docs.map((d) => d.data() as CountyRule);
          const { merged, missing } = mergeWithDefaultCounties(existing);
          setCounties(merged);
          localStorage.setItem(LS_KEYS.COUNTIES, JSON.stringify(merged));
          if (missing.length > 0) {
            const batch = writeBatch(db);
            missing.forEach((ct) => {
              batch.set(doc(db, "counties", ct.id), stripUndefined(ct));
            });
            batch.commit().catch(() => {});
          }
        }
      },
      () => {}
    );

    const unsubAddons = onSnapshot(
      collection(db, "bookingAddons"),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs
            .map((d) => d.data() as BookingAddon)
            .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
          setAddons(list);
          localStorage.setItem(LS_KEYS.ADDONS, JSON.stringify(list));
        }
      },
      () => {}
    );

    const unsubSiteQuestions = onSnapshot(
      collection(db, "siteQuestions"),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs
            .map((d) => d.data() as SiteQuestion)
            .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
          setSiteQuestions(list);
          localStorage.setItem(LS_KEYS.SITE_QUESTIONS, JSON.stringify(list));
        }
      },
      () => {}
    );

    const unsubPublicBookingSettings = onSnapshot(
      doc(db, "appSettings", "publicBooking"),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as PublicBookingSettings;
          setPublicBookingSettings(data);
          localStorage.setItem(
            LS_KEYS.PUBLIC_BOOKING_SETTINGS,
            JSON.stringify(data)
          );
        }
      },
      () => {}
    );

    const unsubQuoteEnquiries = onSnapshot(
      collection(db, "quoteEnquiries"),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as QuoteEnquiry)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setQuoteEnquiries(list);
        localStorage.setItem(LS_KEYS.QUOTE_ENQUIRIES, JSON.stringify(list));
      },
      () => {}
    );

    const unsubSettings = onSnapshot(
      doc(db, "settings", "global"),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { vatRate?: number };
          if (typeof data.vatRate === "number" && Number.isFinite(data.vatRate)) {
            setVatRate(data.vatRate);
            localStorage.setItem(
              LS_KEYS.SYSTEM_SETTINGS,
              JSON.stringify({ vatRate: data.vatRate })
            );
          }
        }
      },
      handleSnapshotError
    );

    const unsubEmailSettings = onSnapshot(
      doc(db, "emailSettings", "default"),
      (snap) => {
        if (snap.exists()) {
          const normalized = normalizeEmailSettings(
            snap.data() as Partial<EmailSettings>
          );
          setEmailSettings(normalized);
          localStorage.setItem(
            LS_KEYS.EMAIL_SETTINGS,
            JSON.stringify(normalized)
          );
        }
      },
      () => {}
    );

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("focus", handleFocus);
      window.clearInterval(intervalId);
      unsubCats();
      unsubUnits();
      unsubBookings();
      unsubBlockouts();
      unsubUsers();
      unsubPremiumDates();
      unsubCounties();
      unsubAddons();
      unsubSiteQuestions();
      unsubPublicBookingSettings();
      unsubQuoteEnquiries();
      unsubSettings();
      unsubEmailSettings();
    };
  }, []);

  // Sync Firebase Auth state with UserProfile
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        const email = fbUser.email || "";
        const existing = users.find(
          (u) =>
            u.uid === fbUser.uid ||
            u.email.toLowerCase() === email.toLowerCase()
        );
        const role: UserRole = isSuperAdminEmail(email)
          ? "admin"
          : existing?.role || "customer";
        const isAdmin = isSuperAdminEmail(email)
          ? true
          : existing?.isAdmin ?? role === "admin";
        const isDriver = existing?.isDriver ?? role === "driver";

        const displayParts = (fbUser.displayName || "").split(" ");
        const photoURL = fbUser.photoURL || existing?.photoURL;
        const resolvedProfile: UserProfile = existing
          ? {
              ...existing,
              uid: fbUser.uid,
              role,
              isAdmin,
              isDriver,
              ...(photoURL ? { photoURL } : {}),
            }
          : {
              uid: fbUser.uid,
              email,
              firstName: displayParts[0] || email.split("@")[0] || "Customer",
              lastName: displayParts.slice(1).join(" ") || "",
              phone: fbUser.phoneNumber || "",
              role,
              isAdmin,
              isDriver,
              ...(photoURL ? { photoURL } : {}),
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };

        setCurrentUser(resolvedProfile);
        try {
          await setDoc(
            doc(db, "users", resolvedProfile.uid),
            stripUndefined(resolvedProfile),
            { merge: true }
          );
        } catch {
          // ignore if offline
        }
      } else {
        // Check if a preview user was selected
        const savedPreviewUid = localStorage.getItem(LS_KEYS.PREVIEW_UID);
        if (savedPreviewUid) {
          const found = users.find((u) => u.uid === savedPreviewUid);
          if (found) setCurrentUser(found);
        }
      }
      setAuthLoading(false);
    });

    return () => unsubAuth();
  }, [users]);

  // Helper to remove undefined keys before sending to Firestore
  function stripUndefined<T>(obj: T): T {
    return JSON.parse(JSON.stringify(obj));
  }

  const saveBooking = async (booking: Booking, auditNote?: string) => {
    const existing = bookings.find((b) => b.id === booking.id);
    const nowIso = new Date().toISOString();
    const actor = currentUser?.email || booking.customerEmail || "system";
    const newEntries: BookingAuditEntry[] = [];

    if (!existing) {
      newEntries.push({
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: nowIso,
        actor,
        action: `Booking created (${booking.status})`,
        note: auditNote,
      });
    } else {
      if (existing.status !== booking.status) {
        newEntries.push({
          id: `audit-${Date.now()}-st-${Math.random().toString(36).slice(2, 5)}`,
          timestamp: nowIso,
          actor,
          action: `Status changed: "${existing.status}" → "${booking.status}"`,
          note: auditNote,
        });
      }
      if ((existing.paymentStatus || "unpaid") !== (booking.paymentStatus || "unpaid")) {
        newEntries.push({
          id: `audit-${Date.now()}-pay-${Math.random().toString(36).slice(2, 5)}`,
          timestamp: nowIso,
          actor,
          action: `Payment status changed: "${existing.paymentStatus || "unpaid"}" → "${booking.paymentStatus || "unpaid"}"`,
          note: auditNote,
        });
      }
      const prevAlloc = existing.trailers.map((t) => t.allocatedUnitCode || "unassigned").join(",");
      const nextAlloc = booking.trailers.map((t) => t.allocatedUnitCode || "unassigned").join(",");
      if (prevAlloc !== nextAlloc) {
        newEntries.push({
          id: `audit-${Date.now()}-alloc-${Math.random().toString(36).slice(2, 5)}`,
          timestamp: nowIso,
          actor,
          action: `Unit allocation updated (${prevAlloc} → ${nextAlloc})`,
          note: auditNote,
        });
      }
      if (newEntries.length === 0 && auditNote) {
        newEntries.push({
          id: `audit-${Date.now()}-note-${Math.random().toString(36).slice(2, 5)}`,
          timestamp: nowIso,
          actor,
          action: auditNote,
        });
      }
    }

    const mergedAuditLogs = [
      ...(booking.auditLogs || existing?.auditLogs || []),
      ...newEntries,
    ];

    const resolvedEmailControls =
      booking.emailControls ??
      (!existing ? { ...DEFAULT_BOOKING_EMAIL_CONTROLS } : existing.emailControls);

    const clean = stripUndefined({
      ...booking,
      emailControls: resolvedEmailControls,
      auditLogs: mergedAuditLogs,
      updatedAt: nowIso,
    });
    setBookings((prev) => {
      const idx = prev.findIndex((b) => b.id === clean.id);
      const next =
        idx >= 0
          ? prev.map((b) => (b.id === clean.id ? clean : b))
          : [clean, ...prev];
      localStorage.setItem(LS_KEYS.BOOKINGS, JSON.stringify(next));
      return next;
    });
    try {
      await setDoc(doc(db, "bookings", clean.id), clean);
    } catch (err: unknown) {
      console.warn("Firestore saveBooking fallback to local state:", err);
    }
  };

  const deleteBooking = async (bookingId: string) => {
    setBookings((prev) => {
      const next = prev.filter((b) => b.id !== bookingId);
      localStorage.setItem(LS_KEYS.BOOKINGS, JSON.stringify(next));
      return next;
    });
    try {
      await deleteDoc(doc(db, "bookings", bookingId));
    } catch (err) {
      console.warn("Firestore deleteBooking fallback:", err);
    }
  };

  const saveCategory = async (category: TrailerCategory) => {
    const clean = stripUndefined(category);
    setCategories((prev) => {
      const idx = prev.findIndex((c) => c.id === clean.id);
      const next =
        idx >= 0
          ? prev.map((c) => (c.id === clean.id ? clean : c))
          : [...prev, clean];
      localStorage.setItem(LS_KEYS.CATEGORIES, JSON.stringify(next));
      return next;
    });
    try {
      await setDoc(doc(db, "trailerCategories", clean.id), clean);
    } catch (err) {
      console.warn("Firestore saveCategory fallback:", err);
    }
  };

  const deleteCategory = async (categoryId: string) => {
    setCategories((prev) => {
      const next = prev.filter((c) => c.id !== categoryId);
      localStorage.setItem(LS_KEYS.CATEGORIES, JSON.stringify(next));
      return next;
    });
    try {
      await deleteDoc(doc(db, "trailerCategories", categoryId));
    } catch (err) {
      console.warn("Firestore deleteCategory fallback:", err);
    }
  };

  const saveUnit = async (unit: TrailerUnit) => {
    const clean = stripUndefined(unit);
    setUnits((prev) => {
      const idx = prev.findIndex((u) => u.id === clean.id);
      const next =
        idx >= 0
          ? prev.map((u) => (u.id === clean.id ? clean : u))
          : [...prev, clean];
      localStorage.setItem(LS_KEYS.UNITS, JSON.stringify(next));
      return next;
    });
    try {
      await setDoc(doc(db, "trailerUnits", clean.id), clean);
    } catch (err) {
      console.warn("Firestore saveUnit fallback:", err);
    }
  };

  const deleteUnit = async (unitId: string) => {
    setUnits((prev) => {
      const next = prev.filter((u) => u.id !== unitId);
      localStorage.setItem(LS_KEYS.UNITS, JSON.stringify(next));
      return next;
    });
    try {
      await deleteDoc(doc(db, "trailerUnits", unitId));
    } catch (err) {
      console.warn("Firestore deleteUnit fallback:", err);
    }
  };

  const saveBlockout = async (blockout: TrailerBlockout) => {
    const clean = stripUndefined(blockout);
    setBlockouts((prev) => {
      const idx = prev.findIndex((b) => b.id === clean.id);
      const next =
        idx >= 0
          ? prev.map((b) => (b.id === clean.id ? clean : b))
          : [...prev, clean];
      localStorage.setItem(LS_KEYS.BLOCKOUTS, JSON.stringify(next));
      return next;
    });
    try {
      await setDoc(doc(db, "blockouts", clean.id), clean);
    } catch (err) {
      console.warn("Firestore saveBlockout fallback:", err);
    }
  };

  const deleteBlockout = async (blockoutId: string) => {
    setBlockouts((prev) => {
      const next = prev.filter((b) => b.id !== blockoutId);
      localStorage.setItem(LS_KEYS.BLOCKOUTS, JSON.stringify(next));
      return next;
    });
    try {
      await deleteDoc(doc(db, "blockouts", blockoutId));
    } catch (err) {
      console.warn("Firestore deleteBlockout fallback:", err);
    }
  };

  const saveUserProfile = async (profile: UserProfile) => {
    const isSuper = isSuperAdminEmail(profile.email);
    const isAdmin = isSuper ? true : Boolean(profile.isAdmin ?? profile.role === "admin");
    const isDriver = Boolean(profile.isDriver ?? profile.role === "driver");
    const role: UserRole = isSuper
      ? "admin"
      : isAdmin
      ? "admin"
      : isDriver
      ? "driver"
      : "customer";
    const clean = stripUndefined({
      ...profile,
      role,
      isAdmin,
      isDriver,
      updatedAt: new Date().toISOString(),
    });
    setUsers((prev) => {
      const idx = prev.findIndex(
        (u) =>
          u.uid === clean.uid ||
          u.email.toLowerCase() === clean.email.toLowerCase()
      );
      const next =
        idx >= 0
          ? prev.map((u, i) => (i === idx ? clean : u))
          : [...prev, clean];
      localStorage.setItem(LS_KEYS.USERS, JSON.stringify(next));
      return next;
    });
    if (currentUser && currentUser.uid === clean.uid) {
      setCurrentUser(clean);
    }
    try {
      await setDoc(doc(db, "users", clean.uid), clean, { merge: true });
    } catch (err) {
      console.warn("Firestore saveUserProfile fallback:", err);
    }
  };

  const deleteUserProfile = async (uid: string) => {
    setUsers((prev) => {
      const next = prev.filter((u) => u.uid !== uid);
      localStorage.setItem(LS_KEYS.USERS, JSON.stringify(next));
      return next;
    });
    try {
      await deleteDoc(doc(db, "users", uid));
    } catch (err) {
      console.warn("Firestore deleteUserProfile fallback:", err);
    }
  };

  const loginWithEmail = async (email: string, pass: string) => {
    const cred = await signInWithEmailAndPassword(auth, email, pass);
    const matched = users.find(
      (u) =>
        u.uid === cred.user.uid ||
        u.email.toLowerCase() === email.trim().toLowerCase()
    );
    const role: UserRole = isSuperAdminEmail(email)
      ? "admin"
      : matched?.role || "customer";
    if (matched) {
      const updated = {
        ...matched,
        uid: cred.user.uid,
        role,
        isAdmin: isSuperAdminEmail(email)
          ? true
          : matched.isAdmin ?? role === "admin",
        isDriver: matched.isDriver ?? role === "driver",
      };
      setCurrentUser(updated);
      await saveUserProfile(updated);
    }
  };

  const registerCustomerWithEmail = async (
    email: string,
    pass: string,
    profileData: Partial<UserProfile>
  ): Promise<UserProfile> => {
    const cred = await createUserWithEmailAndPassword(auth, email, pass);
    const role: UserRole = isSuperAdminEmail(email)
      ? "admin"
      : profileData.role || "customer";
    const existingByEmail = users.find(
      (u) => u.email.toLowerCase() === email.trim().toLowerCase()
    );
    const newProfile: UserProfile = {
      ...existingByEmail,
      uid: cred.user.uid,
      email: email.trim(),
      firstName:
        profileData.firstName || existingByEmail?.firstName || "Customer",
      lastName: profileData.lastName || existingByEmail?.lastName || "",
      phone: profileData.phone || existingByEmail?.phone || "",
      companyName: profileData.companyName || existingByEmail?.companyName,
      invoiceAddress:
        profileData.invoiceAddress || existingByEmail?.invoiceAddress,
      role,
      isAdmin: isSuperAdminEmail(email) ? true : role === "admin",
      isDriver: role === "driver",
      createdAt: existingByEmail?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await saveUserProfile(newProfile);
    setCurrentUser(newProfile);
    return newProfile;
  };

  const loginWithGoogle = async (): Promise<UserProfile> => {
    const cred = await signInWithPopup(auth, googleProvider);
    const email = cred.user.email || "";
    const existing = users.find(
      (u) =>
        u.uid === cred.user.uid ||
        u.email.toLowerCase() === email.toLowerCase()
    );
    const role: UserRole = isSuperAdminEmail(email)
      ? "admin"
      : existing?.role || "customer";
    const parts = (cred.user.displayName || "").split(" ");
    const photoURL = cred.user.photoURL || existing?.photoURL;
    const profile: UserProfile = {
      ...existing,
      uid: cred.user.uid,
      email,
      firstName: existing?.firstName || parts[0] || "User",
      lastName: existing?.lastName || parts.slice(1).join(" ") || "",
      phone: existing?.phone || cred.user.phoneNumber || "",
      role,
      isAdmin: isSuperAdminEmail(email)
        ? true
        : existing?.isAdmin ?? role === "admin",
      isDriver: existing?.isDriver ?? role === "driver",
      ...(photoURL ? { photoURL } : {}),
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await saveUserProfile(profile);
    setCurrentUser(profile);
    return profile;
  };

  const logout = async () => {
    localStorage.removeItem(LS_KEYS.PREVIEW_UID);
    setCurrentUser(null);
    try {
      await firebaseSignOut(auth);
    } catch {
      // ignore
    }
  };

  const switchPreviewUser = (user: UserProfile) => {
    localStorage.setItem(LS_KEYS.PREVIEW_UID, user.uid);
    setCurrentUser(user);
  };

  const savePremiumDate = async (pd: PremiumDate) => {
    const clean = stripUndefined(pd);
    setPremiumDates((prev) => {
      const idx = prev.findIndex((p) => p.id === clean.id);
      const next = (
        idx >= 0
          ? prev.map((p) => (p.id === clean.id ? clean : p))
          : [...prev, clean]
      ).sort((a, b) => a.startDate.localeCompare(b.startDate));
      localStorage.setItem(LS_KEYS.PREMIUM_DATES, JSON.stringify(next));
      return next;
    });
    try {
      await setDoc(doc(db, "premiumDates", clean.id), clean);
    } catch (err) {
      console.warn("Firestore savePremiumDate fallback:", err);
    }
  };

  const deletePremiumDate = async (id: string) => {
    setPremiumDates((prev) => {
      const next = prev.filter((p) => p.id !== id);
      localStorage.setItem(LS_KEYS.PREMIUM_DATES, JSON.stringify(next));
      return next;
    });
    try {
      await deleteDoc(doc(db, "premiumDates", id));
    } catch (err) {
      console.warn("Firestore deletePremiumDate fallback:", err);
    }
  };

  const saveCounty = async (county: CountyRule) => {
    const clean = stripUndefined(county);
    setCounties((prev) => {
      const idx = prev.findIndex((c) => c.id === clean.id);
      const next = (
        idx >= 0
          ? prev.map((c) => (c.id === clean.id ? clean : c))
          : [...prev, clean]
      ).sort((a, b) => a.county.localeCompare(b.county));
      localStorage.setItem(LS_KEYS.COUNTIES, JSON.stringify(next));
      return next;
    });
    try {
      await setDoc(doc(db, "counties", clean.id), clean);
    } catch (err) {
      console.warn("Firestore saveCounty fallback:", err);
    }
  };

  const deleteCounty = async (id: string) => {
    setCounties((prev) => {
      const next = prev.filter((c) => c.id !== id);
      localStorage.setItem(LS_KEYS.COUNTIES, JSON.stringify(next));
      return next;
    });
    try {
      await deleteDoc(doc(db, "counties", id));
    } catch (err) {
      console.warn("Firestore deleteCounty fallback:", err);
    }
  };

  const saveAddon = async (addon: BookingAddon) => {
    const clean = stripUndefined(addon);
    setAddons((prev) => {
      const idx = prev.findIndex((a) => a.id === clean.id);
      const next = (
        idx >= 0
          ? prev.map((a) => (a.id === clean.id ? clean : a))
          : [...prev, clean]
      ).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      localStorage.setItem(LS_KEYS.ADDONS, JSON.stringify(next));
      return next;
    });
    try {
      await setDoc(doc(db, "bookingAddons", clean.id), clean);
    } catch (err) {
      console.warn("Firestore saveAddon fallback:", err);
    }
  };

  const deleteAddon = async (id: string) => {
    setAddons((prev) => {
      const next = prev.filter((a) => a.id !== id);
      localStorage.setItem(LS_KEYS.ADDONS, JSON.stringify(next));
      return next;
    });
    try {
      await deleteDoc(doc(db, "bookingAddons", id));
    } catch (err) {
      console.warn("Firestore deleteAddon fallback:", err);
    }
  };

  const saveSiteQuestion = async (q: SiteQuestion) => {
    const clean = stripUndefined(q);
    setSiteQuestions((prev) => {
      const idx = prev.findIndex((item) => item.id === clean.id);
      const next = (
        idx >= 0
          ? prev.map((item) => (item.id === clean.id ? clean : item))
          : [...prev, clean]
      ).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      localStorage.setItem(LS_KEYS.SITE_QUESTIONS, JSON.stringify(next));
      return next;
    });
    try {
      await setDoc(doc(db, "siteQuestions", clean.id), clean);
    } catch (err) {
      console.warn("Firestore saveSiteQuestion fallback:", err);
    }
  };

  const deleteSiteQuestion = async (id: string) => {
    setSiteQuestions((prev) => {
      const next = prev.filter((item) => item.id !== id);
      localStorage.setItem(LS_KEYS.SITE_QUESTIONS, JSON.stringify(next));
      return next;
    });
    try {
      await deleteDoc(doc(db, "siteQuestions", id));
    } catch (err) {
      console.warn("Firestore deleteSiteQuestion fallback:", err);
    }
  };

  const savePublicBookingSettings = async (s: PublicBookingSettings) => {
    const clean = stripUndefined(s);
    setPublicBookingSettings(clean);
    localStorage.setItem(LS_KEYS.PUBLIC_BOOKING_SETTINGS, JSON.stringify(clean));
    try {
      await setDoc(doc(db, "appSettings", "publicBooking"), clean);
    } catch (err) {
      console.warn("Firestore savePublicBookingSettings fallback:", err);
    }
  };

  const saveQuoteEnquiry = async (q: QuoteEnquiry) => {
    const clean = stripUndefined({
      ...q,
      updatedAt: new Date().toISOString(),
    });
    setQuoteEnquiries((prev) => {
      const idx = prev.findIndex((item) => item.id === clean.id);
      const next = (
        idx >= 0
          ? prev.map((item) => (item.id === clean.id ? clean : item))
          : [clean, ...prev]
      ).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      localStorage.setItem(LS_KEYS.QUOTE_ENQUIRIES, JSON.stringify(next));
      return next;
    });
    try {
      await setDoc(doc(db, "quoteEnquiries", clean.id), clean);
    } catch (err) {
      console.warn("Firestore saveQuoteEnquiry fallback:", err);
    }
  };

  const deleteQuoteEnquiry = async (id: string) => {
    setQuoteEnquiries((prev) => {
      const next = prev.filter((item) => item.id !== id);
      localStorage.setItem(LS_KEYS.QUOTE_ENQUIRIES, JSON.stringify(next));
      return next;
    });
    try {
      await deleteDoc(doc(db, "quoteEnquiries", id));
    } catch (err) {
      console.warn("Firestore deleteQuoteEnquiry fallback:", err);
    }
  };

  const exportAllData = (): FrostByteExportPayload => ({
    version: 1,
    exportedAt: new Date().toISOString(),
    data: {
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
      emailSettings,
    },
  });

  const importAllData = async (payload: FrostByteExportPayload) => {
    const d = payload.data;
    if (Array.isArray(d.categories)) {
      const normalized = d.categories.map(normalizeCategory);
      setCategories(normalized);
      localStorage.setItem(LS_KEYS.CATEGORIES, JSON.stringify(normalized));
    }
    if (Array.isArray(d.units)) {
      setUnits(d.units);
      localStorage.setItem(LS_KEYS.UNITS, JSON.stringify(d.units));
    }
    if (Array.isArray(d.bookings)) {
      setBookings(d.bookings);
      localStorage.setItem(LS_KEYS.BOOKINGS, JSON.stringify(d.bookings));
    }
    if (Array.isArray(d.blockouts)) {
      setBlockouts(d.blockouts);
      localStorage.setItem(LS_KEYS.BLOCKOUTS, JSON.stringify(d.blockouts));
    }
    if (Array.isArray(d.users)) {
      setUsers(d.users);
      localStorage.setItem(LS_KEYS.USERS, JSON.stringify(d.users));
    }
    if (Array.isArray(d.premiumDates)) {
      setPremiumDates(d.premiumDates);
      localStorage.setItem(LS_KEYS.PREMIUM_DATES, JSON.stringify(d.premiumDates));
    }
    if (Array.isArray(d.counties)) {
      setCounties(d.counties);
      localStorage.setItem(LS_KEYS.COUNTIES, JSON.stringify(d.counties));
    }
    if (Array.isArray(d.addons)) {
      setAddons(d.addons);
      localStorage.setItem(LS_KEYS.ADDONS, JSON.stringify(d.addons));
    }
    if (Array.isArray(d.siteQuestions)) {
      setSiteQuestions(d.siteQuestions);
      localStorage.setItem(
        LS_KEYS.SITE_QUESTIONS,
        JSON.stringify(d.siteQuestions)
      );
    }
    if (d.publicBookingSettings) {
      setPublicBookingSettings(d.publicBookingSettings);
      localStorage.setItem(
        LS_KEYS.PUBLIC_BOOKING_SETTINGS,
        JSON.stringify(d.publicBookingSettings)
      );
    }
    if (Array.isArray(d.quoteEnquiries)) {
      setQuoteEnquiries(d.quoteEnquiries);
      localStorage.setItem(
        LS_KEYS.QUOTE_ENQUIRIES,
        JSON.stringify(d.quoteEnquiries)
      );
    }

    try {
      const batch = writeBatch(db);
      d.categories?.forEach((cat) =>
        batch.set(doc(db, "trailerCategories", cat.id), stripUndefined(cat))
      );
      d.units?.forEach((unit) =>
        batch.set(doc(db, "trailerUnits", unit.id), stripUndefined(unit))
      );
      d.users?.forEach((usr) =>
        batch.set(doc(db, "users", usr.uid), stripUndefined(usr))
      );
      d.bookings?.forEach((bk) =>
        batch.set(doc(db, "bookings", bk.id), stripUndefined(bk))
      );
      d.blockouts?.forEach((blk) =>
        batch.set(doc(db, "blockouts", blk.id), stripUndefined(blk))
      );
      d.premiumDates?.forEach((pd) =>
        batch.set(doc(db, "premiumDates", pd.id), stripUndefined(pd))
      );
      d.counties?.forEach((ct) =>
        batch.set(doc(db, "counties", ct.id), stripUndefined(ct))
      );
      d.addons?.forEach((ad) =>
        batch.set(doc(db, "bookingAddons", ad.id), stripUndefined(ad))
      );
      d.siteQuestions?.forEach((sq) =>
        batch.set(doc(db, "siteQuestions", sq.id), stripUndefined(sq))
      );
      if (d.publicBookingSettings) {
        batch.set(
          doc(db, "appSettings", "publicBooking"),
          stripUndefined(d.publicBookingSettings)
        );
      }
      d.quoteEnquiries?.forEach((qe) =>
        batch.set(doc(db, "quoteEnquiries", qe.id), stripUndefined(qe))
      );
      if (d.emailSettings) {
        batch.set(
          doc(db, "emailSettings", "default"),
          stripUndefined(normalizeEmailSettings(d.emailSettings))
        );
      }
      await batch.commit();
      setFirestoreConnected(true);
    } catch (err) {
      console.warn("Firestore importAllData fallback:", err);
    }
  };

  const saveVatRate = async (nextVatRate: number) => {
    const clamped = Math.max(
      0,
      Math.min(100, Number.isFinite(Number(nextVatRate)) ? Number(nextVatRate) : DEFAULT_VAT_RATE)
    );
    const rounded = Number(clamped.toFixed(2));
    setVatRate(rounded);
    localStorage.setItem(
      LS_KEYS.SYSTEM_SETTINGS,
      JSON.stringify({ vatRate: rounded })
    );
    try {
      await setDoc(
        doc(db, "settings", "global"),
        { vatRate: rounded, updatedAt: new Date().toISOString() },
        { merge: true }
      );
      setFirestoreConnected(true);
    } catch (err) {
      console.warn("Firestore saveVatRate fallback:", err);
    }
  };

  const saveEmailSettings = async (settings: EmailSettings) => {
    const clean = stripUndefined(
      normalizeEmailSettings({
        ...settings,
        id: "default",
        updatedAt: new Date().toISOString(),
      })
    );
    setEmailSettings(clean);
    localStorage.setItem(LS_KEYS.EMAIL_SETTINGS, JSON.stringify(clean));
    try {
      await setDoc(doc(db, "emailSettings", "default"), clean);
    } catch (err) {
      console.warn("Firestore saveEmailSettings fallback:", err);
    }
  };

  const resetEmailSettings = async () => {
    const fresh = stripUndefined({
      ...DEFAULT_EMAIL_SETTINGS,
      updatedAt: new Date().toISOString(),
    });
    setEmailSettings(fresh);
    localStorage.setItem(LS_KEYS.EMAIL_SETTINGS, JSON.stringify(fresh));
    try {
      await setDoc(doc(db, "emailSettings", "default"), fresh);
    } catch (err) {
      console.warn("Firestore resetEmailSettings fallback:", err);
    }
  };

  const resendBookingEmail = async (
    bookingId: string,
    templateKey: EmailTemplateKey
  ) => {
    const callable = httpsCallable<
      { bookingId: string; templateKey: EmailTemplateKey },
      unknown
    >(functions, "resendBookingEmail");
    const result = await callable({ bookingId, templateKey });
    return result.data;
  };

  const reseedDefaultData = async () => {
    const demoBookings = getInitialDemoBookings();
    const demoBlockouts = getInitialDemoBlockouts();
    setCategories(DEFAULT_TRAILER_CATEGORIES);
    setUnits(DEFAULT_TRAILER_UNITS);
    setUsers(DEFAULT_DRIVERS_AND_USERS);
    setBookings(demoBookings);
    setBlockouts(demoBlockouts);
    setPremiumDates(DEFAULT_PREMIUM_DATES);
    setCounties(DEFAULT_COUNTIES);
    setAddons(DEFAULT_BOOKING_ADDONS);
    setSiteQuestions(DEFAULT_SITE_QUESTIONS);
    setPublicBookingSettings(DEFAULT_PUBLIC_BOOKING_SETTINGS);
    setEmailSettings(DEFAULT_EMAIL_SETTINGS);

    localStorage.setItem(
      LS_KEYS.CATEGORIES,
      JSON.stringify(DEFAULT_TRAILER_CATEGORIES)
    );
    localStorage.setItem(LS_KEYS.UNITS, JSON.stringify(DEFAULT_TRAILER_UNITS));
    localStorage.setItem(
      LS_KEYS.USERS,
      JSON.stringify(DEFAULT_DRIVERS_AND_USERS)
    );
    localStorage.setItem(LS_KEYS.BOOKINGS, JSON.stringify(demoBookings));
    localStorage.setItem(LS_KEYS.BLOCKOUTS, JSON.stringify(demoBlockouts));
    localStorage.setItem(
      LS_KEYS.PREMIUM_DATES,
      JSON.stringify(DEFAULT_PREMIUM_DATES)
    );
    localStorage.setItem(LS_KEYS.COUNTIES, JSON.stringify(DEFAULT_COUNTIES));
    localStorage.setItem(
      LS_KEYS.ADDONS,
      JSON.stringify(DEFAULT_BOOKING_ADDONS)
    );
    localStorage.setItem(
      LS_KEYS.SITE_QUESTIONS,
      JSON.stringify(DEFAULT_SITE_QUESTIONS)
    );
    localStorage.setItem(
      LS_KEYS.PUBLIC_BOOKING_SETTINGS,
      JSON.stringify(DEFAULT_PUBLIC_BOOKING_SETTINGS)
    );
    localStorage.setItem(
      LS_KEYS.EMAIL_SETTINGS,
      JSON.stringify(DEFAULT_EMAIL_SETTINGS)
    );

    try {
      const batch = writeBatch(db);
      DEFAULT_TRAILER_CATEGORIES.forEach((cat) => {
        batch.set(doc(db, "trailerCategories", cat.id), stripUndefined(cat));
      });
      DEFAULT_TRAILER_UNITS.forEach((unit) => {
        batch.set(doc(db, "trailerUnits", unit.id), stripUndefined(unit));
      });
      DEFAULT_DRIVERS_AND_USERS.forEach((usr) => {
        batch.set(doc(db, "users", usr.uid), stripUndefined(usr));
      });
      demoBookings.forEach((bk) => {
        batch.set(doc(db, "bookings", bk.id), stripUndefined(bk));
      });
      demoBlockouts.forEach((blk) => {
        batch.set(doc(db, "blockouts", blk.id), stripUndefined(blk));
      });
      DEFAULT_PREMIUM_DATES.forEach((pd) => {
        batch.set(doc(db, "premiumDates", pd.id), stripUndefined(pd));
      });
      DEFAULT_COUNTIES.forEach((ct) => {
        batch.set(doc(db, "counties", ct.id), stripUndefined(ct));
      });
      DEFAULT_BOOKING_ADDONS.forEach((ad) => {
        batch.set(doc(db, "bookingAddons", ad.id), stripUndefined(ad));
      });
      DEFAULT_SITE_QUESTIONS.forEach((sq) => {
        batch.set(doc(db, "siteQuestions", sq.id), stripUndefined(sq));
      });
      batch.set(
        doc(db, "appSettings", "publicBooking"),
        stripUndefined(DEFAULT_PUBLIC_BOOKING_SETTINGS)
      );
      batch.set(
        doc(db, "emailSettings", "default"),
        stripUndefined(DEFAULT_EMAIL_SETTINGS)
      );
      await batch.commit();
      setFirestoreConnected(true);
    } catch (err) {
      console.warn("Firestore reseed fallback:", err);
    }
  };

  return (
    <FrostByteContext.Provider
      value={{
        firebaseUser,
        currentUser,
        authLoading,
        firestoreConnected,
        firestoreError,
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
        emailSettings,
        loginWithEmail,
        registerCustomerWithEmail,
        loginWithGoogle,
        logout,
        switchPreviewUser,
        saveBooking,
        deleteBooking,
        saveCategory,
        deleteCategory,
        saveUnit,
        deleteUnit,
        saveBlockout,
        deleteBlockout,
        saveUserProfile,
        deleteUserProfile,
        savePremiumDate,
        deletePremiumDate,
        saveCounty,
        deleteCounty,
        saveAddon,
        deleteAddon,
        saveSiteQuestion,
        deleteSiteQuestion,
        savePublicBookingSettings,
        saveQuoteEnquiry,
        deleteQuoteEnquiry,
        exportAllData,
        importAllData,
        saveVatRate,
        saveEmailSettings,
        resetEmailSettings,
        resendBookingEmail,
        reseedDefaultData,
      }}
    >
      {children}
    </FrostByteContext.Provider>
  );
}

export function useFrostByte() {
  const ctx = useContext(FrostByteContext);
  if (!ctx) {
    throw new Error("useFrostByte must be used within a FrostByteProvider");
  }
  return ctx;
}
