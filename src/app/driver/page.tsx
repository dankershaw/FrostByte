"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useFrostByte } from "@/context/FrostByteContext";
import { hasAdminAccess, hasDriverAccess } from "@/lib/roles";
import { normalizeWhat3Words } from "@/lib/availability";
import { Booking, BookedTrailerItem, ProofOfOperation } from "@/types";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  PackageCheck,
  Phone,
  ShieldAlert,
  Snowflake,
  ThermometerSnowflake,
  Truck,
  User,
} from "lucide-react";

type JobFilter = "all" | "dropoff" | "collection";

function formatAddress(b: Booking): string {
  return [
    b.deliveryAddress.street1,
    b.deliveryAddress.street2,
    b.deliveryAddress.city,
    b.deliveryAddress.county,
    b.deliveryAddress.postCode,
  ]
    .filter(Boolean)
    .join(", ");
}

function getAssignedTrailersForJob(
  booking: Booking,
  driverId: string,
  jobType: "dropoff" | "collection"
): BookedTrailerItem[] {
  const perTrailerMatches = booking.trailers.filter((t) =>
    jobType === "dropoff"
      ? t.deliveryDriverId === driverId
      : t.collectionDriverId === driverId
  );
  if (perTrailerMatches.length > 0) {
    return perTrailerMatches;
  }
  return booking.trailers;
}

function PodStatusBadge({
  proof,
  label,
}: {
  proof?: ProofOfOperation | null;
  label: string;
}) {
  if (proof) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900 space-y-0.5">
        <div className="flex items-center gap-1.5 font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>{label} POD Completed</span>
        </div>
        <div className="text-[11px] text-emerald-800 flex flex-wrap gap-x-3 gap-y-0.5">
          <span>Signed by: {proof.signeeName}</span>
          {proof.actualTemperatureReading && (
            <span>Temp: {proof.actualTemperatureReading}</span>
          )}
          <span>
            {new Date(proof.completedAt).toLocaleString("en-GB", {
              dateStyle: "short",
              timeStyle: "short",
            })}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2 text-xs text-amber-900 flex items-center gap-1.5">
      <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
      <span className="font-medium">{label} POD Pending</span>
    </div>
  );
}

function DriverJobCard({
  booking,
  driverId,
  jobType,
}: {
  booking: Booking;
  driverId: string;
  jobType: "dropoff" | "collection";
}) {
  const isDropOff = jobType === "dropoff";
  const dateStr = isDropOff ? booking.dropOffDate : booking.pickUpDate;
  const windowStr = isDropOff
    ? booking.preferredDropOffWindow
    : booking.preferredPickUpWindow;
  const proof = isDropOff ? booking.deliveryProof : booking.collectionProof;
  const trailers = getAssignedTrailersForJob(booking, driverId, jobType);
  const fullAddress = formatAddress(booking);
  const w3wNormalized = booking.deliveryWhat3Words
    ? normalizeWhat3Words(booking.deliveryWhat3Words)
    : null;

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-2xs p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${
              isDropOff
                ? "bg-sky-100 text-[#12458D] border border-sky-200"
                : "bg-indigo-100 text-indigo-800 border border-indigo-200"
            }`}
          >
            {isDropOff ? (
              <Truck className="w-3.5 h-3.5" />
            ) : (
              <PackageCheck className="w-3.5 h-3.5" />
            )}
            {isDropOff ? "Drop Off" : "Collection"}
          </span>
          <span className="font-mono text-sm font-bold text-slate-900">
            {booking.bookingReference}
          </span>
          {booking.eventName && (
            <span className="text-xs font-medium text-slate-600">
              · {booking.eventName}
            </span>
          )}
        </div>

        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
          {booking.status}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-slate-700 font-semibold">
            <Calendar className="w-3.5 h-3.5 text-[#12458D] shrink-0" />
            <span>
              {isDropOff ? "Drop Off Date:" : "Collection Date:"}{" "}
              <span className="text-slate-900">{dateStr}</span>
              {windowStr && (
                <span className="text-slate-500 font-normal">
                  {" "}
                  ({windowStr})
                </span>
              )}
            </span>
          </div>

          <div className="flex items-start gap-1.5 text-slate-700">
            <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
            <span>{fullAddress}</span>
          </div>

          {w3wNormalized && (
            <div className="flex items-center gap-1.5">
              <Navigation className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <a
                href={`https://what3words.com/${w3wNormalized}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-mono font-semibold text-rose-700 hover:text-rose-800 hover:underline"
              >
                {`///${w3wNormalized}`}
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-slate-700">
            <User className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            <span className="font-medium text-slate-900">
              {booking.deliveryContactFirstName}{" "}
              {booking.deliveryContactLastName}
            </span>
          </div>
          {booking.deliveryContactPhone && (
            <div className="flex items-center gap-1.5 text-slate-700">
              <Phone className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <a
                href={`tel:${booking.deliveryContactPhone}`}
                className="text-[#12458D] hover:underline font-medium"
              >
                {booking.deliveryContactPhone}
              </a>
            </div>
          )}
          <div className="text-[11px] text-slate-500">
            Access: <strong className="text-slate-700">{booking.locationAccess}</strong>{" "}
            · Surface: <strong className="text-slate-700">{booking.surfaceType}</strong>{" "}
            ({booking.surfaceLevel})
          </div>
        </div>
      </div>

      {/* Assigned Trailers */}
      <div className="flex flex-wrap gap-1.5 pt-1">
        {trailers.map((t) => (
          <div
            key={t.itemId}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-xs"
          >
            <ThermometerSnowflake className="w-3.5 h-3.5 text-[#12458D]" />
            <span className="font-mono font-bold text-slate-900">
              {t.allocatedUnitCode || "Unallocated"}
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-slate-700 font-medium">{t.categoryName}</span>
            <span className="text-slate-400">({t.storageTemperature})</span>
          </div>
        ))}
      </div>

      {booking.additionalComments && (
        <div className="text-[11px] text-slate-600 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
          <span className="font-semibold text-slate-700">Site Notes: </span>
          {booking.additionalComments}
        </div>
      )}

      <PodStatusBadge
        proof={proof}
        label={isDropOff ? "Drop Off" : "Collection"}
      />
    </div>
  );
}

export default function DriverPanelPage() {
  const { currentUser, authLoading, bookings, users } = useFrostByte();
  const [jobFilter, setJobFilter] = useState<JobFilter>("all");
  const [adminSelectedDriverId, setAdminSelectedDriverId] = useState<string>("");

  const isAdmin = hasAdminAccess(currentUser);
  const isDriver = hasDriverAccess(currentUser);
  const isAuthorized = isDriver || isAdmin;

  const driversList = useMemo(
    () => users.filter((u) => hasDriverAccess(u)),
    [users]
  );

  const activeDriverId = useMemo(() => {
    if (isAdmin && adminSelectedDriverId) {
      return adminSelectedDriverId;
    }
    return currentUser?.uid || "";
  }, [isAdmin, adminSelectedDriverId, currentUser]);

  const { dropOffs, collections } = useMemo(() => {
    if (!activeDriverId) {
      return { dropOffs: [] as Booking[], collections: [] as Booking[] };
    }

    const activeBookings = bookings.filter((b) => b.status !== "Cancelled");

    const assignedDropOffs = activeBookings
      .filter(
        (b) =>
          b.deliveryDriverId === activeDriverId ||
          b.trailers.some((t) => t.deliveryDriverId === activeDriverId)
      )
      .sort((a, b) => a.dropOffDate.localeCompare(b.dropOffDate));

    const assignedCollections = activeBookings
      .filter(
        (b) =>
          b.collectionDriverId === activeDriverId ||
          b.trailers.some((t) => t.collectionDriverId === activeDriverId)
      )
      .sort((a, b) => a.pickUpDate.localeCompare(b.pickUpDate));

    return {
      dropOffs: assignedDropOffs,
      collections: assignedCollections,
    };
  }, [bookings, activeDriverId]);

  if (authLoading && !currentUser) {
    return (
      <div className="min-h-[calc(100vh-8rem)] bg-slate-100 flex items-center justify-center p-4">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600">
          <Snowflake className="w-5 h-5 text-[#12458D] animate-spin" />
          <span>Loading Driver Panel...</span>
        </div>
      </div>
    );
  }

  if (!currentUser || !isAuthorized) {
    return (
      <div className="min-h-[calc(100vh-8rem)] bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm max-w-md w-full p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            Driver Access Required
          </h1>
          <p className="text-sm text-slate-600">
            {currentUser
              ? `Your account (${currentUser.email}) does not currently have Driver or Admin access.`
              : "Please sign in with a Driver or Admin account to view assigned Drop Offs and Collections."}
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
              Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const completedPodsCount =
    dropOffs.filter((b) => Boolean(b.deliveryProof)).length +
    collections.filter((b) => Boolean(b.collectionProof)).length;

  return (
    <div className="min-h-[calc(100vh-8rem)] bg-slate-100 py-6 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {currentUser.photoURL ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={currentUser.photoURL}
                alt={`${currentUser.firstName} ${currentUser.lastName}`}
                className="w-11 h-11 rounded-full object-cover border border-slate-200"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-[#12458D] text-white flex items-center justify-center font-bold text-sm">
                {(currentUser.firstName?.[0] || "D").toUpperCase()}
                {(currentUser.lastName?.[0] || "").toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900">
                  Driver Panel
                </h1>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-[#12458D] border border-sky-200">
                  {currentUser.firstName} {currentUser.lastName}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {currentUser.email}
                {currentUser.vehicleReg
                  ? ` · Vehicle: ${currentUser.vehicleReg}`
                  : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isAdmin && driversList.length > 0 && (
              <select
                value={adminSelectedDriverId}
                onChange={(e) => setAdminSelectedDriverId(e.target.value)}
                aria-label="Filter by driver"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
              >
                <option value="">
                  My Assignments ({currentUser.firstName})
                </option>
                {driversList.map((drv) => (
                  <option key={drv.uid} value={drv.uid}>
                    Driver: {drv.firstName} {drv.lastName}
                  </option>
                ))}
              </select>
            )}

            {isAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Admin Console
              </Link>
            )}
          </div>
        </div>

        {/* Summary Stats & Filter */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Assigned Drop Offs
              </p>
              <p className="text-2xl font-bold text-[#12458D] mt-0.5">
                {dropOffs.length}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-sky-50 text-[#12458D] flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Assigned Collections
              </p>
              <p className="text-2xl font-bold text-indigo-700 mt-0.5">
                {collections.length}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
              <PackageCheck className="w-5 h-5" />
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Completed PODs
              </p>
              <p className="text-2xl font-bold text-emerald-700 mt-0.5">
                {completedPodsCount}
              </p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setJobFilter("all")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              jobFilter === "all"
                ? "bg-[#12458D] text-white"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            All ({dropOffs.length + collections.length})
          </button>
          <button
            type="button"
            onClick={() => setJobFilter("dropoff")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              jobFilter === "dropoff"
                ? "bg-[#12458D] text-white"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            Drop Offs ({dropOffs.length})
          </button>
          <button
            type="button"
            onClick={() => setJobFilter("collection")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              jobFilter === "collection"
                ? "bg-[#12458D] text-white"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            Collections ({collections.length})
          </button>
        </div>

        {/* Drop Offs Section */}
        {(jobFilter === "all" || jobFilter === "dropoff") && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#12458D]" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">
                Drop Offs ({dropOffs.length})
              </h2>
            </div>
            {dropOffs.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-sm text-slate-500">
                No Drop Offs currently assigned.
              </div>
            ) : (
              <div className="space-y-3">
                {dropOffs.map((bk) => (
                  <DriverJobCard
                    key={`dropoff-${bk.id}`}
                    booking={bk}
                    driverId={activeDriverId}
                    jobType="dropoff"
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* Collections Section */}
        {(jobFilter === "all" || jobFilter === "collection") && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <PackageCheck className="w-4 h-4 text-indigo-700" />
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">
                Collections ({collections.length})
              </h2>
            </div>
            {collections.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-6 text-center text-sm text-slate-500">
                No Collections currently assigned.
              </div>
            ) : (
              <div className="space-y-3">
                {collections.map((bk) => (
                  <DriverJobCard
                    key={`collection-${bk.id}`}
                    booking={bk}
                    driverId={activeDriverId}
                    jobType="collection"
                  />
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
