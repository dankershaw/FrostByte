"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFrostByte } from "@/context/FrostByteContext";
import { UnitImage } from "@/types";
import {
  CalendarPlus,
  LayoutDashboard,
  ThermometerSnowflake,
  ShieldCheck,
  ArrowRight,
  Boxes,
  Calendar,
} from "lucide-react";

export default function HomePage() {
  const router = useRouter();
  const { categories, units, users, switchPreviewUser } =
    useFrostByte();

  const availableUnitsCount = units.filter(
    (u) => u.status === "Available"
  ).length;

  const launchAdmin = () => {
    const found = users.find((u) => u.uid === "admin-dan-kershaw");
    if (found) switchPreviewUser(found);
    router.push("/admin");
  };

  return (
    <div className="space-y-16 pb-16">
      {/* Hero Banner */}
      <section className="bg-gradient-to-b from-[#0B2B5B] via-[#12458D] to-[#164e9f] text-white py-14 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-sky-200 text-xs font-semibold">
              <ThermometerSnowflake className="w-4 h-4 text-sky-300" />
              FrostByte • CoolHire Refrigerated Trailer Fleet Management
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Commercial Chiller &amp; Freezer Trailer Hire &amp; Fleet Control.
            </h1>

            <p className="text-sky-100 text-base sm:text-lg max-w-2xl leading-relaxed">
              Book refrigerated trailers online with instant physical unit
              auto-allocation and live date pricing, and manage stock,
              bookings, and schedules in the Admin Suite.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/book"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-extrabold text-sm transition shadow-lg"
              >
                <CalendarPlus className="w-4 h-4" />
                Book a Refrigerated Trailer Online
              </Link>
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-sm transition"
              >
                <LayoutDashboard className="w-4 h-4" />
                Admin Suite
              </Link>
            </div>
          </div>

          {/* Core Interfaces Launchpad */}
          <div className="lg:col-span-5 space-y-3">
            <div className="bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-sky-200">
                  Quick Access
                </span>
                <span className="text-xs font-semibold text-emerald-300 flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  Firebase Live
                </span>
              </div>

              {/* 1. Online Booking Card */}
              <Link
                href="/book"
                className="w-full text-left p-4 rounded-xl bg-white text-slate-900 hover:bg-sky-50 transition shadow-sm flex items-start justify-between gap-3 group"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <CalendarPlus className="w-4 h-4 text-[#12458D]" />
                    <span className="font-extrabold text-sm">
                      1. Online Trailer Booking (/book)
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Check live availability, calculate night-based pricing, and
                    submit trailer hire bookings with instant unit allocation.
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#12458D] shrink-0 mt-1" />
              </Link>

              {/* 2. Admin Interface Card */}
              <button
                type="button"
                onClick={launchAdmin}
                className="w-full text-left p-4 rounded-xl bg-white text-slate-900 hover:bg-sky-50 transition shadow-sm flex items-start justify-between gap-3 group"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <LayoutDashboard className="w-4 h-4 text-[#12458D]" />
                    <span className="font-extrabold text-sm">
                      2. Administrator Suite (/admin)
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Manage fleet stock &amp; bookings, view the Gantt resource
                    timeline &amp; calendar, and configure pricing &amp; coverage.
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#12458D] shrink-0 mt-1" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Fleet Lineup Section (The 7 CoolHire Categories) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#12458D]">
              7 CoolHire Commercial Specifications
            </span>
            <h2 className="text-2xl font-extrabold text-slate-900 mt-1">
              Refrigerated & Freezer Trailer Fleet Lineup
            </h2>
            <p className="text-sm text-slate-600">
              {availableUnitsCount} physical units currently in stock across our
              shelved and un-shelved chiller/freezer fleet (+3/+5°C Food,
              +8/+10°C Wine/Beer, -18/-21°C Frozen).
            </p>
          </div>
          <Link
            href="/book"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#12458D] hover:underline"
          >
            Check Date Availability & Book Online
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {categories.map((cat) => {
            const catUnits = units.filter((u) => u.categoryId === cat.id);
            const catImages = (cat as { images?: UnitImage[] }).images;
            const catPrimaryImage =
              catImages?.find((img) => img.isPrimary) || catImages?.[0];
            const unitWithImage = catUnits.find(
              (u) => u.status !== "Retired" && u.images && u.images.length > 0
            );
            const unitPrimaryImage =
              unitWithImage?.images?.find((img) => img.isPrimary) ||
              unitWithImage?.images?.[0];
            const cardImage = catPrimaryImage || unitPrimaryImage;

            return (
              <div
                key={cat.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between space-y-4 hover:border-[#12458D]/50 transition"
              >
                <div className="space-y-2.5">
                  {cardImage && (
                    <div className="aspect-[16/9] w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={cardImage.dataUrl}
                        alt={cat.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="flex items-start justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-sky-50 text-[#12458D] border border-sky-200 text-xs font-extrabold">
                      {cat.shortCode} • {cat.shelved ? "Shelved" : "Un-shelved"}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                      {catUnits.length} Physical{" "}
                      {catUnits.length === 1 ? "Unit" : "Units"}
                    </span>
                  </div>

                  <h3 className="text-base font-extrabold text-slate-900">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {cat.description}
                  </p>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-1">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Internal Size:</span>
                      <strong className="text-slate-800">
                        {cat.internalDimensions}
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Payload / Volume:</span>
                      <strong className="text-slate-800">
                        {cat.payloadKg}kg ({cat.capacityCubicMeters}m³)
                      </strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Power Supply:</span>
                      <strong className="text-slate-800">13A / 16A 230V</strong>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-slate-500 block">
                      From Daily Rate
                    </span>
                    <span className="text-xl font-extrabold text-[#12458D]">
                      £{cat.dailyRate}
                      <span className="text-xs font-normal text-slate-500">
                        /night + VAT
                      </span>
                    </span>
                    <span className="text-[10px] text-slate-500 block mt-0.5">
                      Wknd £{cat.weekendRate} · 7n £{cat.weeklyRate} · Dep £{cat.depositAmount}
                    </span>
                  </div>

                  <Link
                    href="/book"
                    className="px-4 py-2 rounded-xl bg-[#12458D] hover:bg-[#0e3670] text-white text-xs font-bold transition"
                  >
                    Select & Book
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* End-to-End Workflow Summary */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#12458D] flex items-center justify-center">
              <Boxes className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">
              Automatic Physical Fleet Allocation
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              When a customer selects their Drop-Off and Pick-Up dates, FrostByte
              verifies stock across all physical units and auto-allocates a
              specific trailer ID immediately to prevent double-booking.
            </p>
          </div>

          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#12458D] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">
              Admin Approval &amp; Gantt Scheduling
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Administrators inspect all booking fields, view the Gantt resource
              timeline, create manual maintenance block-outs, and manage fleet
              availability.
            </p>
          </div>

          <div className="space-y-2">
            <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#12458D] flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900">
              Live Pricing &amp; Firestore Sync
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Night-based trailer pricing, weekend and weekly tiers, delivery
              postcodes, and booking records are synced directly in Firestore.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
