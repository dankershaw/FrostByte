"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useFrostByte } from "@/context/FrostByteContext";
import { hasAdminAccess, hasDriverAccess } from "@/lib/roles";
import {
  Snowflake,
  ShieldCheck,
  UserPlus,
  LogIn,
  Truck,
  LayoutDashboard,
  UserCheck,
  AlertCircle,
} from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const {
    loginWithEmail,
    registerCustomerWithEmail,
    loginWithGoogle,
    switchPreviewUser,
    users,
  } = useFrostByte();

  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [street1, setStreet1] = useState("");
  const [city, setCity] = useState("");
  const [county, setCounty] = useState("");
  const [postCode, setPostCode] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inviteMessage, setInviteMessage] = useState<string | null>(null);

  const routeByRole = (roleOrUser: string | { isAdmin?: boolean; isDriver?: boolean; role?: string; email?: string }) => {
    if (typeof roleOrUser === "string") {
      if (roleOrUser === "admin") router.push("/admin");
      else if (roleOrUser === "driver") router.push("/driver");
      else router.push("/portal");
      return;
    }
    if (hasAdminAccess(roleOrUser as never)) router.push("/admin");
    else if (hasDriverAccess(roleOrUser as never)) router.push("/driver");
    else router.push("/portal");
  };

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const inviteToken = params.get("invite");
    if (!inviteToken) return;

    const matchedUser = users.find((u) => u.inviteToken === inviteToken);
    if (matchedUser) {
      setInviteMessage(
        `Welcome ${matchedUser.firstName}! Signing you into your FrostByte customer portal...`
      );
      switchPreviewUser(matchedUser);
      const timer = setTimeout(() => {
        router.push("/portal");
      }, 600);
      return () => clearTimeout(timer);
    } else {
      setError(
        "Invite link not recognized or expired. Please sign in or contact FrostByte."
      );
    }
  }, [users, switchPreviewUser, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === "signin") {
        await loginWithEmail(email, password);
        const isDan =
          email.trim().toLowerCase() === "dankershaw4@gmail.com";
        const found = users.find(
          (u) => u.email.toLowerCase() === email.trim().toLowerCase()
        );
        if (isDan) routeByRole("admin");
        else if (found) routeByRole(found);
        else routeByRole("customer");
      } else {
        const profile = await registerCustomerWithEmail(email, password, {
          firstName,
          lastName,
          phone,
          companyName,
          invoiceAddress: street1
            ? { street1, city, county, postCode }
            : undefined,
        });
        routeByRole(profile);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Authentication failed. Please check your credentials.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      const profile = await loginWithGoogle();
      routeByRole(profile);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Google sign-in popup could not complete.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoLogin = (uid: string) => {
    const found = users.find((u) => u.uid === uid);
    if (found) {
      switchPreviewUser(found);
      routeByRole(found);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50 py-12 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
      <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
        {/* Left Brand & Instant Role Preview Column */}
        <div className="lg:col-span-5 bg-[#12458D] text-white p-8 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2.5 bg-white/10 px-3 py-1.5 rounded-xl">
              <Snowflake className="w-5 h-5 text-sky-300" />
              <span className="font-bold tracking-tight">
                FrostByte • CoolHire
              </span>
            </div>
            <h1 className="text-2xl font-bold leading-snug">
              Refrigerated Trailer Management & Customer Portal
            </h1>
            <p className="text-sky-100 text-sm leading-relaxed">
              Sign in with your Firebase account or create a customer profile to
              book trailers, track deliveries, and view digital Proof of
              Delivery certificates.
            </p>
          </div>

          <div className="space-y-3 pt-8 border-t border-white/15 mt-8">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-200">
              One-Click Portal Access
            </p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => handleQuickDemoLogin("admin-dan-kershaw")}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-left transition text-xs"
              >
                <span className="flex items-center gap-2 font-semibold">
                  <LayoutDashboard className="w-4 h-4 text-sky-300" />
                  Dan Kershaw (dankershaw4@gmail.com)
                </span>
                <span className="px-2 py-0.5 rounded bg-sky-400 text-slate-950 font-bold text-[10px]">
                  ADMIN
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickDemoLogin("customer-cotswold-events")}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-left transition text-xs"
              >
                <span className="flex items-center gap-2 font-semibold">
                  <UserCheck className="w-4 h-4 text-sky-300" />
                  Eleanor Pemberton (Cotswold Feast)
                </span>
                <span className="px-2 py-0.5 rounded bg-white/20 text-white font-bold text-[10px]">
                  CUSTOMER
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickDemoLogin("driver-marcus-vance")}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-left transition text-xs"
              >
                <span className="flex items-center gap-2 font-semibold">
                  <Truck className="w-4 h-4 text-sky-300" />
                  Marcus Vance (Fleet Driver)
                </span>
                <span className="px-2 py-0.5 rounded bg-emerald-400 text-slate-950 font-bold text-[10px]">
                  DRIVER
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Firebase Auth Form */}
        <div className="lg:col-span-7 p-8">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-4 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setError(null);
              }}
              className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition flex items-center justify-center gap-2 ${
                mode === "signin"
                  ? "bg-[#12458D] text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <LogIn className="w-4 h-4" />
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition flex items-center justify-center gap-2 ${
                mode === "register"
                  ? "bg-[#12458D] text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <UserPlus className="w-4 h-4" />
              Customer Registration
            </button>
          </div>

          {inviteMessage && (
            <div className="mb-4 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-start gap-2.5">
              <UserCheck className="w-4 h-4 shrink-0 mt-0.5" />
              <div>{inviteMessage}</div>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>{error}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      First Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="First Name"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#12458D] focus:outline-none"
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
                      placeholder="Last Name"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#12458D] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Phone Number *
                    </label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="07700 900000"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#12458D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Company Name (Optional)
                    </label>
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Event or Catering Company"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#12458D] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <p className="text-xs font-semibold text-slate-700">
                    Default Invoice Address (Pre-fills your future bookings)
                  </p>
                  <input
                    type="text"
                    value={street1}
                    onChange={(e) => setStreet1(e.target.value)}
                    placeholder="Street Address"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="City"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                    />
                    <input
                      type="text"
                      value={county}
                      onChange={(e) => setCounty(e.target.value)}
                      placeholder="County"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                    />
                    <input
                      type="text"
                      value={postCode}
                      onChange={(e) => setPostCode(e.target.value)}
                      placeholder="Post Code"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="dankershaw4@gmail.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#12458D] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#12458D] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-[#12458D] hover:bg-[#0e3670] text-white font-semibold text-sm transition shadow-sm disabled:opacity-50"
            >
              {loading
                ? "Authenticating with Firebase..."
                : mode === "signin"
                ? "Sign In to FrostByte"
                : "Create Account & Continue"}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px bg-slate-200 flex-1" />
            <span className="text-xs text-slate-400 font-medium">
              OR CONTINUE WITH
            </span>
            <div className="h-px bg-slate-200 flex-1" />
          </div>

          <button
            type="button"
            onClick={handleGoogle}
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-800 font-semibold text-sm transition flex items-center justify-center gap-2"
          >
            <ShieldCheck className="w-4 h-4 text-[#12458D]" />
            Sign in with Google (Firebase Auth)
          </button>
        </div>
      </div>
    </div>
  );
}
