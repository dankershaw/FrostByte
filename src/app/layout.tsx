import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { FrostByteProvider } from "@/context/FrostByteContext";
import { Navbar } from "@/components/Navbar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "FrostByte • CoolHire Refrigerated Trailer Management & Customer Panel",
  description:
    "Online refrigerated & freezer trailer booking wizard, customer management portal, admin fleet & Gantt scheduling suite, and mobile driver POD signature & photo interface.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        <FrostByteProvider>
          <Navbar />
          <main className="flex-1">{children}</main>
          <footer className="border-t border-slate-200 bg-white py-6 px-4 text-xs text-slate-500">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
              <div>
                <strong className="text-slate-800">FrostByte • CoolHire</strong>{" "}
                — Refrigerated Trailer Booking, Fleet Inventory & Driver
                Dispatch System
              </div>
              <div>
                Connected to Firebase Project:{" "}
                <code className="text-[#12458D] font-semibold">
                  frostbyte-prod
                </code>{" "}
                • Super Admin:{" "}
                <code className="text-slate-700">dankershaw4@gmail.com</code>
              </div>
            </div>
          </footer>
        </FrostByteProvider>
      </body>
    </html>
  );
}
