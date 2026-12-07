"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Footer() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <footer className="border-t border-slate-200 bg-white py-6 px-4 text-xs text-slate-500">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
        <div>
          <strong className="text-slate-800">FrostByte • CoolHire</strong> —
          Refrigerated Trailer Booking &amp; Fleet Management System
        </div>
        <div className="flex items-center gap-4">
          <Link href="/book" className="text-slate-600 hover:underline font-medium">
            Book a Trailer
          </Link>
          <Link href="/admin" className="text-[#12458D] hover:underline font-medium">
            Admin Console
          </Link>
        </div>
      </div>
    </footer>
  );
}
