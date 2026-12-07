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
} from "firebase/firestore";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  User as FirebaseUser,
} from "firebase/auth";
import { auth, db, googleProvider, isSuperAdminEmail } from "@/lib/firebase";
import {
  Booking,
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
  getInitialDemoBookings,
  getInitialDemoBlockouts,
} from "@/lib/seedData";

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
  saveBooking: (booking: Booking) => Promise<void>;
  deleteBooking: (bookingId: string) => Promise<void>;
  saveCategory: (category: TrailerCategory) => Promise<void>;
  deleteCategory: (categoryId: string) => Promise<void>;
  saveUnit: (unit: TrailerUnit) => Promise<void>;
  deleteUnit: (unitId: string) => Promise<void>;
  saveBlockout: (blockout: TrailerBlockout) => Promise<void>;
  deleteBlockout: (blockoutId: string) => Promise<void>;
  saveUserProfile: (profile: UserProfile) => Promise<void>;
  deleteUserProfile: (uid: string) => Promise<void>;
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
  PREVIEW_UID: "fb_preview_uid_v1",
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

  // Load local storage cache first for instant zero-latency UI, or refresh demo dates to client Date.now()
  useEffect(() => {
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
    } catch {
      // ignore local storage parse issue
    }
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
        await batch.commit();
      }
      setFirestoreConnected(true);
      setFirestoreError(null);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Firestore connection warning";
      setFirestoreError(msg);
    }
  };

  // Real-time Firestore Subscriptions
  useEffect(() => {
    seedFirestoreIfNeeded();

    const unsubCats = onSnapshot(
      collection(db, "trailerCategories"),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) =>
            normalizeCategory(d.data() as Partial<TrailerCategory> & { id: string })
          );
          setCategories(list);
          localStorage.setItem(LS_KEYS.CATEGORIES, JSON.stringify(list));
          setFirestoreConnected(true);
        }
      },
      (err) => setFirestoreError(err.message)
    );

    const unsubUnits = onSnapshot(
      collection(db, "trailerUnits"),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs
            .map((d) => d.data() as TrailerUnit)
            .sort((a, b) => a.unitCode.localeCompare(b.unitCode));
          setUnits(list);
          localStorage.setItem(LS_KEYS.UNITS, JSON.stringify(list));
        }
      },
      () => {}
    );

    const unsubBookings = onSnapshot(
      collection(db, "bookings"),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs
            .map((d) => d.data() as Booking)
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          setBookings(list);
          localStorage.setItem(LS_KEYS.BOOKINGS, JSON.stringify(list));
        }
      },
      () => {}
    );

    const unsubBlockouts = onSnapshot(
      collection(db, "blockouts"),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => d.data() as TrailerBlockout);
          setBlockouts(list);
          localStorage.setItem(LS_KEYS.BLOCKOUTS, JSON.stringify(list));
        }
      },
      () => {}
    );

    const unsubUsers = onSnapshot(
      collection(db, "users"),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => d.data() as UserProfile);
          setUsers(list);
          localStorage.setItem(LS_KEYS.USERS, JSON.stringify(list));
        }
      },
      () => {}
    );

    return () => {
      unsubCats();
      unsubUnits();
      unsubBookings();
      unsubBlockouts();
      unsubUsers();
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
        const resolvedProfile: UserProfile = existing
          ? {
              ...existing,
              uid: fbUser.uid,
              role,
              isAdmin,
              isDriver,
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
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };

        setCurrentUser(resolvedProfile);
        try {
          await setDoc(
            doc(db, "users", resolvedProfile.uid),
            resolvedProfile,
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

  const saveBooking = async (booking: Booking) => {
    const clean = stripUndefined({
      ...booking,
      updatedAt: new Date().toISOString(),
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

  const reseedDefaultData = async () => {
    const demoBookings = getInitialDemoBookings();
    const demoBlockouts = getInitialDemoBlockouts();
    setCategories(DEFAULT_TRAILER_CATEGORIES);
    setUnits(DEFAULT_TRAILER_UNITS);
    setUsers(DEFAULT_DRIVERS_AND_USERS);
    setBookings(demoBookings);
    setBlockouts(demoBlockouts);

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
