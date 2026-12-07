"use client";

import React, { useState } from "react";
import { UserProfile } from "@/types";
import { hasAdminAccess, hasDriverAccess } from "@/lib/roles";
import { isSuperAdminEmail } from "@/lib/firebase";
import {
  Edit3,
  Plus,
  ShieldCheck,
  Trash2,
  Truck,
  X,
} from "lucide-react";

interface AdminStaffManagerProps {
  staffUsers: UserProfile[];
  currentUser: UserProfile | null;
  onSaveStaff: (profile: UserProfile) => Promise<void>;
  onDeleteStaff: (uid: string) => Promise<void>;
}

export function AdminStaffManager({
  staffUsers,
  currentUser,
  onSaveStaff,
  onDeleteStaff,
}: AdminStaffManagerProps) {
  const [showModal, setShowModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<UserProfile | null>(null);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [isDriver, setIsDriver] = useState(true);
  const [vehicleReg, setVehicleReg] = useState("");
  const [driverNotes, setDriverNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const openAddModal = () => {
    setEditingStaff(null);
    setFirstName("");
    setLastName("");
    setEmail("");
    setPhone("");
    setIsAdmin(false);
    setIsDriver(true);
    setVehicleReg("");
    setDriverNotes("");
    setFormError(null);
    setShowModal(true);
  };

  const openEditModal = (usr: UserProfile) => {
    setEditingStaff(usr);
    setFirstName(usr.firstName);
    setLastName(usr.lastName);
    setEmail(usr.email);
    setPhone(usr.phone);
    setIsAdmin(hasAdminAccess(usr));
    setIsDriver(hasDriverAccess(usr));
    setVehicleReg(usr.vehicleReg || "");
    setDriverNotes(usr.driverNotes || "");
    setFormError(null);
    setShowModal(true);
  };

  const handleToggleAccess = async (
    usr: UserProfile,
    field: "isAdmin" | "isDriver",
    nextVal: boolean
  ) => {
    const currentIsAdmin = hasAdminAccess(usr);
    const currentIsDriver = hasDriverAccess(usr);
    const nextIsAdmin = field === "isAdmin" ? nextVal : currentIsAdmin;
    const nextIsDriver = field === "isDriver" ? nextVal : currentIsDriver;

    if (!nextIsAdmin && !nextIsDriver) {
      return; // At least one panel access must remain enabled in Admin/Driver Management
    }

    await onSaveStaff({
      ...usr,
      isAdmin: nextIsAdmin,
      isDriver: nextIsDriver,
      role: nextIsAdmin ? "admin" : "driver",
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin && !isDriver) {
      setFormError(
        "Select at least one access level (Admin Panel and/or Driver Panel)."
      );
      return;
    }

    const now = new Date().toISOString();
    const superAdmin = isSuperAdminEmail(email.trim());
    const finalIsAdmin = superAdmin ? true : isAdmin;

    const profile: UserProfile = {
      ...(editingStaff || {
        uid: `${finalIsAdmin ? "admin" : "driver"}-${Date.now()}`,
        createdAt: now,
      }),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      isAdmin: finalIsAdmin,
      isDriver,
      role: finalIsAdmin ? "admin" : "driver",
      vehicleReg: isDriver ? vehicleReg.trim() || undefined : undefined,
      driverNotes: isDriver ? driverNotes.trim() || undefined : undefined,
      updatedAt: now,
    };

    await onSaveStaff(profile);
    setShowModal(false);
  };

  return (
    <div className="space-y-4">
      {/* Info Banner */}
      <div className="bg-white rounded-lg border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-indigo-50 text-indigo-700 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Admin &amp; Driver Management ({staffUsers.length})
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Grant access to the <strong>Admin Panel</strong> and/or{" "}
              <strong>Driver Panel</strong>. Admins can also be Drivers to
              appear in dispatch allocation dropdowns and use the Driver App.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 transition"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Admin / Driver
        </button>
      </div>

      {/* Staff Directory Table */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-600 border-b border-slate-200 uppercase text-[10px] tracking-wider">
                <th className="py-2.5 px-4 font-bold">Staff Member</th>
                <th className="py-2.5 px-4 font-bold">Email &amp; Phone</th>
                <th className="py-2.5 px-4 font-bold">Admin Panel</th>
                <th className="py-2.5 px-4 font-bold">Driver Panel</th>
                <th className="py-2.5 px-4 font-bold">
                  Panel Access &amp; Vehicle
                </th>
                <th className="py-2.5 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {staffUsers.map((usr) => {
                const usrAdmin = hasAdminAccess(usr);
                const usrDriver = hasDriverAccess(usr);
                const isSuper = isSuperAdminEmail(usr.email);
                const isSelf = currentUser?.uid === usr.uid;

                return (
                  <tr key={usr.uid} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        {usr.firstName} {usr.lastName}
                        {isSuper && (
                          <span className="px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[9px] font-extrabold uppercase">
                            Super Admin
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {usr.companyName || "FrostByte Operations"}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">
                        {usr.email}
                      </div>
                      <div className="text-slate-500">{usr.phone || "—"}</div>
                    </td>
                    <td className="py-3 px-4">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={usrAdmin}
                          disabled={isSuper || (!usrDriver && usrAdmin)}
                          onChange={(e) =>
                            handleToggleAccess(usr, "isAdmin", e.target.checked)
                          }
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span
                          className={`text-[11px] font-semibold ${
                            usrAdmin ? "text-indigo-700" : "text-slate-400"
                          }`}
                        >
                          {usrAdmin ? "Granted" : "No"}
                        </span>
                      </label>
                    </td>
                    <td className="py-3 px-4">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={usrDriver}
                          disabled={!usrAdmin && usrDriver}
                          onChange={(e) =>
                            handleToggleAccess(
                              usr,
                              "isDriver",
                              e.target.checked
                            )
                          }
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        />
                        <span
                          className={`text-[11px] font-semibold ${
                            usrDriver ? "text-emerald-700" : "text-slate-400"
                          }`}
                        >
                          {usrDriver ? "Granted" : "No"}
                        </span>
                      </label>
                    </td>
                    <td className="py-3 px-4 space-y-1">
                      <div className="flex flex-wrap items-center gap-1">
                        {usrAdmin && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                            <ShieldCheck className="w-3 h-3" />
                            Admin Panel
                          </span>
                        )}
                        {usrDriver && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                            <Truck className="w-3 h-3" />
                            Driver Panel
                          </span>
                        )}
                      </div>
                      {usrDriver && (
                        <p className="text-[11px] text-slate-600">
                          {usr.vehicleReg || "No vehicle assigned"}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(usr)}
                          className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          title="Edit Staff Member"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={isSuper || isSelf}
                          onClick={() => {
                            if (
                              window.confirm(
                                `Remove ${usr.firstName} ${usr.lastName} from Admin & Driver access?`
                              )
                            ) {
                              onDeleteStaff(usr.uid);
                            }
                          }}
                          className="p-1.5 rounded text-slate-400 hover:text-red-600 disabled:opacity-30 disabled:cursor-not-allowed"
                          title={
                            isSuper
                              ? "Super Admin cannot be removed"
                              : "Remove Staff Member"
                          }
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Add / Edit Admin or Driver */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-xl max-w-lg w-full p-5 space-y-4 shadow-xl border border-slate-200"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                {editingStaff
                  ? "Edit Admin / Driver Access"
                  : "Add Admin or Driver"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-2.5 rounded bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  First Name *
                </label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Last Name *
                </label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                Panel Access Permissions
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="flex items-start gap-2.5 p-2.5 rounded-md bg-white border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAdmin}
                    disabled={isSuperAdminEmail(email)}
                    onChange={(e) => setIsAdmin(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-indigo-600"
                  />
                  <div>
                    <span className="block text-xs font-bold text-slate-900">
                      Admin Panel Access
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      Manage bookings, fleet, customers &amp; staff
                    </span>
                  </div>
                </label>
                <label className="flex items-start gap-2.5 p-2.5 rounded-md bg-white border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isDriver}
                    onChange={(e) => setIsDriver(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-emerald-600"
                  />
                  <div>
                    <span className="block text-xs font-bold text-slate-900">
                      Driver Panel Access
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      Selectable for deliveries &amp; Driver App
                    </span>
                  </div>
                </label>
              </div>
            </div>

            {isDriver && (
              <div className="space-y-2.5 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Towing Vehicle Registration &amp; Model
                  </label>
                  <input
                    type="text"
                    value={vehicleReg}
                    onChange={(e) => setVehicleReg(e.target.value)}
                    placeholder="e.g. LR25 TOW (Land Rover Defender)"
                    className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Driver Notes / Region
                  </label>
                  <input
                    type="text"
                    value={driverNotes}
                    onChange={(e) => setDriverNotes(e.target.value)}
                    placeholder="e.g. Midlands & Cotswolds towing specialist"
                    className="w-full rounded border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-3 py-1.5 rounded border border-slate-300 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded bg-slate-900 text-white text-xs font-bold"
              >
                {editingStaff ? "Save Staff Access" : "Create Staff Account"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
