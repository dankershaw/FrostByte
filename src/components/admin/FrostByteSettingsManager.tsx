"use client";

import React, { useMemo, useState } from "react";
import { useFrostByte } from "@/context/FrostByteContext";
import { CountyRule, PremiumDate } from "@/types";
import {
  CalendarRange,
  CheckCircle2,
  MapPin,
  Plus,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";

export type SettingsManagerSection = "all" | "surcharges" | "coverage";

interface FrostByteSettingsManagerProps {
  section?: SettingsManagerSection;
}

export function FrostByteSettingsManager({
  section = "all",
}: FrostByteSettingsManagerProps = {}) {
  const {
    premiumDates,
    counties,
    savePremiumDate,
    deletePremiumDate,
    saveCounty,
    deleteCounty,
  } = useFrostByte();

  // Premium Dates Form State
  const [pdName, setPdName] = useState("");
  const [pdStart, setPdStart] = useState("");
  const [pdEnd, setPdEnd] = useState("");
  const [pdPercent, setPdPercent] = useState("20");
  const [pdError, setPdError] = useState("");

  // County Form & Filter State
  const [countyName, setCountyName] = useState("");
  const [countyZone, setCountyZone] = useState("South West");
  const [countyDeliver, setCountyDeliver] = useState(true);
  const [countyError, setCountyError] = useState("");
  const [countySearch, setCountySearch] = useState("");
  const [zoneFilter, setZoneFilter] = useState("ALL");

  const availableZones = useMemo(() => {
    const set = new Set<string>();
    counties.forEach((c) => {
      if (c.zone) set.add(c.zone);
    });
    return Array.from(set).sort();
  }, [counties]);

  const filteredCounties = useMemo(() => {
    const q = countySearch.trim().toLowerCase();
    return counties.filter((c) => {
      if (zoneFilter !== "ALL" && c.zone !== zoneFilter) return false;
      if (
        q &&
        !c.county.toLowerCase().includes(q) &&
        !c.zone.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [counties, countySearch, zoneFilter]);

  const handleAddPremiumDate = async (e: React.FormEvent) => {
    e.preventDefault();
    setPdError("");
    if (!pdName.trim() || !pdStart || !pdEnd) {
      setPdError("Please enter a name, start date, and end date.");
      return;
    }
    if (pdEnd < pdStart) {
      setPdError("End date must be on or after start date.");
      return;
    }
    const pct = Number(pdPercent);
    if (isNaN(pct) || pct < 1 || pct > 200) {
      setPdError("Surcharge percentage must be between 1 and 200.");
      return;
    }
    const item: PremiumDate = {
      id: `prem-${Date.now()}`,
      name: pdName.trim(),
      startDate: pdStart,
      endDate: pdEnd,
      surchargePercent: Math.round(pct),
      createdAt: new Date().toISOString(),
    };
    await savePremiumDate(item);
    setPdName("");
    setPdStart("");
    setPdEnd("");
    setPdPercent("20");
  };

  const handleAddCounty = async (e: React.FormEvent) => {
    e.preventDefault();
    setCountyError("");
    const trimmed = countyName.trim();
    if (!trimmed) {
      setCountyError("Please enter a county name.");
      return;
    }
    if (
      counties.some((c) => c.county.toLowerCase() === trimmed.toLowerCase())
    ) {
      setCountyError("That county is already in the list.");
      return;
    }
    const rule: CountyRule = {
      id: `cnty-${Date.now()}`,
      county: trimmed,
      deliver: countyDeliver,
      zone: countyZone.trim() || "Standard",
    };
    await saveCounty(rule);
    setCountyName("");
  };

  return (
    <div className="space-y-8">
      {/* 1. Premium Dates & Seasonal Surcharges */}
      {(section === "all" || section === "surcharges") && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <CalendarRange className="w-5 h-5 text-[#12458D]" />
                Premium Dates &amp; Peak Surcharges
              </h2>
              <p className="text-sm text-slate-500 mt-0.5">
                Nights falling within these ranges automatically receive a
                percentage surcharge. If ranges overlap, the highest surcharge
                applies.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleAddPremiumDate}
            className="grid grid-cols-1 sm:grid-cols-5 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200"
          >
            <input
              type="text"
              placeholder="Event / Season Name (e.g. Glastonbury)"
              value={pdName}
              onChange={(e) => setPdName(e.target.value)}
              className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
            />
            <input
              type="date"
              value={pdStart}
              onChange={(e) => setPdStart(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
            />
            <input
              type="date"
              value={pdEnd}
              onChange={(e) => setPdEnd(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
            />
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={pdPercent}
                  onChange={(e) => setPdPercent(e.target.value)}
                  className="w-full px-3 py-2 pr-7 rounded-lg border border-slate-200 bg-white text-sm"
                />
                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-semibold">
                  %
                </span>
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-[#12458D] hover:bg-[#0e366f] text-white text-sm font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <Plus className="w-4 h-4" /> Add
              </button>
            </div>
            {pdError && (
              <p className="sm:col-span-5 text-xs text-red-600 font-medium">
                {pdError}
              </p>
            )}
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Name</th>
                  <th className="px-4 py-2.5">Start Date</th>
                  <th className="px-4 py-2.5">End Date</th>
                  <th className="px-4 py-2.5 text-right">Surcharge</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {premiumDates.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-6 text-center text-slate-400"
                    >
                      No premium date ranges configured.
                    </td>
                  </tr>
                ) : (
                  premiumDates.map((pd) => (
                    <tr key={pd.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-semibold text-slate-900">
                        {pd.name}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {pd.startDate}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{pd.endDate}</td>
                      <td className="px-4 py-2.5 text-right">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                          +{pd.surchargePercent}%
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => deletePremiumDate(pd.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                          title="Delete premium date"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. Delivery Counties & Zones */}
      {(section === "all" || section === "coverage") && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-[#12458D]" />
                Delivery Counties &amp; Coverage Zones
              </h2>
              <p className="text-sm text-slate-500 mt-0.5">
                All UK counties are automatically populated. Toggle which
                counties are eligible for trailer delivery in the public booking
                wizard.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                {counties.filter((c) => c.deliver).length} Deliverable
              </span>
              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 font-semibold border border-slate-200">
                {counties.length} Total Counties
              </span>
            </div>
          </div>

          <form
            onSubmit={handleAddCounty}
            className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200"
          >
            <input
              type="text"
              placeholder="Custom county name"
              value={countyName}
              onChange={(e) => setCountyName(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
            />
            <input
              type="text"
              placeholder="Zone (e.g. South West)"
              value={countyZone}
              onChange={(e) => setCountyZone(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
            />
            <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={countyDeliver}
                onChange={(e) => setCountyDeliver(e.target.checked)}
                className="rounded text-[#12458D]"
              />
              Deliverable
            </label>
            <button
              type="submit"
              className="px-3.5 py-2 rounded-lg bg-[#12458D] hover:bg-[#0e366f] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" /> Add County
            </button>
            {countyError && (
              <p className="sm:col-span-4 text-xs text-red-600 font-medium">
                {countyError}
              </p>
            )}
          </form>

          {/* Search & Zone Filter */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={countySearch}
                onChange={(e) => setCountySearch(e.target.value)}
                placeholder="Search counties or zones..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-sm"
              />
            </div>
            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-700"
            >
              <option value="ALL">All Zones ({counties.length})</option>
              {availableZones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto max-h-[520px] overflow-y-auto border border-slate-200 rounded-lg">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200 sticky top-0 z-10">
                <tr>
                  <th className="px-4 py-2.5">County</th>
                  <th className="px-4 py-2.5">Zone</th>
                  <th className="px-4 py-2.5">Delivery Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCounties.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-6 text-center text-slate-400"
                    >
                      No counties match your search.
                    </td>
                  </tr>
                ) : (
                  filteredCounties.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-semibold text-slate-900">
                        {c.county}
                      </td>
                      <td className="px-4 py-2.5 text-slate-600">{c.zone}</td>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            saveCounty({ ...c, deliver: !c.deliver })
                          }
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-colors ${
                            c.deliver
                              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                              : "bg-red-100 text-red-800 hover:bg-red-200"
                          }`}
                        >
                          {c.deliver ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />{" "}
                              Deliverable
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3.5 h-3.5" /> Not Covered
                            </>
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => deleteCounty(c.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                          title="Delete county"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
