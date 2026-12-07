"use client";

import React, { useRef, useState } from "react";
import {
  FrostByteExportPayload,
  useFrostByte,
} from "@/context/FrostByteContext";
import { CountyRule, PremiumDate } from "@/types";
import {
  CalendarRange,
  CheckCircle2,
  Download,
  MapPin,
  Plus,
  Trash2,
  Upload,
  XCircle,
  AlertTriangle,
} from "lucide-react";

export type SettingsManagerSection = "all" | "surcharges" | "coverage" | "data";

interface FridgeBridgeSettingsManagerProps {
  section?: SettingsManagerSection;
}

export function FridgeBridgeSettingsManager({
  section = "all",
}: FridgeBridgeSettingsManagerProps = {}) {
  const {
    premiumDates,
    counties,
    savePremiumDate,
    deletePremiumDate,
    saveCounty,
    deleteCounty,
    exportAllData,
    importAllData,
  } = useFrostByte();

  // Premium Dates Form State
  const [pdName, setPdName] = useState("");
  const [pdStart, setPdStart] = useState("");
  const [pdEnd, setPdEnd] = useState("");
  const [pdPercent, setPdPercent] = useState("20");
  const [pdError, setPdError] = useState("");

  // County Form State
  const [countyName, setCountyName] = useState("");
  const [countyZone, setCountyZone] = useState("South West");
  const [countyDeliver, setCountyDeliver] = useState(true);
  const [countyError, setCountyError] = useState("");

  // Data I/O State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [ioMessage, setIoMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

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

  const handleExport = () => {
    const payload = exportAllData();
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `frostbyte-export-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setIoMessage({
      type: "success",
      text: "Exported full FrostByte dataset to JSON.",
    });
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as FrostByteExportPayload;
      if (!parsed || typeof parsed !== "object" || !parsed.data) {
        throw new Error("Invalid FrostByte/FridgeBridge JSON backup format.");
      }
      await importAllData(parsed);
      setIoMessage({
        type: "success",
        text: `Imported backup (${parsed.data.bookings?.length ?? 0} bookings, ${parsed.data.units?.length ?? 0} units, ${parsed.data.counties?.length ?? 0} counties).`,
      });
    } catch (err) {
      setIoMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to import JSON file.",
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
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
              Premium Dates & Peak Surcharges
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
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#12458D]" />
            Delivery Counties & Coverage Zones
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Control which counties are eligible for trailer delivery in the
            public booking wizard.
          </p>
        </div>

        <form
          onSubmit={handleAddCounty}
          className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200"
        >
          <input
            type="text"
            placeholder="County name (e.g. Cornwall)"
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

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">County</th>
                <th className="px-4 py-2.5">Zone</th>
                <th className="px-4 py-2.5">Delivery Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {counties.map((c) => (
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
                          <CheckCircle2 className="w-3.5 h-3.5" /> Deliverable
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
              ))}
            </tbody>
          </table>
        </div>
      </div>
      )}

      {/* 3. Data Export / Import (JSON Backup & Restore) */}
      {(section === "all" || section === "data") && (
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Data Export & Import (JSON)
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Download a complete snapshot of all FrostByte categories, units,
            bookings, blockouts, users, premium dates, and counties, or restore
            from a JSON backup.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="px-4 py-2.5 rounded-lg bg-[#12458D] hover:bg-[#0e366f] text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" /> Export Full JSON Backup
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold inline-flex items-center gap-2"
          >
            <Upload className="w-4 h-4" /> Import JSON Backup
          </button>
        </div>

        {ioMessage && (
          <div
            className={`p-3 rounded-lg text-sm flex items-center gap-2 ${
              ioMessage.type === "success"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-red-50 text-red-800 border border-red-200"
            }`}
          >
            {ioMessage.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{ioMessage.text}</span>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
