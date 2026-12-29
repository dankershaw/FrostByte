"use client";

import React, { useEffect, useState } from "react";
import {
  Booking,
  BookingEmailControls,
  EmailTemplateKey,
  PaymentStatus,
  ProofOfOperation,
} from "@/types";
import { useFrostByte } from "@/context/FrostByteContext";
import {
  calculateVatForNet,
  getAvailableUnitsForCategory,
  normalizeStorageTemperature,
  normalizeWhat3Words,
} from "@/lib/availability";
import { DEFAULT_BOOKING_EMAIL_CONTROLS } from "@/lib/emailTemplates";
import { hasAdminAccess } from "@/lib/roles";
import {
  X,
  Printer,
  CheckCircle2,
  MapPin,
  Phone,
  Mail,
  ThermometerSnowflake,
  Truck,
  Calendar,
  Camera,
  FileSignature,
  Building2,
  ExternalLink,
  History,
  CreditCard,
  Send,
  Loader2,
  AlertCircle,
} from "lucide-react";

interface BookingDetailModalProps {
  booking: Booking | null;
  onClose: () => void;
}

function ProofCard({
  title,
  proof,
}: {
  title: string;
  proof: ProofOfOperation;
}) {
  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/70 pb-2.5">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          <h4 className="font-bold text-slate-900 text-sm">{title}</h4>
        </div>
        <span className="text-xs text-slate-600">
          Completed {new Date(proof.completedAt).toLocaleString()} by{" "}
          <strong>{proof.completedByDriverName}</strong>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div className="bg-white rounded-lg p-3 border border-slate-200 space-y-1.5">
          <p className="font-semibold text-slate-700 uppercase tracking-wider text-[10px]">
            Operational Verification Checklist
          </p>
          <ul className="space-y-1 text-slate-700">
            <li>
              {proof.checklist.unitLevelAndChocked ? "✓" : "✗"} Unit levelled,
              stabilised & wheel chocked
            </li>
            <li>
              {proof.checklist.powerConnectedAndTested ? "✓" : "✗"} Mains/gen
              power connected & compressor running
            </li>
            <li>
              {proof.checklist.temperatureVerified ? "✓" : "✗"} Thermostat set &
              pull-down verified ({proof.actualTemperatureReading})
            </li>
            <li>
              {proof.checklist.cleanAndUndamaged ? "✓" : "✗"} Interior/exterior
              clean & undamaged inspection
            </li>
            <li>
              {proof.checklist.keysAndLocksHandedOver ? "✓" : "✗"} Hitch lock,
              clamp & door keys verified
            </li>
          </ul>
          {proof.driverNotes && (
            <p className="pt-1 text-slate-600 italic border-t border-slate-100">
              Driver Note: &ldquo;{proof.driverNotes}&rdquo;
            </p>
          )}
        </div>

        <div className="bg-white rounded-lg p-3 border border-slate-200 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-700 uppercase tracking-wider text-[10px] flex items-center gap-1">
              <FileSignature className="w-3.5 h-3.5 text-[#12458D]" />
              Customer Sign-Off
            </span>
            <span className="text-xs font-semibold text-slate-900">
              Signed by: {proof.signeeName}
            </span>
          </div>
          {proof.signatureDataUrl && (
            <div className="my-2 border border-slate-100 rounded bg-slate-50 p-1.5 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={proof.signatureDataUrl}
                alt={`Signature of ${proof.signeeName}`}
                className="max-h-20 object-contain"
              />
            </div>
          )}
        </div>
      </div>

      {proof.photos && proof.photos.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <Camera className="w-3.5 h-3.5 text-[#12458D]" />
            Photographic Evidence ({proof.photos.length})
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {proof.photos.map((ph) => (
              <div
                key={ph.id}
                className="rounded-lg overflow-hidden border border-slate-200 bg-white"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={ph.dataUrl}
                  alt={ph.caption}
                  className="w-full h-28 object-cover"
                />
                <div className="p-1.5 text-[11px] text-slate-600 truncate">
                  {ph.caption}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function BookingDetailModal({
  booking,
  onClose,
}: BookingDetailModalProps) {
  const {
    bookings,
    units,
    blockouts,
    currentUser,
    vatRate,
    saveBooking,
    resendBookingEmail,
  } = useFrostByte();
  const [resendingKey, setResendingKey] = useState<EmailTemplateKey | null>(
    null
  );
  const [resendFeedback, setResendFeedback] = useState<{
    key: EmailTemplateKey;
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [savingControlKey, setSavingControlKey] = useState<
    keyof BookingEmailControls | null
  >(null);

  useEffect(() => {
    if (!booking) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [booking, onClose]);

  if (!booking) return null;

  const liveBooking =
    bookings.find((b) => b.id === booking.id) || booking;
  const netBeforeVat = Math.max(
    0,
    liveBooking.subtotalHire -
      (liveBooking.discountAmount || 0) -
      (liveBooking.adminDiscountAdjustment || 0) +
      liveBooking.addonsTotal +
      liveBooking.deliveryFeeTotal
  );
  const { vatAmount: displayVatAmount, totalPrice: displayTotalPrice } =
    calculateVatForNet(netBeforeVat, vatRate);
  const w3wNormalized = liveBooking.deliveryWhat3Words
    ? normalizeWhat3Words(liveBooking.deliveryWhat3Words)
    : null;
  const isStaff = hasAdminAccess(currentUser);

  const emailControls: BookingEmailControls = {
    ...DEFAULT_BOOKING_EMAIL_CONTROLS,
    ...(liveBooking.emailControls || {}),
  };

  const handleToggleEmailControl = async (
    controlKey: keyof BookingEmailControls,
    label: string
  ) => {
    const nextValue = !emailControls[controlKey];
    const nextControls: BookingEmailControls = {
      ...emailControls,
      [controlKey]: nextValue,
    };
    setSavingControlKey(controlKey);
    try {
      await saveBooking(
        {
          ...liveBooking,
          emailControls: nextControls,
        },
        `Email control "${label}" ${nextValue ? "enabled" : "disabled"}`
      );
    } finally {
      setSavingControlKey(null);
    }
  };

  const handleResendEmail = async (
    templateKey: EmailTemplateKey,
    label: string
  ) => {
    setResendingKey(templateKey);
    setResendFeedback(null);
    try {
      await resendBookingEmail(liveBooking.id, templateKey);
      setResendFeedback({
        key: templateKey,
        type: "success",
        message: `${label} queued for delivery.`,
      });
    } catch (err) {
      setResendFeedback({
        key: templateKey,
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : `Failed to queue ${label}.`,
      });
    } finally {
      setResendingKey(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-[#12458D] text-white px-6 py-4 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="text-xs uppercase tracking-wider font-bold bg-white/15 px-2.5 py-0.5 rounded">
                {booking.bookingReference}
              </span>
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-sky-400 text-slate-950">
                {booking.status}
              </span>
            </div>
            <h3 className="text-lg font-bold mt-1">
              {booking.eventName || "Refrigerated Trailer Hire Booking"}
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Dates & Units Summary Banner */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div className="flex items-start gap-3">
              <Calendar className="w-5 h-5 text-[#12458D] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500 font-medium">
                  Hire Schedule ({booking.hireDays} Days)
                </p>
                <p className="text-sm font-bold text-slate-900">
                  Drop Off: {booking.dropOffDate}
                </p>
                <p className="text-sm font-bold text-slate-900">
                  Collection: {booking.pickUpDate}
                </p>
                {booking.eventDate && (
                  <p className="text-xs text-slate-600 mt-0.5">
                    Event Date: {booking.eventDate}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#12458D] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500 font-medium">
                  Delivery Location
                </p>
                <p className="text-sm font-semibold text-slate-900">
                  {booking.deliveryAddress.street1}
                  {booking.deliveryAddress.street2
                    ? `, ${booking.deliveryAddress.street2}`
                    : ""}
                </p>
                <p className="text-xs text-slate-600">
                  {booking.deliveryAddress.city},{" "}
                  {booking.deliveryAddress.county},{" "}
                  <strong className="text-slate-900">
                    {booking.deliveryAddress.postCode}
                  </strong>
                </p>
                {w3wNormalized && (
                  <a
                    href={`https://what3words.com/${w3wNormalized}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 mt-1 text-xs font-semibold text-red-600 hover:underline"
                  >
                    <span>{`///${w3wNormalized}`}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Truck className="w-5 h-5 text-[#12458D] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-slate-500 font-medium">
                  Driver Allocation
                </p>
                {liveBooking.trailers.length > 1 ? (
                  <div className="space-y-1 mt-0.5">
                    {liveBooking.trailers.map((tr, idx) => {
                      const delDriver =
                        tr.deliveryDriverName ||
                        liveBooking.deliveryDriverName ||
                        "Awaiting driver dispatch";
                      const colDriver =
                        tr.collectionDriverName ||
                        liveBooking.collectionDriverName ||
                        tr.deliveryDriverName ||
                        liveBooking.deliveryDriverName ||
                        "Awaiting driver dispatch";
                      return (
                        <div key={tr.itemId} className="text-[11px] text-slate-800">
                          <span className="font-bold text-slate-900">
                            {tr.allocatedUnitCode
                              ? `#${tr.allocatedUnitCode}`
                              : `Trailer ${idx + 1}`}
                            :
                          </span>{" "}
                          Del: {delDriver} · Col: {colDriver}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <>
                    <p className="text-xs text-slate-800">
                      <strong>Delivery:</strong>{" "}
                      {liveBooking.deliveryDriverName || "Awaiting driver dispatch"}
                    </p>
                    <p className="text-xs text-slate-800 mt-0.5">
                      <strong>Collection:</strong>{" "}
                      {liveBooking.collectionDriverName ||
                        liveBooking.deliveryDriverName ||
                        "Awaiting driver dispatch"}
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Customer, Invoice & On-Site Contact Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-xl border border-slate-200 space-y-1.5">
              <p className="font-bold text-slate-900 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#12458D]" />
                Primary Customer
              </p>
              <p className="font-semibold text-slate-800 text-sm">
                {booking.customerFirstName} {booking.customerLastName}
              </p>
              <p className="text-slate-600">{booking.customerPhone}</p>
              <p className="text-slate-600">{booking.customerEmail}</p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 space-y-1.5">
              <p className="font-bold text-slate-900 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-[#12458D]" />
                Invoice Details
              </p>
              {booking.companyName && (
                <p className="font-semibold text-slate-800">
                  {booking.companyName}
                </p>
              )}
              <p className="text-slate-600">
                {booking.invoiceAddress.street1}
                {booking.invoiceAddress.street2
                  ? `, ${booking.invoiceAddress.street2}`
                  : ""}
              </p>
              <p className="text-slate-600">
                {booking.invoiceAddress.city}, {booking.invoiceAddress.county}{" "}
                {booking.invoiceAddress.postCode}
              </p>
              {(booking.invoiceEmail || booking.invoicePhone) && (
                <p className="text-slate-500">
                  {booking.invoicePhone} • {booking.invoiceEmail}
                </p>
              )}
            </div>

            <div className="p-4 rounded-xl border border-slate-200 space-y-1.5">
              <p className="font-bold text-slate-900 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#12458D]" />
                On-Site Delivery Contact
              </p>
              <p className="font-semibold text-slate-800 text-sm">
                {booking.deliveryContactFirstName}{" "}
                {booking.deliveryContactLastName}
              </p>
              <p className="text-slate-600">{booking.deliveryContactPhone}</p>
              {booking.deliveryContactEmail && (
                <p className="text-slate-600">{booking.deliveryContactEmail}</p>
              )}
            </div>
          </div>

          {/* Booked Trailers & Allocated Units */}
          <div className="space-y-2.5">
            <h4 className="text-sm font-bold text-slate-900">
              Booked Trailers & Physical Fleet Allocation
            </h4>
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                    <th className="py-2.5 px-4 font-semibold">
                      Trailer Category
                    </th>
                    <th className="py-2.5 px-4 font-semibold">
                      Product Storage Temp
                    </th>
                    <th className="py-2.5 px-4 font-semibold">
                      Allocated Physical Unit
                    </th>
                    {liveBooking.trailers.length > 1 && (
                      <th className="py-2.5 px-4 font-semibold">
                        Drivers (Del / Col)
                      </th>
                    )}
                    <th className="py-2.5 px-4 font-semibold text-right">
                      Hire Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {liveBooking.trailers.map((tr) => {
                    const claimedByOthers = liveBooking.trailers
                      .filter(
                        (other) =>
                          other.itemId !== tr.itemId && other.allocatedUnitId
                      )
                      .map((other) => other.allocatedUnitId as string);
                    const availableUnits = getAvailableUnitsForCategory(
                      tr.categoryId,
                      liveBooking.dropOffDate,
                      liveBooking.pickUpDate,
                      units,
                      bookings,
                      blockouts,
                      liveBooking.id,
                      claimedByOthers
                    );
                    const currentUnit = tr.allocatedUnitId
                      ? units.find((u) => u.id === tr.allocatedUnitId)
                      : undefined;
                    const unitOptions =
                      currentUnit &&
                      !availableUnits.some((u) => u.id === currentUnit.id)
                        ? [currentUnit, ...availableUnits]
                        : availableUnits;
                    const delDriver =
                      tr.deliveryDriverName ||
                      liveBooking.deliveryDriverName ||
                      "Awaiting dispatch";
                    const colDriver =
                      tr.collectionDriverName ||
                      liveBooking.collectionDriverName ||
                      tr.deliveryDriverName ||
                      liveBooking.deliveryDriverName ||
                      "Awaiting dispatch";

                    return (
                      <tr key={tr.itemId} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-semibold text-slate-900">
                          {tr.categoryName}
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 text-[#12458D] border border-sky-200 font-medium">
                            <ThermometerSnowflake className="w-3.5 h-3.5" />
                            {normalizeStorageTemperature(tr.storageTemperature)}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          {isStaff ? (
                            <select
                              value={tr.allocatedUnitId || ""}
                              onChange={async (e) => {
                                const nextUnitId = e.target.value || null;
                                const nextUnit = nextUnitId
                                  ? units.find((u) => u.id === nextUnitId)
                                  : null;
                                const nextUnitCode = nextUnit
                                  ? nextUnit.unitCode
                                  : null;
                                const prevLabel = tr.allocatedUnitCode
                                  ? `#${tr.allocatedUnitCode}`
                                  : "Unassigned";
                                const nextLabel = nextUnitCode
                                  ? `#${nextUnitCode}`
                                  : "Unassigned";
                                if (prevLabel === nextLabel) return;
                                const updatedTrailers =
                                  liveBooking.trailers.map((item) =>
                                    item.itemId === tr.itemId
                                      ? {
                                          ...item,
                                          allocatedUnitId: nextUnitId,
                                          allocatedUnitCode: nextUnitCode,
                                        }
                                      : item
                                  );
                                await saveBooking(
                                  {
                                    ...liveBooking,
                                    trailers: updatedTrailers,
                                  },
                                  `Reallocated ${tr.categoryName} from ${prevLabel} to ${nextLabel}`
                                );
                              }}
                              aria-label={`Allocated unit for ${tr.categoryName}`}
                              className="px-2 py-1 rounded border border-slate-300 bg-white text-xs font-semibold text-slate-900"
                            >
                              <option value="">Unassigned</option>
                              {tr.allocatedUnitId && !currentUnit && (
                                <option value={tr.allocatedUnitId}>
                                  Unit #{tr.allocatedUnitCode || tr.allocatedUnitId}
                                </option>
                              )}
                              {unitOptions.map((u) => (
                                <option key={u.id} value={u.id}>
                                  Unit #{u.unitCode} ({u.name})
                                </option>
                              ))}
                            </select>
                          ) : tr.allocatedUnitCode ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded font-bold bg-slate-900 text-white">
                              Unit #{tr.allocatedUnitCode}
                            </span>
                          ) : (
                            <span className="text-amber-700 font-medium">
                              Unassigned
                            </span>
                          )}
                        </td>
                        {liveBooking.trailers.length > 1 && (
                          <td className="py-3 px-4 text-[11px] text-slate-700">
                            <div>
                              <span className="font-semibold text-slate-900">
                                Del:
                              </span>{" "}
                              {delDriver}
                            </div>
                            <div>
                              <span className="font-semibold text-slate-900">
                                Col:
                              </span>{" "}
                              {colDriver}
                            </div>
                          </td>
                        )}
                        <td className="py-3 px-4 text-right font-semibold text-slate-900">
                          £{tr.lineTotal.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Site Assessment & Pricing Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-xl border border-slate-200 p-4 space-y-2 text-xs">
              <h4 className="font-bold text-slate-900 text-sm">
                Site Location & Positioning Details
              </h4>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="bg-slate-50 p-2.5 rounded-lg">
                  <span className="text-slate-500 block">Site Access</span>
                  <strong className="text-slate-900">
                    {booking.locationAccess}
                  </strong>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-lg">
                  <span className="text-slate-500 block">Surface Type</span>
                  <strong className="text-slate-900">
                    {booking.surfaceType}
                  </strong>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-lg">
                  <span className="text-slate-500 block">Surface Level</span>
                  <strong className="text-slate-900">
                    {booking.surfaceLevel}
                  </strong>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-lg">
                  <span className="text-slate-500 block">
                    On-Site Assistance
                  </span>
                  <strong className="text-slate-900">
                    {booking.assistanceAvailable}
                  </strong>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-lg col-span-2">
                  <span className="text-slate-500 block">what3words</span>
                  {w3wNormalized ? (
                    <a
                      href={`https://what3words.com/${w3wNormalized}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-red-600 hover:underline mt-0.5"
                    >
                      <span>{`///${w3wNormalized}`}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <strong className="text-slate-500 font-medium">
                      Not provided
                    </strong>
                  )}
                </div>
              </div>
              {booking.additionalComments && (
                <div className="pt-2">
                  <span className="text-slate-500 font-medium block">
                    Additional Comments / Special Requests:
                  </span>
                  <p className="text-slate-800 bg-amber-50/60 border border-amber-200/80 rounded-lg p-2.5 mt-1">
                    {booking.additionalComments}
                  </p>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
              <h4 className="font-bold text-slate-900 text-sm">
                Financial Summary
              </h4>
              <div className="space-y-1.5 pt-1">
                <div className="flex justify-between text-slate-600">
                  <span>
                    Base Trailer Hire ({booking.hireDays}{" "}
                    {booking.hireDays === 1 ? "night" : "nights"})
                  </span>
                  <span>£{booking.subtotalHire.toFixed(2)}</span>
                </div>
                {(liveBooking.premiumSurchargeTotal ?? 0) > 0 && (
                  <div className="flex justify-between text-amber-700 font-medium">
                    <span>Peak / Premium Date Surcharge</span>
                    <span>
                      +£{(liveBooking.premiumSurchargeTotal ?? 0).toFixed(2)}
                    </span>
                  </div>
                )}
                {booking.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>Multi-Day Tiered Discount</span>
                    <span>-£{booking.discountAmount.toFixed(2)}</span>
                  </div>
                )}
                {(booking.adminDiscountAdjustment ?? 0) > 0 && (
                  <div className="flex justify-between text-emerald-700 font-medium">
                    <span>
                      Admin Phone Adjustment
                      {booking.priceOverrideNote
                        ? ` (${booking.priceOverrideNote})`
                        : ""}
                    </span>
                    <span>
                      -£{(booking.adminDiscountAdjustment ?? 0).toFixed(2)}
                    </span>
                  </div>
                )}
                {booking.selectedAddons.map((ad) => (
                  <div
                    key={ad.addonId}
                    className="flex justify-between text-slate-600"
                  >
                    <span>Add-on: {ad.name}</span>
                    <span>£{ad.total.toFixed(2)}</span>
                  </div>
                ))}
                <div className="flex justify-between text-slate-600">
                  <span>Delivery &amp; Collection Logistics</span>
                  <span>£{booking.deliveryFeeTotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-600 border-t border-slate-200 pt-1.5">
                  <span>VAT ({vatRate}%)</span>
                  <span>£{displayVatAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-base font-bold text-slate-900 border-t border-slate-300 pt-2">
                  <span>Total (inc. VAT)</span>
                  <span className="text-[#12458D]">
                    £{displayTotalPrice.toFixed(2)}
                  </span>
                </div>
                {(booking.depositAmount ?? booking.depositTotal ?? 0) > 0 && (
                  <div className="flex justify-between items-center pt-1.5 border-t border-slate-200">
                    <span className="text-slate-600 font-semibold">
                      Non-Refundable Booking Deposit (£
                      {(
                        booking.depositAmount ??
                        booking.depositTotal ??
                        0
                      ).toFixed(2)}
                      {" · subject to 20% VAT"})
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                        liveBooking.depositPaid
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {liveBooking.depositPaid
                        ? `Paid (${liveBooking.depositPaymentMethod || "Card"})`
                        : "Unpaid"}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center pt-1.5 border-t border-slate-200">
                  <span className="text-slate-600 font-semibold flex items-center gap-1">
                    <CreditCard className="w-3.5 h-3.5 text-[#12458D]" />
                    Payment Status
                  </span>
                  {isStaff ? (
                    <select
                      value={liveBooking.paymentStatus || (liveBooking.depositPaid ? "deposit_paid" : "unpaid")}
                      onChange={(e) => {
                        const nextPay = e.target.value as PaymentStatus;
                        saveBooking({
                          ...liveBooking,
                          paymentStatus: nextPay,
                          depositPaid:
                            nextPay === "deposit_paid" || nextPay === "invoice_paid"
                              ? true
                              : liveBooking.depositPaid,
                        });
                      }}
                      className="px-2 py-1 rounded border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                    >
                      <option value="unpaid">Unpaid</option>
                      <option value="deposit_paid">Deposit Paid</option>
                      <option value="invoice_sent">Invoice Sent</option>
                      <option value="invoice_paid">Invoice Paid</option>
                    </select>
                  ) : (
                    <span className="px-2 py-0.5 rounded font-bold text-[11px] bg-slate-200 text-slate-800 capitalize">
                      {(liveBooking.paymentStatus || (liveBooking.depositPaid ? "deposit_paid" : "unpaid")).replace("_", " ")}
                    </span>
                  )}
                </div>
                {booking.createdByAdmin && (
                  <div className="flex justify-between items-center">
                    <span className="text-slate-600 font-semibold">
                      Delivery Questionnaire
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-bold text-[11px] ${
                        booking.questionnaireCompleted
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {booking.questionnaireCompleted ? "Completed" : "Pending"}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Proof of Delivery & Proof of Collection */}
          {booking.deliveryProof && (
            <ProofCard
              title="Proof of Delivery (POD) — Customer Handover"
              proof={booking.deliveryProof}
            />
          )}

          {booking.collectionProof && (
            <ProofCard
              title="Proof of Collection (POC) — Off-Hire Sign-Off"
              proof={booking.collectionProof}
            />
          )}

          {/* Email Notifications & Controls (Admin/Staff Only) */}
          {isStaff && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#12458D]" />
                  Email Notifications &amp; Controls
                </h4>
                <span className="text-[11px] text-slate-500">
                  Recipient: <strong>{liveBooking.customerEmail}</strong>
                </span>
              </div>

              {resendFeedback && (
                <div
                  className={`p-2.5 rounded-lg border text-xs font-medium flex items-center gap-2 ${
                    resendFeedback.type === "success"
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-red-50 border-red-200 text-red-800"
                  }`}
                >
                  {resendFeedback.type === "success" ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{resendFeedback.message}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                {(
                  [
                    {
                      controlKey: "sendAccountWelcomeEmail",
                      templateKey: "account_welcome_sso",
                      label: "Account Welcome & SSO Link",
                      description:
                        "Passwordless sign-in link for new customer accounts",
                    },
                    {
                      controlKey: "sendNewBookingEmail",
                      templateKey: "new_booking",
                      label: "New Booking Confirmation",
                      description:
                        "Booking reference, dates, and hire summary",
                    },
                    {
                      controlKey: "sendCompleteFormEmail",
                      templateKey: "complete_booking_form",
                      label: "Complete Booking Form",
                      description:
                        "Deposit payment and delivery questionnaire prompt",
                    },
                    {
                      controlKey: "sendCompletionReviewEmail",
                      templateKey: "booking_completed_review",
                      label: "Booking Completed & Review",
                      description:
                        "Post-hire thank you and Google review request",
                    },
                  ] as {
                    controlKey: keyof BookingEmailControls;
                    templateKey: EmailTemplateKey;
                    label: string;
                    description: string;
                  }[]
                ).map((item) => {
                  const enabled = emailControls[item.controlKey];
                  const isResending = resendingKey === item.templateKey;
                  const isSavingControl = savingControlKey === item.controlKey;
                  return (
                    <div
                      key={item.templateKey}
                      className="bg-white rounded-lg border border-slate-200 p-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">
                          {item.label}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {item.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={enabled}
                          disabled={isSavingControl}
                          onClick={() =>
                            handleToggleEmailControl(
                              item.controlKey,
                              item.label
                            )
                          }
                          title={
                            enabled
                              ? "Enabled — click to disable"
                              : "Disabled — click to enable"
                          }
                          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                            enabled ? "bg-[#12458D]" : "bg-slate-300"
                          } ${isSavingControl ? "opacity-60" : ""}`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                              enabled ? "translate-x-4" : "translate-x-1"
                            }`}
                          />
                        </button>
                        <button
                          type="button"
                          disabled={resendingKey !== null}
                          onClick={() =>
                            handleResendEmail(item.templateKey, item.label)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-slate-50 hover:bg-sky-50 hover:border-[#12458D] hover:text-[#12458D] text-[11px] font-semibold text-slate-700 disabled:opacity-50 transition"
                        >
                          {isResending ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Send className="w-3 h-3" />
                          )}
                          {isResending ? "Sending..." : "Send Now / Re-send"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Email Delivery Log */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-700">
                  Email Delivery Log ({liveBooking.emailLogs?.length ?? 0})
                </p>
                {liveBooking.emailLogs && liveBooking.emailLogs.length > 0 ? (
                  <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100 text-slate-700 border-b border-slate-200">
                          <th className="py-2 px-3 font-semibold">Template</th>
                          <th className="py-2 px-3 font-semibold">To</th>
                          <th className="py-2 px-3 font-semibold">Status</th>
                          <th className="py-2 px-3 font-semibold">Timestamp</th>
                          <th className="py-2 px-3 font-semibold">
                            Triggered By
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {[...liveBooking.emailLogs].reverse().map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50">
                            <td className="py-2 px-3 font-mono text-[11px] font-semibold text-slate-900">
                              {log.templateKey}
                            </td>
                            <td className="py-2 px-3 text-slate-600">
                              {log.to}
                            </td>
                            <td className="py-2 px-3">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  log.status === "queued"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : log.status === "failed"
                                    ? "bg-red-100 text-red-800"
                                    : "bg-slate-200 text-slate-700"
                                }`}
                              >
                                {log.status}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-slate-500 text-[11px]">
                              {new Date(log.sentAt).toLocaleString()}
                            </td>
                            <td className="py-2 px-3 text-slate-500 text-[11px]">
                              {log.triggeredBy}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 bg-white rounded-lg border border-slate-200 px-3 py-2">
                    No email delivery events recorded for this booking yet.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Booking Audit Trail */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <History className="w-4 h-4 text-[#12458D]" />
              Booking Audit Trail ({liveBooking.auditLogs?.length ?? 0})
            </h4>
            {liveBooking.auditLogs && liveBooking.auditLogs.length > 0 ? (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {[...liveBooking.auditLogs].reverse().map((entry) => (
                  <div
                    key={entry.id}
                    className="bg-white rounded-lg border border-slate-200 px-3 py-2 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">
                        {entry.action}
                      </span>
                      {entry.note && (
                        <span className="text-slate-500 ml-2">
                          ({entry.note})
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 shrink-0">
                      {entry.actor} ·{" "}
                      {new Date(entry.timestamp).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Created {new Date(liveBooking.createdAt).toLocaleString()} ·
                Future status, payment, and unit-allocation updates will appear
                here.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
