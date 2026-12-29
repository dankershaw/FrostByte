"use client";

import React, { useEffect, useRef } from "react";
import { BookingFormContent } from "@/app/book/page";

export default function EmbedBookPage() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof window === "undefined") return;

    const postHeight = () => {
      const height = Math.ceil(el.getBoundingClientRect().height);
      if (height > 0 && window.parent && window.parent !== window) {
        window.parent.postMessage({ type: "frostbyte:resize", height }, "*");
      }
    };

    postHeight();

    const observer = new ResizeObserver(() => {
      postHeight();
    });
    observer.observe(el);
    window.addEventListener("resize", postHeight);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", postHeight);
    };
  }, []);

  return (
    <div ref={containerRef} className="bg-slate-50">
      <BookingFormContent embed />
    </div>
  );
}
