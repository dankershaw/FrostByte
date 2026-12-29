"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function SettingsRedirectContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const section = searchParams.get("section") || searchParams.get("tab");
    const target = section
      ? `/admin?tab=settings&section=${encodeURIComponent(section)}`
      : "/admin?tab=settings";
    router.replace(target);
  }, [router, searchParams]);

  return null;
}

export default function ApplicationSettingsPage() {
  return (
    <Suspense fallback={null}>
      <SettingsRedirectContent />
    </Suspense>
  );
}
