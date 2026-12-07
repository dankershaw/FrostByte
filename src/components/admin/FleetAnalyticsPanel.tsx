"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useFrostByte } from "@/context/FrostByteContext";
import { calculateFleetStats } from "@/lib/availability";
import {
  Activity,
  CalendarCheck,
  PoundSterling,
  Truck,
  ShieldCheck,
  RotateCcw,
} from "lucide-react";

function StatCard({
  title,
  value,
  sublabel,
  icon: Icon,
  accentClass = "text-[#12458D] bg-sky-50",
}: {
  title: string;
  value: string;
  sublabel?: string;
  icon: React.ElementType;
  accentClass?: string;
}) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {title}
        </span>
        <div className={`p-2 rounded-lg ${accentClass}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
      <div className="text-2xl font-bold text-slate-900 mt-2">{value}</div>
      {sublabel && (
        <div className="text-xs text-slate-500 mt-1">{sublabel}</div>
      )}
    </div>
  );
}

export function FleetAnalyticsPanel() {
  const { units, bookings } = useFrostByte();
  const [rangeOption, setRangeOption] = useState<"7" | "30" | "90" | "past30">(
    "30"
  );
  const [dateWindow, setDateWindow] = useState({
    startDate: "2026-01-01",
    endDate: "2026-01-31",
  });

  useEffect(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = new Date(today);
    const end = new Date(today);

    if (rangeOption === "past30") {
      start.setDate(today.getDate() - 30);
    } else {
      end.setDate(today.getDate() + parseInt(rangeOption, 10));
    }

    const fmt = (d: Date) => {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${day}`;
    };

    setDateWindow({ startDate: fmt(start), endDate: fmt(end) });
  }, [rangeOption]);

  const stats = useMemo(
    () =>
      calculateFleetStats(
        units,
        bookings,
        dateWindow.startDate,
        dateWindow.endDate
      ),
    [units, bookings, dateWindow.startDate, dateWindow.endDate]
  );

  return (
    <div className="space-y-6">
      {/* Header + Timeframe Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Fleet Analytics & Utilization
          </h2>
          <p className="text-sm text-slate-500">
            Window: {stats.startDate} to {stats.endDate} ({stats.windowNights}{" "}
            nights)
          </p>
        </div>
        <select
          value={rangeOption}
          onChange={(e) =>
            setRangeOption(e.target.value as "7" | "30" | "90" | "past30")
          }
          className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#12458D]"
        >
          <option value="7">Next 7 days</option>
          <option value="30">Next 30 days</option>
          <option value="90">Next 90 days</option>
          <option value="past30">Past 30 days</option>
        </select>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Projected Rental Revenue"
          value={`£${stats.totalRentalRevenue.toLocaleString("en-GB", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`}
          sublabel="Pro-rated across active window"
          icon={PoundSterling}
          accentClass="text-emerald-700 bg-emerald-50"
        />
        <StatCard
          title="Fleet Utilization"
          value={`${stats.fleetUtilizationPct.toFixed(1)}%`}
          sublabel="Average across active units"
          icon={Activity}
          accentClass="text-[#12458D] bg-sky-50"
        />
        <StatCard
          title="Active Bookings"
          value={String(stats.activeBookings)}
          sublabel={`${stats.cancelledBookings} cancelled in window`}
          icon={CalendarCheck}
          accentClass="text-indigo-700 bg-indigo-50"
        />
        <StatCard
          title="Active Fleet Size"
          value={String(stats.fleetSize)}
          sublabel="Non-archived units"
          icon={Truck}
          accentClass="text-amber-700 bg-amber-50"
        />
      </div>

      {/* Utilization Bar Chart + Deposit Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 mb-4">
            Per-Unit Utilization (%)
          </h3>
          {stats.perUnit.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              No active trailer units found.
            </p>
          ) : (
            <div className="space-y-3">
              {stats.perUnit.map((u) => (
                <div key={u.unitId} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      {u.unitCode}{" "}
                      <span className="font-normal text-slate-500">
                        — {u.unitName}
                      </span>
                    </span>
                    <span className="font-bold text-slate-900">
                      {u.utilizationPct.toFixed(1)}% ({u.bookedNights}/
                      {u.windowNights}n)
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#12458D] transition-all duration-300"
                      style={{ width: `${Math.min(100, u.utilizationPct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-5">
          <h3 className="text-sm font-bold text-slate-900">
            Security Deposits
          </h3>
          <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-emerald-700">
                Captured in Window
              </div>
              <div className="text-xl font-bold text-emerald-900 mt-0.5">
                £{stats.totalDepositsCaptured.toFixed(2)}
              </div>
            </div>
            <ShieldCheck className="w-6 h-6 text-emerald-600" />
          </div>
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-slate-600">
                Refunded (Cancelled)
              </div>
              <div className="text-xl font-bold text-slate-900 mt-0.5">
                £{stats.totalDepositsRefunded.toFixed(2)}
              </div>
            </div>
            <RotateCcw className="w-6 h-6 text-slate-500" />
          </div>
        </div>
      </div>

      {/* Per-Trailer Breakdown Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">
            Per-Unit Financial & Utilization Breakdown
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Unit</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3 text-right">Booked Nights</th>
                <th className="px-5 py-3 text-right">Utilization</th>
                <th className="px-5 py-3 text-right">Rental Revenue</th>
                <th className="px-5 py-3 text-right">Deposits Captured</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {stats.perUnit.map((u) => (
                <tr key={u.unitId} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-semibold text-slate-900">
                    {u.unitCode}{" "}
                    <span className="font-normal text-slate-500">
                      ({u.unitName})
                    </span>
                  </td>
                  <td className="px-5 py-3 text-slate-600">{u.categoryName}</td>
                  <td className="px-5 py-3 text-right text-slate-700">
                    {u.bookedNights} / {u.windowNights}
                  </td>
                  <td className="px-5 py-3 text-right font-semibold text-[#12458D]">
                    {u.utilizationPct.toFixed(1)}%
                  </td>
                  <td className="px-5 py-3 text-right font-semibold text-slate-900">
                    £{u.rentalRevenue.toFixed(2)}
                  </td>
                  <td className="px-5 py-3 text-right text-slate-700">
                    £{u.depositsCaptured.toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
