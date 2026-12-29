"use client";

import React, { useEffect, useState } from "react";
import { useFrostByte } from "@/context/FrostByteContext";
import {
  calculateBookingPricing,
  calculateCategoryNightsPricing,
} from "@/lib/availability";
import { Calculator, X } from "lucide-react";

export function LivePricingSimulatorPanel() {
  const { categories, premiumDates } = useFrostByte();

  const [previewCategoryId, setPreviewCategoryId] = useState<string>(
    "cat-event-small-shelved"
  );
  const [previewDropOffDate, setPreviewDropOffDate] =
    useState<string>("2026-12-04");
  const [previewPickUpDate, setPreviewPickUpDate] =
    useState<string>("2026-12-07");

  const previewCat =
    categories.find((c) => c.id === previewCategoryId) || categories[0];

  const previewCalc = previewCat
    ? calculateCategoryNightsPricing(
        previewCat,
        previewDropOffDate,
        previewPickUpDate,
        premiumDates
      )
    : null;

  const bookingPricing = previewCat
    ? calculateBookingPricing(
        [{ categoryId: previewCat.id }],
        [],
        previewDropOffDate,
        previewPickUpDate,
        categories,
        0,
        premiumDates
      )
    : null;

  const previewVat = bookingPricing?.vatAmount ?? 0;
  const previewTotalIncVat = bookingPricing?.totalPrice ?? 0;

  const applyPreset = (startDayOfWeek: number, nights: number) => {
    const base = new Date();
    const diff = (startDayOfWeek - base.getDay() + 7) % 7 || 7;
    base.setDate(base.getDate() + diff);
    const end = new Date(base);
    end.setDate(end.getDate() + nights);
    setPreviewDropOffDate(base.toISOString().split("T")[0]);
    setPreviewPickUpDate(end.toISOString().split("T")[0]);
  };

  if (!previewCat || !previewCalc) {
    return (
      <div className="bg-white rounded-lg border border-slate-200 p-4 text-xs text-slate-500">
        No trailer categories available to simulate.
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg border border-slate-200 shadow-2xs p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Live Pricing Breakdown Simulator
          </h4>
          <p className="text-[11px] text-slate-500">
            Test how any date range is split into Weekly, Weekend, Weekday, and
            Daily nights
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => applyPreset(2, 2)}
            className="px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700"
          >
            Tue–Thu (2n Weekday)
          </button>
          <button
            type="button"
            onClick={() => applyPreset(5, 3)}
            className="px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700"
          >
            Fri–Mon (3n Weekend)
          </button>
          <button
            type="button"
            onClick={() => applyPreset(4, 4)}
            className="px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700"
          >
            Thu–Mon (4n)
          </button>
          <button
            type="button"
            onClick={() => applyPreset(1, 7)}
            className="px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700"
          >
            7-Night Week
          </button>
          <button
            type="button"
            onClick={() => applyPreset(5, 10)}
            className="px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700"
          >
            10-Night (Week + Weekend)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2.5 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Unit Category
            </label>
            <select
              value={previewCat.id}
              onChange={(e) => setPreviewCategoryId(e.target.value)}
              className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.shortCode} — {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Drop-off Date
            </label>
            <input
              type="date"
              value={previewDropOffDate}
              onChange={(e) => {
                const nextDrop = e.target.value;
                setPreviewDropOffDate(nextDrop);
                if (nextDrop > previewPickUpDate) {
                  setPreviewPickUpDate(nextDrop);
                }
              }}
              className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Pick-up Date
            </label>
            <input
              type="date"
              value={previewPickUpDate}
              min={previewDropOffDate}
              onChange={(e) => setPreviewPickUpDate(e.target.value)}
              className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
            />
          </div>
        </div>

        <div className="lg:col-span-8 bg-slate-50 rounded-lg border border-slate-200 p-3.5 text-xs space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-slate-900">
              {previewCalc.nights}{" "}
              {previewCalc.nights === 1 ? "Night" : "Nights"} on Hire{" "}
              <span className="font-normal text-slate-500">
                ({previewDropOffDate} → {previewPickUpDate})
              </span>
            </span>
            <span className="px-2 py-0.5 rounded bg-[#12458D]/10 text-[#12458D] font-bold">
              {previewCalc.breakdownSummary}
            </span>
          </div>

          {/* Segment pills */}
          <div className="flex flex-wrap gap-1.5">
            {previewCalc.segments.map((seg, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white border border-slate-200 text-[11px] font-medium text-slate-800"
              >
                <span className="font-bold text-[#12458D]">{seg.label}</span>
                <span className="text-slate-400">·</span>
                <span className="font-mono font-bold">
                  £{seg.rate.toFixed(2)}
                </span>
              </span>
            ))}
          </div>

          {previewCalc.premiumSurchargeTotal > 0 && (
            <div className="rounded border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[11px] text-amber-900 flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">
                Premium Date Surcharge ({previewCalc.premiumNights.length}{" "}
                {previewCalc.premiumNights.length === 1 ? "night" : "nights"})
              </span>
              <span className="font-mono font-bold">
                +£{previewCalc.premiumSurchargeTotal.toFixed(2)}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-200">
            <div>
              <span className="text-[10px] uppercase text-slate-500 block">
                Net Hire
              </span>
              <span className="font-mono font-bold text-slate-900">
                £{previewCalc.netLineTotal.toFixed(2)}
              </span>
              {previewCalc.savingsVsDaily > 0 && (
                <span className="text-[10px] text-emerald-700 block">
                  Saves £{previewCalc.savingsVsDaily.toFixed(2)} vs daily
                </span>
              )}
            </div>
            <div>
              <span className="text-[10px] uppercase text-slate-500 block">
                Delivery Fee
              </span>
              <span className="font-mono font-bold text-slate-900">
                £{previewCat.deliveryFee.toFixed(2)}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase text-slate-500 block">
                VAT (20%)
              </span>
              <span className="font-mono font-bold text-slate-900">
                £{previewVat.toFixed(2)}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase text-slate-500 block">
                Total (inc. VAT)
              </span>
              <span className="font-mono font-extrabold text-[#12458D]">
                £{previewTotalIncVat.toFixed(2)}
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase text-amber-700 block">
                Deposit (No VAT)
              </span>
              <span className="font-mono font-bold text-amber-800">
                £{previewCat.depositAmount.toFixed(2)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface LivePricingSimulatorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function LivePricingSimulatorModal({
  isOpen,
  onClose,
}: LivePricingSimulatorModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Live Pricing Breakdown Simulator"
    >
      <div
        className="w-full max-w-4xl rounded-2xl bg-slate-50 border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 bg-white border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#12458D]/10 text-[#12458D] flex items-center justify-center">
              <Calculator className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Live Pricing Breakdown Simulator
              </h3>
              <p className="text-[11px] text-slate-500">
                Night-based rate card &amp; VAT breakdown preview
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close simulator"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 max-h-[80vh] overflow-y-auto">
          <LivePricingSimulatorPanel />
        </div>
      </div>
    </div>
  );
}
