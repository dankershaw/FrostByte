"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useFrostByte } from "@/context/FrostByteContext";
import {
  Booking,
  TrailerBlockout,
  TrailerUnit,
  TrailerUnitStatus,
  UnitChillType,
  UnitCustomAttribute,
  UnitDoorLocation,
  UnitDoorSwing,
  UnitImage,
} from "@/types";
import { compressImageToDataUrl, datesOverlap } from "@/lib/availability";
import { BookingDetailModal } from "@/components/BookingDetailModal";
import {
  Archive,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  DoorOpen,
  ImagePlus,
  Layers,
  Lock,
  Plug,
  Plus,
  RotateCcw,
  Ruler,
  Save,
  Snowflake,
  Star,
  Trash2,
  Wrench,
  AlertTriangle,
  Eye,
  XCircle,
} from "lucide-react";

const CHILL_OPTIONS: UnitChillType[] = ["Drinks", "Food", "Frozen"];
const DOOR_LOCATIONS: UnitDoorLocation[] = [
  "Rear",
  "Side (Left)",
  "Side (Right)",
];

function UnitDetailContent() {
  const params = useParams<{ id: string }>();
  const unitId = params?.id;

  const {
    categories,
    units,
    bookings,
    blockouts,
    currentUser,
    saveUnit,
    saveBooking,
    saveBlockout,
    deleteBlockout,
  } = useFrostByte();

  const unit = useMemo(
    () => units.find((u) => u.id === unitId),
    [units, unitId]
  );

  // Editable form state synced from unit
  const [unitCode, setUnitCode] = useState("");
  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [registrationPlate, setRegistrationPlate] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [status, setStatus] = useState<TrailerUnitStatus>("Available");
  const [lastServicedDate, setLastServicedDate] = useState("");
  const [notes, setNotes] = useState("");

  // Unit-level specs
  const [length, setLength] = useState("");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [shelvingAddon, setShelvingAddon] = useState(false);
  const [shelvingNotes, setShelvingNotes] = useState("");
  const [powerCable, setPowerCable] = useState("");
  const [chillTypes, setChillTypes] = useState<UnitChillType[]>([]);
  const [doorLocation, setDoorLocation] = useState<UnitDoorLocation>("Rear");
  const [doorOpensOn, setDoorOpensOn] = useState<UnitDoorSwing>("Right");
  const [customAttributes, setCustomAttributes] = useState<
    UnitCustomAttribute[]
  >([]);
  const [images, setImages] = useState<UnitImage[]>([]);

  // New custom attribute inputs
  const [newAttrLabel, setNewAttrLabel] = useState("");
  const [newAttrValue, setNewAttrValue] = useState("");

  // Image upload state
  const [uploadingImages, setUploadingImages] = useState(false);

  // Maintenance window form state
  const [maintStart, setMaintStart] = useState(() =>
    new Date().toISOString().split("T")[0]
  );
  const [maintEnd, setMaintEnd] = useState(() =>
    new Date(Date.now() + 2 * 86400000).toISOString().split("T")[0]
  );
  const [maintReason, setMaintReason] = useState(
    "Scheduled Maintenance & Fridge Servicing"
  );

  // UI feedback
  const [savedToast, setSavedToast] = useState(false);
  const [showRetireConfirm, setShowRetireConfirm] = useState(false);
  const [retiring, setRetiring] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);

  useEffect(() => {
    if (!unit) return;
    setUnitCode(unit.unitCode || "");
    setName(unit.name || "");
    setCategoryId(unit.categoryId || categories[0]?.id || "");
    setRegistrationPlate(unit.registrationPlate || "");
    setSerialNumber(unit.serialNumber || "");
    setStatus(unit.status || "Available");
    setLastServicedDate(unit.lastServicedDate || "");
    setNotes(unit.notes || "");
    setLength(unit.length || "");
    setWidth(unit.width || "");
    setHeight(unit.height || "");
    setShelvingAddon(Boolean(unit.shelvingAddon));
    setShelvingNotes(unit.shelvingNotes || "");
    setPowerCable(unit.powerCable || "");
    setChillTypes(unit.chillTypes || []);
    setDoorLocation(unit.doorLocation || "Rear");
    setDoorOpensOn(unit.doorOpensOn || "Right");
    setCustomAttributes(unit.customAttributes || []);
    setImages(unit.images || []);
  }, [unit, categories]);

  const unitBookings = useMemo(() => {
    if (!unit) return [];
    return bookings
      .filter((b) => b.trailers.some((t) => t.allocatedUnitId === unit.id))
      .sort((a, b) => b.dropOffDate.localeCompare(a.dropOffDate));
  }, [bookings, unit]);

  const activeOrUpcomingBookings = useMemo(() => {
    const today = new Date().toISOString().split("T")[0];
    return unitBookings.filter(
      (b) =>
        b.status !== "Cancelled" &&
        b.status !== "Completed" &&
        b.pickUpDate >= today
    );
  }, [unitBookings]);

  const retireAffectedBookings = useMemo(() => {
    return unitBookings.filter(
      (b) => b.status !== "Cancelled" && b.status !== "Completed"
    );
  }, [unitBookings]);

  const unitBlockouts = useMemo(() => {
    if (!unit) return [];
    return blockouts
      .filter((bl) => bl.unitId === unit.id)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }, [blockouts, unit]);

  const maintOverlapBookings = useMemo(() => {
    if (!maintStart || !maintEnd) return [];
    return unitBookings.filter(
      (b) =>
        b.status !== "Cancelled" &&
        datesOverlap(maintStart, maintEnd, b.dropOffDate, b.pickUpDate)
    );
  }, [unitBookings, maintStart, maintEnd]);

  const primaryImage = useMemo(() => {
    if (images.length === 0) return undefined;
    return images.find((img) => img.isPrimary) || images[0];
  }, [images]);


  const toggleChillType = (ct: UnitChillType) => {
    setChillTypes((prev) =>
      prev.includes(ct) ? prev.filter((item) => item !== ct) : [...prev, ct]
    );
  };

  const handleAddCustomAttribute = () => {
    if (!newAttrLabel.trim() || !newAttrValue.trim()) return;
    setCustomAttributes((prev) => [
      ...prev,
      {
        id: `attr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: newAttrLabel.trim(),
        value: newAttrValue.trim(),
      },
    ]);
    setNewAttrLabel("");
    setNewAttrValue("");
  };

  const handleRemoveCustomAttribute = (attrId: string) => {
    setCustomAttributes((prev) => prev.filter((a) => a.id !== attrId));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingImages(true);
    try {
      const uploaded: UnitImage[] = [];
      for (let i = 0; i < files.length; i++) {
        const dataUrl = await compressImageToDataUrl(files[i], 900, 0.72);
        uploaded.push({
          id: `img-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          dataUrl,
          isPrimary: images.length === 0 && i === 0,
          uploadedAt: new Date().toISOString(),
        });
      }
      setImages((prev) => {
        const next = [...prev, ...uploaded];
        if (!next.some((img) => img.isPrimary) && next.length > 0) {
          next[0] = { ...next[0], isPrimary: true };
        }
        return next;
      });
    } finally {
      setUploadingImages(false);
      e.target.value = "";
    }
  };

  const handleSetPrimaryImage = (imageId: string) => {
    setImages((prev) =>
      prev.map((img) => ({ ...img, isPrimary: img.id === imageId }))
    );
  };

  const handleRemoveImage = (imageId: string) => {
    setImages((prev) => {
      const next = prev.filter((img) => img.id !== imageId);
      if (next.length > 0 && !next.some((img) => img.isPrimary)) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return next;
    });
  };

  const handleSaveUnit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!unit) return;
    const cat =
      categories.find((c) => c.id === categoryId) ||
      categories.find((c) => c.id === unit.categoryId);

    const updated: TrailerUnit = {
      ...unit,
      unitCode: unitCode.trim().toUpperCase(),
      name: name.trim(),
      categoryId: cat?.id || unit.categoryId,
      categoryName: cat?.name || unit.categoryName,
      registrationPlate: registrationPlate.trim().toUpperCase(),
      serialNumber: serialNumber.trim(),
      status,
      lastServicedDate,
      notes: notes.trim() || undefined,
      length: length.trim() || undefined,
      width: width.trim() || undefined,
      height: height.trim() || undefined,
      shelvingAddon,
      shelvingNotes: shelvingNotes.trim() || undefined,
      powerCable: powerCable.trim() || undefined,
      chillTypes,
      doorLocation,
      doorOpensOn,
      customAttributes,
      images,
    };

    await saveUnit(updated);
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2500);
  };

  const handleAddMaintenanceWindow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unit || !maintStart || !maintEnd) return;
    const block: TrailerBlockout = {
      id: `blockout-${Date.now()}`,
      unitId: unit.id,
      unitCode: unit.unitCode,
      categoryId: unit.categoryId,
      startDate: maintStart,
      endDate: maintEnd < maintStart ? maintStart : maintEnd,
      reason: maintReason.trim() || "Scheduled Maintenance",
      createdBy: currentUser?.email || "admin",
      createdAt: new Date().toISOString(),
    };
    await saveBlockout(block);
    setMaintReason("Scheduled Maintenance & Fridge Servicing");
  };

  const handleRetireUnit = async () => {
    if (!unit) return;
    setRetiring(true);
    try {
      const updatedUnit: TrailerUnit = {
        ...unit,
        status: "Retired",
        archivedAt: new Date().toISOString(),
      };
      await saveUnit(updatedUnit);
      setStatus("Retired");

      for (const bk of retireAffectedBookings) {
        const updatedTrailers = bk.trailers.map((t) =>
          t.allocatedUnitId === unit.id
            ? { ...t, allocatedUnitId: null, allocatedUnitCode: null }
            : t
        );
        await saveBooking(
          {
            ...bk,
            trailers: updatedTrailers,
          },
          `Unit #${unit.unitCode} retired — unit allocation cleared`
        );
      }

      setShowRetireConfirm(false);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    } finally {
      setRetiring(false);
    }
  };

  const handleUnretireUnit = async () => {
    if (!unit) return;
    setRetiring(true);
    try {
      const updatedUnit: TrailerUnit = {
        ...unit,
        status: "Available",
        archivedAt: null,
      };
      await saveUnit(updatedUnit);
      setStatus("Available");
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2500);
    } finally {
      setRetiring(false);
    }
  };

  if (!unit) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
        <div className="bg-white rounded-xl border border-slate-200 p-8 max-w-md w-full text-center space-y-4 shadow-sm">
          <Snowflake className="w-10 h-10 text-sky-500 mx-auto" />
          <h1 className="text-lg font-bold text-slate-900">
            Trailer Unit Not Found
          </h1>
          <p className="text-xs text-slate-500">
            This unit may have been removed or the URL is invalid.
          </p>
          <Link
            href="/admin?tab=fleet"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Fleet Stock
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Top Bar */}
      <header className="bg-slate-950 text-white border-b border-slate-800 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/admin?tab=fleet"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Fleet Stock
            </Link>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/30">
                #{unit.unitCode}
              </span>
              <h1 className="text-sm font-bold text-white truncate max-w-[200px] sm:max-w-none">
                {unit.name}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {savedToast && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                Saved
              </span>
            )}
            {unit.status === "Retired" ? (
              <button
                type="button"
                disabled={retiring}
                onClick={handleUnretireUnit}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 text-xs font-semibold hover:bg-emerald-500/20 disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Unretire Unit
              </button>
            ) : (
              <button
                type="button"
                disabled={retiring}
                onClick={() => setShowRetireConfirm(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-300 text-xs font-semibold hover:bg-amber-500/20 disabled:opacity-50"
              >
                <Archive className="w-3.5 h-3.5" />
                Retire Unit
              </button>
            )}
            <button
              type="button"
              onClick={() => handleSaveUnit()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-sky-500 text-slate-950 text-xs font-bold hover:bg-sky-400"
            >
              <Save className="w-3.5 h-3.5" />
              Save Changes
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Hero Overview Card */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs flex flex-col md:flex-row gap-5 items-start md:items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-xl border border-slate-200 bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
              {primaryImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={primaryImage.dataUrl}
                  alt={unit.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Snowflake className="w-8 h-8 text-slate-400" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-extrabold px-2 py-0.5 rounded bg-slate-900 text-white">
                  #{unit.unitCode}
                </span>
                <span className="px-2 py-0.5 rounded bg-amber-100 border border-amber-300 font-mono text-xs font-bold text-slate-900">
                  {registrationPlate || unit.registrationPlate}
                </span>
                <span className="text-xs font-semibold text-[#12458D]">
                  {categories.find((c) => c.id === categoryId)?.name ||
                    unit.categoryName}
                </span>
              </div>
              <h2 className="text-lg font-bold text-slate-900 mt-1">
                {name || unit.name}
              </h2>
              <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-slate-500">
                <span>
                  {length || "—"} × {width || "—"} × {height || "—"}
                </span>
                <span>•</span>
                <span>
                  Door: {doorLocation} (Opens {doorOpensOn})
                </span>
                <span>•</span>
                <span>
                  {shelvingAddon ? "Shelving Included" : "No Shelving Addon"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 self-end md:self-center">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Unit Status
              </label>
              <select
                aria-label="Unit Status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TrailerUnitStatus)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold bg-white text-slate-900"
              >
                <option value="Available">Available</option>
                <option value="On Hire">On Hire</option>
                <option value="Maintenance">Maintenance</option>
                <option value="Retired">Retired</option>
              </select>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* LEFT 2 COLUMNS: Specs, Custom Attributes, Images */}
          <form
            onSubmit={handleSaveUnit}
            className="lg:col-span-2 space-y-6"
          >
            {/* Core Details & Dimensions */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                <Ruler className="w-4 h-4 text-[#12458D]" />
                Unit Identity & Physical Specifications
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Unit Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={unitCode}
                    onChange={(e) => setUnitCode(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Registration Plate *
                  </label>
                  <input
                    type="text"
                    required
                    value={registrationPlate}
                    onChange={(e) => setRegistrationPlate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Serial Number
                  </label>
                  <input
                    type="text"
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Fleet Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Trailer Category *
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (£{c.dailyRate}/day)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Internal Dimensions */}
              <div className="pt-2 border-t border-slate-100">
                <p className="text-xs font-bold text-slate-700 mb-2">
                  Internal Dimensions
                </p>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Length
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 2.4m"
                      value={length}
                      onChange={(e) => setLength(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Width
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 1.45m"
                      value={width}
                      onChange={(e) => setWidth(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                      Height
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 1.9m"
                      value={height}
                      onChange={(e) => setHeight(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                </div>
              </div>

              {/* Chill Type (Multi-select) */}
              <div className="pt-2 border-t border-slate-100">
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  Chill Type (Select all supported)
                </label>
                <div className="flex flex-wrap gap-2">
                  {CHILL_OPTIONS.map((ct) => {
                    const active = chillTypes.includes(ct);
                    return (
                      <button
                        key={ct}
                        type="button"
                        onClick={() => toggleChillType(ct)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                          active
                            ? "bg-sky-50 border-sky-500 text-sky-800"
                            : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {active ? "✓ " : ""}
                        {ct}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Shelving (Addon) & Power Cable */}
              <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={shelvingAddon}
                      onChange={(e) => setShelvingAddon(e.target.checked)}
                      className="rounded border-slate-300 text-sky-600"
                    />
                    <Layers className="w-3.5 h-3.5 text-slate-500" />
                    Shelving (Addon)
                  </label>
                  <input
                    type="text"
                    placeholder="Shelving details (e.g. 3-tier racking)"
                    value={shelvingNotes}
                    onChange={(e) => setShelvingNotes(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-2">
                    <Plug className="w-3.5 h-3.5 text-slate-500" />
                    Power Cable
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 16A C-Form (20m lead)"
                    value={powerCable}
                    onChange={(e) => setPowerCable(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
              </div>

              {/* Door Location & Opens On */}
              <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5">
                    <DoorOpen className="w-3.5 h-3.5 text-slate-500" />
                    Door Location
                  </label>
                  <select
                    value={doorLocation}
                    onChange={(e) =>
                      setDoorLocation(e.target.value as UnitDoorLocation)
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 bg-white"
                  >
                    {DOOR_LOCATIONS.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Door Opens On
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(["Left", "Right"] as UnitDoorSwing[]).map((side) => (
                      <button
                        key={side}
                        type="button"
                        onClick={() => setDoorOpensOn(side)}
                        className={`py-1.5 px-3 rounded-lg text-xs font-bold border transition ${
                          doorOpensOn === side
                            ? "bg-slate-900 text-white border-slate-900"
                            : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        Opens {side}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Last Serviced & Notes */}
              <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Last Serviced Date
                  </label>
                  <input
                    type="date"
                    value={lastServicedDate}
                    onChange={(e) => setLastServicedDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 mb-1">
                    <span>Unit Notes</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-600">
                      <Lock className="w-2.5 h-2.5" />
                      Private · Internal Only
                    </span>
                  </label>
                  <input
                    type="text"
                    placeholder="Internal operational notes..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
              </div>
            </div>

            {/* Custom Attributes */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Custom Attributes ({customAttributes.length})
                </h3>
                <span className="text-[11px] text-slate-500">
                  Add unit-specific items or specs
                </span>
              </div>

              {customAttributes.length > 0 && (
                <div className="space-y-2">
                  {customAttributes.map((attr) => (
                    <div
                      key={attr.id}
                      className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg p-2"
                    >
                      <input
                        type="text"
                        value={attr.label}
                        onChange={(e) =>
                          setCustomAttributes((prev) =>
                            prev.map((a) =>
                              a.id === attr.id
                                ? { ...a, label: e.target.value }
                                : a
                            )
                          )
                        }
                        placeholder="Attribute name"
                        className="w-1/3 rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold bg-white"
                      />
                      <input
                        type="text"
                        value={attr.value}
                        onChange={(e) =>
                          setCustomAttributes((prev) =>
                            prev.map((a) =>
                              a.id === attr.id
                                ? { ...a, value: e.target.value }
                                : a
                            )
                          )
                        }
                        placeholder="Value"
                        className="flex-1 rounded border border-slate-300 px-2.5 py-1 text-xs bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomAttribute(attr.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600"
                        title="Remove attribute"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <input
                  type="text"
                  placeholder="Attribute name (e.g. Tow Hitch, Spare Wheel)"
                  value={newAttrLabel}
                  onChange={(e) => setNewAttrLabel(e.target.value)}
                  className="sm:w-1/3 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Value (e.g. 50mm Ball + Lock)"
                  value={newAttrValue}
                  onChange={(e) => setNewAttrValue(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddCustomAttribute}
                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </div>

            {/* Unit Images Gallery */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                  <ImagePlus className="w-4 h-4 text-[#12458D]" />
                  Unit Photos ({images.length})
                </h3>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer hover:bg-slate-800">
                  <Plus className="w-3.5 h-3.5" />
                  {uploadingImages ? "Compressing..." : "Upload Images"}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {images.length === 0 ? (
                <div className="border-2 border-dashed border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
                  No images uploaded yet. Upload photos of this trailer unit and
                  choose one as the primary image.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {images.map((img) => (
                    <div
                      key={img.id}
                      className={`rounded-xl border overflow-hidden bg-slate-50 flex flex-col ${
                        img.isPrimary
                          ? "border-sky-500 ring-2 ring-sky-500/20"
                          : "border-slate-200"
                      }`}
                    >
                      <div className="relative aspect-[4/3] bg-slate-200">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.dataUrl}
                          alt={unit.name}
                          className="w-full h-full object-cover"
                        />
                        {img.isPrimary && (
                          <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500 text-slate-950 text-[10px] font-extrabold shadow">
                            <Star className="w-3 h-3 fill-current" />
                            PRIMARY
                          </span>
                        )}
                      </div>
                      <div className="p-2 flex items-center justify-between gap-1 bg-white border-t border-slate-100">
                        {img.isPrimary ? (
                          <span className="text-[11px] font-bold text-sky-700">
                            Primary Photo
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSetPrimaryImage(img.id)}
                            className="text-[11px] font-semibold text-slate-600 hover:text-sky-700"
                          >
                            Set as Primary
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(img.id)}
                          className="p-1 text-slate-400 hover:text-red-600"
                          title="Delete image"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 text-slate-950 text-xs font-bold hover:bg-sky-400"
                >
                  <Save className="w-4 h-4" />
                  Save Unit Details
                </button>
              </div>
            </div>
          </form>

          {/* RIGHT COLUMN: Maintenance Window + Unit Bookings */}
          <div className="space-y-6">
            {/* Add Maintenance Window */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                <Wrench className="w-4 h-4 text-amber-600" />
                Maintenance Windows
              </h3>
              <p className="text-xs text-slate-500">
                Block this unit out of the calendar for servicing or repairs.
                Blocked dates cannot be booked by customers.
              </p>

              <form onSubmit={handleAddMaintenanceWindow} className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      required
                      value={maintStart}
                      onChange={(e) => setMaintStart(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      required
                      value={maintEnd}
                      min={maintStart}
                      onChange={(e) => setMaintEnd(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Maintenance Reason
                  </label>
                  <input
                    type="text"
                    required
                    value={maintReason}
                    onChange={(e) => setMaintReason(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                </div>

                {maintOverlapBookings.length > 0 && (
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-[11px] text-amber-900 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      Heads up: {maintOverlapBookings.length} booking(s) already
                      allocated to this unit overlap these dates (
                      {maintOverlapBookings
                        .map((b) => b.bookingReference)
                        .join(", ")}
                      ).
                    </span>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  Add Maintenance Window
                </button>
              </form>

              <div className="pt-3 border-t border-slate-100 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Scheduled Windows ({unitBlockouts.length})
                </p>
                {unitBlockouts.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No maintenance windows scheduled for this unit.
                  </p>
                ) : (
                  unitBlockouts.map((bl) => (
                    <div
                      key={bl.id}
                      className="p-2.5 rounded-lg border border-red-200 bg-red-50/50 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {bl.startDate} → {bl.endDate}
                        </p>
                        <p className="text-slate-600 text-[11px] mt-0.5">
                          {bl.reason}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteBlockout(bl.id)}
                        className="p-1 text-red-500 hover:text-red-700"
                        title="Remove maintenance window"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Unit Bookings */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#12458D]" />
                  Unit Bookings ({unitBookings.length})
                </h3>
                <span className="text-[11px] font-semibold text-sky-700 bg-sky-50 px-2 py-0.5 rounded">
                  {activeOrUpcomingBookings.length} active/upcoming
                </span>
              </div>

              {unitBookings.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  No bookings allocated to this unit yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {unitBookings.map((bk) => {
                    const line = bk.trailers.find(
                      (t) => t.allocatedUnitId === unit.id
                    );
                    return (
                      <div
                        key={bk.id}
                        className="p-3 rounded-lg border border-slate-200 hover:border-slate-300 bg-slate-50/60 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-[#12458D]">
                            {bk.bookingReference}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white border border-slate-200 text-slate-700">
                            {bk.status}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-slate-900">
                          {bk.companyName ||
                            `${bk.customerFirstName} ${bk.customerLastName}`}
                        </p>
                        {bk.eventName && (
                          <p className="text-[11px] text-slate-500">
                            {bk.eventName}
                          </p>
                        )}
                        <div className="flex items-center justify-between pt-1 text-[11px] text-slate-600">
                          <span>
                            {bk.dropOffDate} → {bk.pickUpDate}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedBooking(bk)}
                            className="inline-flex items-center gap-1 font-bold text-[#12458D] hover:underline"
                          >
                            <Eye className="w-3 h-3" />
                            View
                          </button>
                        </div>
                        {line?.storageTemperature && (
                          <p className="text-[10px] text-slate-500">
                            Temp: {line.storageTemperature}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Retire Confirmation Modal */}
      {showRetireConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl border border-slate-200">
            <div className="flex items-center gap-2.5 text-amber-600">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-sm font-bold text-slate-900">
                Retire Unit #{unit.unitCode}?
              </h3>
            </div>
            <p className="text-xs text-slate-600">
              Are you sure you want to retire <strong>{unit.name}</strong>?
              Retired units are excluded from new booking allocations.
            </p>
            {retireAffectedBookings.length > 0 && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-300 text-xs text-amber-900 space-y-2">
                <p>
                  <strong>Warning:</strong> Retiring this unit will remove all{" "}
                  {retireAffectedBookings.length} linked active/upcoming
                  booking(s) from this unit and leave them with{" "}
                  <strong>no unit allocated</strong>:
                </p>
                <ul className="space-y-1 max-h-40 overflow-y-auto pr-1">
                  {retireAffectedBookings.map((bk) => (
                    <li
                      key={bk.id}
                      className="flex items-center justify-between gap-2 bg-white/80 border border-amber-200 rounded px-2 py-1 text-[11px]"
                    >
                      <span className="font-mono font-bold text-slate-900">
                        {bk.bookingReference}
                      </span>
                      <span className="truncate text-slate-700">
                        {bk.companyName ||
                          `${bk.customerFirstName} ${bk.customerLastName}`}
                      </span>
                      <span className="shrink-0 text-slate-500">
                        {bk.dropOffDate} → {bk.pickUpDate}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={retiring}
                onClick={() => setShowRetireConfirm(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={retiring}
                onClick={handleRetireUnit}
                className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 disabled:opacity-50"
              >
                {retiring ? "Retiring..." : "Retire Unit"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Booking Detail Modal */}
      {selectedBooking && (
        <BookingDetailModal
          booking={selectedBooking}
          onClose={() => setSelectedBooking(null)}
        />
      )}
    </div>
  );
}

export default function UnitDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-100 flex items-center justify-center text-xs font-semibold text-slate-500">
          Loading trailer unit...
        </div>
      }
    >
      <UnitDetailContent />
    </Suspense>
  );
}
