"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useFrostByte } from "@/context/FrostByteContext";
import { hasAdminAccess, hasDriverAccess } from "@/lib/roles";
import { Booking, ProofOfOperation } from "@/types";
import { compressImageToDataUrl } from "@/lib/availability";
import { SignaturePad } from "@/components/SignaturePad";
import { BookingDetailModal } from "@/components/BookingDetailModal";
import {
  Truck,
  MapPin,
  Phone,
  Navigation,
  ThermometerSnowflake,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  AlertTriangle,
  Trash2,
  Sparkles,
  Eye,
  Clock,
  ShieldAlert,
} from "lucide-react";

// Helper to generate a realistic stamped delivery/collection photo via Canvas if driver wants a quick simulated camera shot
function createSampleSitePhotoDataUrl(
  unitCode: string,
  mode: "Delivery" | "Collection",
  temp: string
): string {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 400;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  // Sky & Ground backdrop
  const grad = ctx.createLinearGradient(0, 0, 0, 400);
  grad.addColorStop(0, "#0B2B5B");
  grad.addColorStop(0.65, "#1E56A0");
  grad.addColorStop(1, "#334155");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 640, 400);

  // Trailer body illustration
  ctx.fillStyle = "#F8FAFC";
  ctx.fillRect(110, 90, 380, 200);
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = 4;
  ctx.strokeRect(110, 90, 380, 200);

  // Chiller monoblock unit on front
  ctx.fillStyle = "#0F172A";
  ctx.fillRect(70, 120, 40, 110);
  ctx.fillStyle = "#38BDF8";
  ctx.font = "bold 13px sans-serif";
  ctx.fillText(temp.split(" ")[0] || "+3°C", 74, 150);

  // Wheels
  ctx.fillStyle = "#1E293B";
  ctx.beginPath();
  ctx.arc(260, 295, 28, 0, Math.PI * 2);
  ctx.arc(335, 295, 28, 0, Math.PI * 2);
  ctx.fill();

  // Branding on trailer
  ctx.fillStyle = "#12458D";
  ctx.font = "bold 24px sans-serif";
  ctx.fillText(`FROSTBYTE • COOLHIRE`, 145, 165);
  ctx.fillStyle = "#0F172A";
  ctx.font = "bold 20px sans-serif";
  ctx.fillText(`UNIT #${unitCode} — ${mode.toUpperCase()} VERIFIED`, 145, 205);

  // Timestamp overlay bar
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  ctx.fillRect(0, 345, 640, 55);
  ctx.fillStyle = "#34D399";
  ctx.font = "bold 14px monospace";
  ctx.fillText(
    `GPS & PHOTO TIMESTAMP: ${new Date().toLocaleString("en-GB")} • SETPOINT: ${temp}`,
    18,
    378
  );

  return canvas.toDataURL("image/jpeg", 0.72);
}

export default function DriverInterfacePage() {
  const { currentUser, users, bookings, saveBooking, switchPreviewUser } =
    useFrostByte();

  const drivers = useMemo(
    () => users.filter((u) => hasDriverAccess(u)),
    [users]
  );

  const activeDriver = useMemo(() => {
    if (currentUser && hasDriverAccess(currentUser)) return currentUser;
    return drivers[0] || currentUser;
  }, [currentUser, drivers]);

  const [queueTab, setQueueTab] = useState<
    "deliveries" | "collections" | "completed"
  >("deliveries");

  const [activeJob, setActiveJob] = useState<{
    booking: Booking;
    mode: "delivery" | "collection";
  } | null>(null);

  const [inspectBooking, setInspectBooking] = useState<Booking | null>(null);

  // Completion Workflow Form State
  const [signeeName, setSigneeName] = useState("");
  const [signatureDataUrl, setSignatureDataUrl] = useState("");
  const [photos, setPhotos] = useState<
    { id: string; caption: string; dataUrl: string; takenAt: string }[]
  >([]);
  const [actualTempReading, setActualTempReading] = useState("+3.8°C");
  const [driverNotes, setDriverNotes] = useState("");
  const [checklist, setChecklist] = useState({
    unitLevelAndChocked: true,
    powerConnectedAndTested: true,
    temperatureVerified: true,
    cleanAndUndamaged: true,
    keysAndLocksHandedOver: true,
  });
  const [workflowError, setWorkflowError] = useState<string | null>(null);
  const [submittingPod, setSubmittingPod] = useState(false);

  // Filter jobs assigned to the active driver (or all allocated jobs if viewing general queue)
  const driverJobs = useMemo(() => {
    if (!activeDriver) {
      return { deliveries: [], collections: [], completed: [] };
    }

    const deliveries: Booking[] = [];
    const collections: Booking[] = [];
    const completed: Booking[] = [];

    bookings.forEach((bk) => {
      if (bk.status === "Cancelled") return;

      const isMyDelivery =
        bk.deliveryDriverId === activeDriver.uid ||
        bk.trailers.some((t) => t.deliveryDriverId === activeDriver.uid);
      const isMyCollection =
        bk.collectionDriverId === activeDriver.uid ||
        (!bk.collectionDriverId && bk.deliveryDriverId === activeDriver.uid) ||
        bk.trailers.some((t) => t.collectionDriverId === activeDriver.uid);

      if (bk.status === "Completed") {
        if (isMyDelivery || isMyCollection) completed.push(bk);
      } else if (
        bk.status === "Delivered / On Hire" ||
        bk.status === "Collection Scheduled" ||
        Boolean(bk.deliveryProof)
      ) {
        if (isMyCollection) collections.push(bk);
      } else if (
        isMyDelivery &&
        (bk.status === "Allocated" ||
          bk.status === "Confirmed" ||
          bk.status === "Out for Delivery")
      ) {
        deliveries.push(bk);
      }
    });

    return { deliveries, collections, completed };
  }, [bookings, activeDriver]);

  const openJobCompletionWizard = (
    booking: Booking,
    mode: "delivery" | "collection"
  ) => {
    setActiveJob({ booking, mode });
    setSigneeName(
      `${booking.deliveryContactFirstName} ${booking.deliveryContactLastName}`.trim() ||
        `${booking.customerFirstName} ${booking.customerLastName}`.trim()
    );
    setSignatureDataUrl("");
    setPhotos([]);
    const defaultTemp =
      booking.trailers[0]?.storageTemperature.includes("-18")
        ? "-19.4°C"
        : booking.trailers[0]?.storageTemperature.includes("+8")
        ? "+8.5°C"
        : "+3.6°C";
    setActualTempReading(defaultTemp);
    setDriverNotes("");
    setChecklist({
      unitLevelAndChocked: true,
      powerConnectedAndTested: true,
      temperatureVerified: true,
      cleanAndUndamaged: true,
      keysAndLocksHandedOver: true,
    });
    setWorkflowError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handlePhotoFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setWorkflowError(null);

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const compressed = await compressImageToDataUrl(file, 820, 0.65);
        setPhotos((prev) => [
          ...prev,
          {
            id: `photo-${Date.now()}-${i}`,
            caption:
              file.name ||
              `${
                activeJob?.mode === "delivery" ? "Delivery" : "Collection"
              } Photo #${prev.length + 1}`,
            dataUrl: compressed,
            takenAt: new Date().toISOString(),
          },
        ]);
      } catch {
        setWorkflowError("Could not process image file. Please try another.");
      }
    }
    e.target.value = "";
  };

  const handleAddSimulatedCameraShot = () => {
    if (!activeJob) return;
    const unitCode =
      activeJob.booking.trailers
        .map((t) => t.allocatedUnitCode || "UNIT")
        .join(", ") || "FB-101";
    const temp =
      activeJob.booking.trailers[0]?.storageTemperature || "+3 / +5c – Food";
    const modeLabel =
      activeJob.mode === "delivery" ? "Delivery" : "Collection";
    const dataUrl = createSampleSitePhotoDataUrl(unitCode, modeLabel, temp);

    setPhotos((prev) => [
      ...prev,
      {
        id: `photo-sim-${Date.now()}`,
        caption: `${modeLabel} Site Verification — Unit #${unitCode} (${actualTempReading})`,
        dataUrl,
        takenAt: new Date().toISOString(),
      },
    ]);
    setWorkflowError(null);
  };

  const handleCompleteJobSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeJob) return;
    setWorkflowError(null);

    if (photos.length === 0) {
      setWorkflowError(
        "Please upload or capture at least 1 photo of the trailer before closing this job."
      );
      return;
    }

    if (!signatureDataUrl) {
      setWorkflowError(
        "Please capture the customer's signature on the signature pad before closing this job."
      );
      return;
    }

    if (!signeeName.trim()) {
      setWorkflowError("Please enter the signee's printed name.");
      return;
    }

    setSubmittingPod(true);
    try {
      const proof: ProofOfOperation = {
        completedAt: new Date().toISOString(),
        completedByDriverId: activeDriver?.uid || "driver-marcus-vance",
        completedByDriverName: activeDriver
          ? `${activeDriver.firstName} ${activeDriver.lastName}`
          : "Marcus Vance",
        signeeName: signeeName.trim(),
        signatureDataUrl,
        photos,
        checklist,
        actualTemperatureReading: actualTempReading.trim(),
        driverNotes: driverNotes.trim() || undefined,
      };

      if (activeJob.mode === "delivery") {
        await saveBooking({
          ...activeJob.booking,
          status: "Delivered / On Hire",
          deliveryProof: proof,
        });
        setQueueTab("collections");
      } else {
        await saveBooking({
          ...activeJob.booking,
          status: "Completed",
          collectionProof: proof,
        });
        setQueueTab("completed");
      }

      setActiveJob(null);
    } catch (err: unknown) {
      setWorkflowError(
        err instanceof Error
          ? err.message
          : "Failed to save Proof of Operation to Firestore."
      );
    } finally {
      setSubmittingPod(false);
    }
  };

  if (currentUser && !hasDriverAccess(currentUser)) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            Driver Panel Access Required
          </h1>
          <p className="text-sm text-slate-600">
            Your account ({currentUser.email}) does not currently have Driver
            Panel access enabled. An administrator can grant Driver access in
            Admin &amp; Driver Management.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            {hasAdminAccess(currentUser) ? (
              <Link
                href="/admin"
                className="px-4 py-2 rounded-lg bg-[#12458D] text-white text-sm font-semibold hover:bg-[#0e3670] transition"
              >
                Go to Admin Suite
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

  // Active Delivery / Collection Sign-off Screen
  if (activeJob) {
    const { booking, mode } = activeJob;
    const isDelivery = mode === "delivery";
    const fullAddress = `${booking.deliveryAddress.street1}, ${booking.deliveryAddress.city}, ${booking.deliveryAddress.county}, ${booking.deliveryAddress.postCode}`;
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      fullAddress
    )}`;

    return (
      <div className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        <div className="bg-[#0B2B5B] text-white rounded-2xl p-5 shadow-md space-y-3">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-sky-400 text-slate-950 uppercase">
              {isDelivery
                ? "Step-by-Step Delivery Handover"
                : "Step-by-Step Collection Sign-Off"}
            </span>
            <button
              type="button"
              onClick={() => setActiveJob(null)}
              className="text-xs text-sky-200 hover:text-white underline font-semibold"
            >
              ← Back to Job Queue
            </button>
          </div>

          <h1 className="text-xl font-bold">
            {booking.bookingReference} —{" "}
            {booking.eventName ||
              `${booking.customerFirstName} ${booking.customerLastName}`}
          </h1>

          {/* Units to Take / Collect */}
          <div className="space-y-1.5 pt-1">
            {booking.trailers.map((tr) => (
              <div
                key={tr.itemId}
                className="p-3 rounded-xl bg-white/10 border border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-extrabold text-sky-300 text-sm">
                    UNIT #{tr.allocatedUnitCode || "TBA"}
                  </span>
                  <span className="ml-2 font-semibold text-white">
                    {tr.categoryName}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-400/20 text-sky-200 font-bold">
                  <ThermometerSnowflake className="w-3.5 h-3.5" />
                  Setpoint: {tr.storageTemperature}
                </span>
              </div>
            ))}
          </div>

          {/* One-Tap Navigation & Call Buttons */}
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-white text-slate-900 font-bold text-xs shadow-xs hover:bg-sky-50 transition"
            >
              <Navigation className="w-4 h-4 text-[#12458D]" />
              Navigate ({booking.deliveryAddress.postCode})
            </a>
            <a
              href={`tel:${booking.deliveryContactPhone}`}
              className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs shadow-xs hover:bg-emerald-400 transition"
            >
              <Phone className="w-4 h-4" />
              Call {booking.deliveryContactFirstName}
            </a>
          </div>
        </div>

        {workflowError && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{workflowError}</span>
          </div>
        )}

        <form
          onSubmit={handleCompleteJobSubmit}
          className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-6"
        >
          {/* Step 1: Operational Condition & Safety Checklist */}
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4 text-[#12458D]" />
              1.{" "}
              {isDelivery
                ? "On-Site Positioning & Commissioning Checklist"
                : "Off-Hire Trailer Inspection & De-Commissioning Checklist"}
            </h2>

            <div className="space-y-2 text-xs">
              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={checklist.unitLevelAndChocked}
                  onChange={(e) =>
                    setChecklist((prev) => ({
                      ...prev,
                      unitLevelAndChocked: e.target.checked,
                    }))
                  }
                />
                {isDelivery
                  ? "Trailer positioned on level ground, corner props lowered & wheels chocked"
                  : "Corner stabilisers raised, jockey wheel locked & breakaway cable secured"}
              </label>

              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={checklist.powerConnectedAndTested}
                  onChange={(e) =>
                    setChecklist((prev) => ({
                      ...prev,
                      powerConnectedAndTested: e.target.checked,
                    }))
                  }
                />
                {isDelivery
                  ? "13A/16A power hook-up cable connected & refrigeration compressor running"
                  : "Power cable disconnected, coiled & all add-on adapters accounted for"}
              </label>

              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={checklist.temperatureVerified}
                  onChange={(e) =>
                    setChecklist((prev) => ({
                      ...prev,
                      temperatureVerified: e.target.checked,
                    }))
                  }
                />
                Digital controller verified at target product storage
                temperature
              </label>

              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={checklist.cleanAndUndamaged}
                  onChange={(e) =>
                    setChecklist((prev) => ({
                      ...prev,
                      cleanAndUndamaged: e.target.checked,
                    }))
                  }
                />
                Interior shelving & exterior bodywork inspected (clean and
                undamaged)
              </label>

              <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={checklist.keysAndLocksHandedOver}
                  onChange={(e) =>
                    setChecklist((prev) => ({
                      ...prev,
                      keysAndLocksHandedOver: e.target.checked,
                    }))
                  }
                />
                {isDelivery
                  ? "Hitch lock & wheel clamp fitted; cold-room door keys handed to customer"
                  : "Cold-room door keys, wheel clamp & hitch lock retrieved from customer"}
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Verified Digital Gauge Reading (°C) *
                </label>
                <input
                  type="text"
                  required
                  value={actualTempReading}
                  onChange={(e) => setActualTempReading(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Driver Condition / Positioning Notes
                </label>
                <input
                  type="text"
                  value={driverNotes}
                  onChange={(e) => setDriverNotes(e.target.value)}
                  placeholder="Optional notes on placement or condition..."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
            </div>
          </div>

          {/* Step 2: Photo Evidence Upload (Stored in Firestore) */}
          <div className="space-y-3 border-t border-slate-100 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Camera className="w-4 h-4 text-[#12458D]" />
                  2. Photographic Evidence ({photos.length} Uploaded){" "}
                  <span className="text-red-600">*</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Photos are automatically compressed and stored directly in
                  Firestore
                </p>
              </div>

              <div className="flex items-center gap-2">
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#12458D] hover:bg-[#0e3670] text-white text-xs font-bold transition">
                  <Camera className="w-3.5 h-3.5" />
                  Take / Upload Photo
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    capture="environment"
                    onChange={handlePhotoFileUpload}
                    className="hidden"
                  />
                </label>
                <button
                  id="driver-instant-sample-photo-btn"
                  type="button"
                  onClick={handleAddSimulatedCameraShot}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-sky-300 bg-sky-50 hover:bg-sky-100 text-[#12458D] text-xs font-bold transition"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Instant Stamped Site Photo
                </button>
              </div>
            </div>

            {photos.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                No photos attached yet. Tap &ldquo;Take / Upload Photo&rdquo; or
                &ldquo;Instant Stamped Site Photo&rdquo; above.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {photos.map((ph) => (
                  <div
                    key={ph.id}
                    className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50 group"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ph.dataUrl}
                      alt={ph.caption}
                      className="w-full h-28 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPhotos((prev) => prev.filter((p) => p.id !== ph.id))
                      }
                      className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-red-600 text-white shadow-xs"
                      title="Remove photo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <div className="p-1.5 text-[11px] text-slate-700 font-medium truncate">
                      {ph.caption}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Step 3: Customer Touch Signature & Printed Name */}
          <div className="space-y-4 border-t border-slate-100 pt-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                3. Customer Signee Printed Name{" "}
                <span className="text-red-600">*</span>
              </label>
              <input
                id="driver-signee-name"
                type="text"
                required
                value={signeeName}
                onChange={(e) => setSigneeName(e.target.value)}
                placeholder="Customer or On-Site Manager Full Name"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 font-semibold"
              />
            </div>

            <SignaturePad
              value={signatureDataUrl}
              onChange={setSignatureDataUrl}
              label={
                isDelivery
                  ? "4. Customer Delivery Acceptance Signature"
                  : "4. Customer Off-Hire Collection Signature"
              }
            />
          </div>

          <button
            id="driver-complete-job-btn"
            type="submit"
            disabled={submittingPod}
            className="w-full py-4 px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm transition shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <CheckCircle2 className="w-5 h-5" />
            {submittingPod
              ? "Saving Signature & Photos to Firestore..."
              : isDelivery
              ? "Complete Delivery & Mark Trailer On Hire"
              : "Complete Collection & Close Down Booking"}
          </button>
        </form>
      </div>
    );
  }

  const activeList =
    queueTab === "deliveries"
      ? driverJobs.deliveries
      : queueTab === "collections"
      ? driverJobs.collections
      : driverJobs.completed;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Driver Header */}
      <div className="bg-[#0B2B5B] text-white rounded-2xl p-6 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-emerald-400 text-slate-950">
              <Truck className="w-3.5 h-3.5" />
              Mobile Driver Dispatch Interface
            </span>
            {drivers.length > 1 && (
              <select
                aria-label="Switch Active Driver"
                value={activeDriver?.uid || ""}
                onChange={(e) => {
                  const found = users.find((u) => u.uid === e.target.value);
                  if (found) switchPreviewUser(found);
                }}
                className="text-xs rounded-lg bg-white/15 text-white border border-white/20 px-2.5 py-1 font-bold"
              >
                {drivers.map((d) => (
                  <option
                    key={d.uid}
                    value={d.uid}
                    className="text-slate-900 bg-white"
                  >
                    Driver: {d.firstName} {d.lastName} ({d.vehicleReg})
                  </option>
                ))}
              </select>
            )}
          </div>
          <h1 className="text-2xl font-bold">
            {activeDriver?.firstName} {activeDriver?.lastName}&apos;s Run Sheet
          </h1>
          <p className="text-xs text-sky-200">
            Towing Vehicle: {activeDriver?.vehicleReg || "Land Rover Defender"}{" "}
            • Tap any allocated job to launch navigation, capture photos, and
            collect customer signatures
          </p>
        </div>
      </div>

      {/* Queue Tabs */}
      <div className="grid grid-cols-3 gap-3">
        <button
          id="driver-tab-deliveries"
          type="button"
          onClick={() => setQueueTab("deliveries")}
          className={`p-4 rounded-2xl border text-left transition ${
            queueTab === "deliveries"
              ? "bg-[#12458D] text-white border-[#12458D] shadow-md"
              : "bg-white text-slate-900 border-slate-200"
          }`}
        >
          <span
            className={`text-[11px] font-bold uppercase tracking-wider block ${
              queueTab === "deliveries" ? "text-sky-200" : "text-slate-500"
            }`}
          >
            1. Deliveries To Drop
          </span>
          <span className="text-2xl font-extrabold mt-1 block">
            {driverJobs.deliveries.length}
          </span>
        </button>

        <button
          id="driver-tab-collections"
          type="button"
          onClick={() => setQueueTab("collections")}
          className={`p-4 rounded-2xl border text-left transition ${
            queueTab === "collections"
              ? "bg-[#12458D] text-white border-[#12458D] shadow-md"
              : "bg-white text-slate-900 border-slate-200"
          }`}
        >
          <span
            className={`text-[11px] font-bold uppercase tracking-wider block ${
              queueTab === "collections" ? "text-sky-200" : "text-slate-500"
            }`}
          >
            2. Collections To Pick Up
          </span>
          <span className="text-2xl font-extrabold mt-1 block">
            {driverJobs.collections.length}
          </span>
        </button>

        <button
          id="driver-tab-completed"
          type="button"
          onClick={() => setQueueTab("completed")}
          className={`p-4 rounded-2xl border text-left transition ${
            queueTab === "completed"
              ? "bg-[#12458D] text-white border-[#12458D] shadow-md"
              : "bg-white text-slate-900 border-slate-200"
          }`}
        >
          <span
            className={`text-[11px] font-bold uppercase tracking-wider block ${
              queueTab === "completed" ? "text-sky-200" : "text-slate-500"
            }`}
          >
            3. Completed PODs
          </span>
          <span className="text-2xl font-extrabold mt-1 block">
            {driverJobs.completed.length}
          </span>
        </button>
      </div>

      {/* Job Cards */}
      <div className="space-y-4">
        {activeList.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
            <Truck className="w-9 h-9 text-slate-300 mx-auto" />
            <h3 className="text-base font-bold text-slate-800">
              No {queueTab} assigned to {activeDriver?.firstName}
            </h3>
            <p className="text-xs text-slate-500">
              When an Administrator allocates a booking to you, it appears here
              automatically in real time.
            </p>
          </div>
        ) : (
          activeList.map((bk) => {
            const fullAddress = `${bk.deliveryAddress.street1}, ${bk.deliveryAddress.city}, ${bk.deliveryAddress.county}, ${bk.deliveryAddress.postCode}`;
            const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              fullAddress
            )}`;

            return (
              <div
                key={bk.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded bg-slate-900 text-white text-xs font-extrabold">
                        {bk.bookingReference}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-sky-100 text-[#12458D] text-xs font-bold">
                        {bk.status}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-1.5">
                      {bk.eventName ||
                        `${bk.customerFirstName} ${bk.customerLastName}`}
                    </h3>
                  </div>

                  <div className="text-right text-xs">
                    <span className="text-slate-500 block">
                      {queueTab === "collections"
                        ? "Pick Up Date"
                        : "Drop Off Date"}
                    </span>
                    <span className="font-extrabold text-slate-900 text-sm flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#12458D]" />
                      {queueTab === "collections"
                        ? `${bk.pickUpDate} (${
                            bk.preferredPickUpWindow || "09:00 - 13:00"
                          })`
                        : `${bk.dropOffDate} (${
                            bk.preferredDropOffWindow || "08:00 - 12:00"
                          })`}
                    </span>
                  </div>
                </div>

                {/* Units to Take */}
                <div className="space-y-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Assigned Physical Units & Temperature Setpoint
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {bk.trailers.map((tr) => (
                      <div
                        key={tr.itemId}
                        className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-extrabold">
                            UNIT #{tr.allocatedUnitCode || "TBA"}
                          </span>
                          <p className="font-bold text-slate-900 mt-1">
                            {tr.categoryName}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 text-[#12458D] border border-sky-200 font-bold">
                          <ThermometerSnowflake className="w-3.5 h-3.5" />
                          {tr.storageTemperature}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Location, Site Conditions & Contact */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Drop-Off / Collection Site
                    </span>
                    <p className="font-bold text-slate-900 flex items-start gap-1.5">
                      <MapPin className="w-4 h-4 text-[#12458D] shrink-0 mt-0.5" />
                      <span>
                        {bk.deliveryAddress.street1}
                        {bk.deliveryAddress.street2
                          ? `, ${bk.deliveryAddress.street2}`
                          : ""}
                        , {bk.deliveryAddress.city},{" "}
                        <strong>{bk.deliveryAddress.postCode}</strong>
                      </span>
                    </p>
                    <p className="text-slate-600 pl-5">
                      Access: <strong>{bk.locationAccess}</strong> • Surface:{" "}
                      <strong>{bk.surfaceType}</strong> ({bk.surfaceLevel}) •
                      Assistance: <strong>{bk.assistanceAvailable}</strong>
                    </p>
                  </div>

                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      On-Site Contact
                    </span>
                    <p className="font-bold text-slate-900">
                      {bk.deliveryContactFirstName} {bk.deliveryContactLastName}
                    </p>
                    <p className="text-slate-700 font-medium">
                      Tel: {bk.deliveryContactPhone}
                    </p>
                    {bk.additionalComments && (
                      <p className="text-amber-900 bg-amber-50 border border-amber-200 rounded p-1.5 mt-1">
                        Note: {bk.additionalComments}
                      </p>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <div className="flex items-center gap-2">
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold transition"
                    >
                      <Navigation className="w-3.5 h-3.5 text-[#12458D]" />
                      Google Maps
                    </a>
                    <a
                      href={`tel:${bk.deliveryContactPhone}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold transition"
                    >
                      <Phone className="w-3.5 h-3.5 text-emerald-600" />
                      Call Site Contact
                    </a>
                    <button
                      type="button"
                      onClick={() => setInspectBooking(bk)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Details / POD
                    </button>
                  </div>

                  {queueTab === "deliveries" && (
                    <button
                      type="button"
                      onClick={() => openJobCompletionWizard(bk, "delivery")}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#12458D] hover:bg-[#0e3670] text-white text-xs font-extrabold transition shadow-sm"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Start Delivery Handover (Signature & Photos)
                    </button>
                  )}

                  {queueTab === "collections" && (
                    <button
                      type="button"
                      onClick={() => openJobCompletionWizard(bk, "collection")}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition shadow-sm"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Start Collection Sign-Off (Signature & Photos)
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <BookingDetailModal
        booking={inspectBooking}
        onClose={() => setInspectBooking(null)}
      />
    </div>
  );
}
