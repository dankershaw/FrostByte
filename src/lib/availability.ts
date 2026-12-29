import {
  Booking,
  BookingAddon,
  PremiumDate,
  StorageTemperatureOption,
  TrailerBlockout,
  TrailerCategory,
  TrailerUnit,
} from "@/types";
import { DEFAULT_BOOKING_ADDONS } from "./seedData";

export function normalizeStorageTemperature(
  temp: string
): StorageTemperatureOption {
  if (temp === "+8 / +10c Wine Beer" || temp === "+8 / +10c – Drinks") {
    return "+8 / +10c – Drinks";
  }
  if (temp === "-18c / -21c Frozen") {
    return "-18c / -21c Frozen";
  }
  return "+3 / +5c – Food";
}

/**
 * Returns the date that is `n` working days (Mon–Fri) after `from`.
 */
export function addWorkingDays(from: Date, n: number): Date {
  const result = new Date(from);
  result.setHours(0, 0, 0, 0);
  let remaining = n;
  while (remaining > 0) {
    result.setDate(result.getDate() + 1);
    const dow = result.getDay();
    if (dow !== 0 && dow !== 6) {
      remaining--;
    }
  }
  return result;
}

export const W3W_REGEX = /^(?:\/\/\/)?([a-z]+\.[a-z]+\.[a-z]+)$/i;

export function isValidWhat3Words(value: string): boolean {
  return W3W_REGEX.test(value.trim());
}

export function normalizeWhat3Words(value: string): string | null {
  const m = W3W_REGEX.exec(value.trim());
  return m ? m[1].toLowerCase() : null;
}

/**
 * Checks if two date ranges [startA, endA] and [startB, endB] (inclusive, YYYY-MM-DD) overlap.
 */
export function datesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  if (!startA || !endA || !startB || !endB) return false;
  return startA <= endB && endA >= startB;
}

/**
 * Calculates the number of billable nights between dropOffDate and pickUpDate.
 * Billed based on nights on hire over midnight (e.g. Fri -> Mon = 3 nights, Tue -> Thu = 2 nights, Mon -> Mon = 7 nights).
 * Minimum 1 night if same-day.
 */
export function calculateHireDays(
  dropOffDate: string,
  pickUpDate: string
): number {
  if (!dropOffDate || !pickUpDate) return 1;
  const start = new Date(dropOffDate + "T00:00:00");
  const end = new Date(pickUpDate + "T00:00:00");
  const diffTime = end.getTime() - start.getTime();
  const diffNights = Math.round(diffTime / (1000 * 60 * 60 * 24));
  return Math.max(1, diffNights);
}

export interface PricingSegment {
  type: "weekly" | "weekend" | "weekday" | "daily";
  label: string;
  nights: number;
  rate: number;
}

export interface PremiumNightSurcharge {
  date: string;
  name: string;
  surchargePercent: number;
  surchargeAmount: number;
}

export interface CategoryNightsPricing {
  nights: number;
  baseLineTotal: number;
  premiumSurchargeTotal: number;
  premiumNights: PremiumNightSurcharge[];
  netLineTotal: number;
  rawDailyTotal: number;
  savingsVsDaily: number;
  segments: PricingSegment[];
  counts: {
    weekly: number;
    weekend: number;
    weekday: number;
    daily: number;
  };
  breakdownSummary: string;
}

/**
 * Finds the lowest-cost combination of Weekly (7 consecutive nights),
 * Weekend (Fri-Mon: Fri, Sat, Sun nights), Weekday (Tue-Thu: Tue, Wed nights),
 * and Daily (1 night) rates for a given category and date range,
 * then applies any per-night PremiumDate surcharges (highest surcharge wins on overlapping dates).
 */
export function calculateCategoryNightsPricing(
  cat: TrailerCategory,
  dropOffDate: string,
  pickUpDate: string,
  premiumDates: PremiumDate[] = []
): CategoryNightsPricing {
  const nights = calculateHireDays(dropOffDate, pickUpDate);
  const start = dropOffDate
    ? new Date(dropOffDate + "T00:00:00")
    : new Date();

  const dailyRate = cat.dailyRate ?? 0;
  const weekdayRate = cat.weekdayRate ?? dailyRate * 2;
  const weekendRate = cat.weekendRate ?? dailyRate * 3;
  const weeklyRate = cat.weeklyRate ?? dailyRate * 7;

  // Day of week for each night (0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat)
  const nightDays: number[] = [];
  const nightDates: string[] = [];
  for (let i = 0; i < nights; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    nightDays.push(d.getDay());
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    nightDates.push(`${yyyy}-${mm}-${dd}`);
  }

  interface DpState {
    cost: number;
    segments: PricingSegment[];
  }

  const dp: (DpState | null)[] = new Array(nights + 1).fill(null);
  dp[0] = { cost: 0, segments: [] };

  const tryTransition = (
    fromIdx: number,
    toIdx: number,
    segment: PricingSegment
  ) => {
    const prev = dp[fromIdx];
    if (!prev || toIdx > nights) return;
    const candidateCost = Number((prev.cost + segment.rate).toFixed(2));
    const existing = dp[toIdx];
    if (!existing || candidateCost < existing.cost) {
      dp[toIdx] = {
        cost: candidateCost,
        segments: [...prev.segments, segment],
      };
    }
  };

  for (let i = 0; i < nights; i++) {
    if (!dp[i]) continue;

    // 1. Daily (1 night)
    tryTransition(i, i + 1, {
      type: "daily",
      label: "Daily",
      nights: 1,
      rate: dailyRate,
    });

    // 2. Weekday (Tue-Thu = Tue night [2] + Wed night [3])
    if (i + 2 <= nights && nightDays[i] === 2 && nightDays[i + 1] === 3) {
      tryTransition(i, i + 2, {
        type: "weekday",
        label: "Weekday (Tue–Thu)",
        nights: 2,
        rate: weekdayRate,
      });
    }

    // 3. Weekend (Fri-Mon = Fri [5] + Sat [6] + Sun [0])
    if (
      i + 3 <= nights &&
      nightDays[i] === 5 &&
      nightDays[i + 1] === 6 &&
      nightDays[i + 2] === 0
    ) {
      tryTransition(i, i + 3, {
        type: "weekend",
        label: "Weekend (Fri–Mon)",
        nights: 3,
        rate: weekendRate,
      });
    }

    // 4. Weekly (any 7 consecutive nights)
    if (i + 7 <= nights) {
      tryTransition(i, i + 7, {
        type: "weekly",
        label: "Weekly (7 nights)",
        nights: 7,
        rate: weeklyRate,
      });
    }
  }

  const best = dp[nights] || {
    cost: Number((dailyRate * nights).toFixed(2)),
    segments: [],
  };

  const counts = { weekly: 0, weekend: 0, weekday: 0, daily: 0 };
  const perNightRate: number[] = [];
  for (const seg of best.segments) {
    counts[seg.type] += 1;
    const avg = seg.nights > 0 ? seg.rate / seg.nights : dailyRate;
    for (let k = 0; k < seg.nights; k++) {
      perNightRate.push(avg);
    }
  }

  // Apply per-night premium date surcharges
  const premiumNights: PremiumNightSurcharge[] = [];
  let premiumSurchargeTotal = 0;
  if (premiumDates.length > 0) {
    for (let i = 0; i < nightDates.length; i++) {
      const dateStr = nightDates[i];
      let bestPd: PremiumDate | null = null;
      for (const pd of premiumDates) {
        if (dateStr >= pd.startDate && dateStr <= pd.endDate) {
          if (!bestPd || pd.surchargePercent > bestPd.surchargePercent) {
            bestPd = pd;
          }
        }
      }
      if (bestPd && bestPd.surchargePercent > 0) {
        const baseNight = perNightRate[i] ?? dailyRate;
        const surchargeAmount = Number(
          ((baseNight * bestPd.surchargePercent) / 100).toFixed(2)
        );
        premiumSurchargeTotal = Number(
          (premiumSurchargeTotal + surchargeAmount).toFixed(2)
        );
        premiumNights.push({
          date: dateStr,
          name: bestPd.name,
          surchargePercent: bestPd.surchargePercent,
          surchargeAmount,
        });
      }
    }
  }

  const summaryParts: string[] = [];
  if (counts.weekly > 0) {
    summaryParts.push(`${counts.weekly}× Weekly (7n)`);
  }
  if (counts.weekend > 0) {
    summaryParts.push(`${counts.weekend}× Weekend (Fri–Mon)`);
  }
  if (counts.weekday > 0) {
    summaryParts.push(`${counts.weekday}× Weekday (Tue–Thu)`);
  }
  if (counts.daily > 0) {
    summaryParts.push(
      `${counts.daily}× Daily (${counts.daily === 1 ? "1n" : `${counts.daily}n`})`
    );
  }
  if (premiumNights.length > 0) {
    summaryParts.push(`${premiumNights.length}× Peak Night(s)`);
  }

  const rawDailyTotal = Number((dailyRate * nights).toFixed(2));
  const baseLineTotal = Number(best.cost.toFixed(2));
  const netLineTotal = Number((baseLineTotal + premiumSurchargeTotal).toFixed(2));
  const savingsVsDaily = Number(
    Math.max(0, rawDailyTotal - baseLineTotal).toFixed(2)
  );

  return {
    nights,
    baseLineTotal,
    premiumSurchargeTotal,
    premiumNights,
    netLineTotal,
    rawDailyTotal,
    savingsVsDaily,
    segments: best.segments,
    counts,
    breakdownSummary: summaryParts.join(" + ") || `${nights}× Daily`,
  };
}

/**
 * Returns all physical TrailerUnits in a given category that are available
 * across [dropOffDate, pickUpDate], taking into account:
 * - Unit status (must not be 'Maintenance', 'Retired', or archived)
 * - Active bookings (not 'Cancelled') overlapping those dates
 * - Manual Admin block-outs overlapping those dates
 * - Units already tentatively claimed earlier in the same multi-trailer booking request
 */
export function getAvailableUnitsForCategory(
  categoryId: string,
  dropOffDate: string,
  pickUpDate: string,
  allUnits: TrailerUnit[],
  allBookings: Booking[],
  allBlockouts: TrailerBlockout[],
  excludeBookingId?: string,
  alreadyClaimedUnitIds: string[] = []
): TrailerUnit[] {
  const categoryUnits = allUnits.filter(
    (u) =>
      u.categoryId === categoryId &&
      !u.archivedAt &&
      u.status !== "Maintenance" &&
      u.status !== "Retired" &&
      !alreadyClaimedUnitIds.includes(u.id)
  );

  if (!dropOffDate || !pickUpDate) {
    return categoryUnits;
  }

  return categoryUnits.filter((unit) => {
    // 1. Check manual block-outs
    const hasBlockout = allBlockouts.some(
      (b) =>
        b.unitId === unit.id &&
        datesOverlap(dropOffDate, pickUpDate, b.startDate, b.endDate)
    );
    if (hasBlockout) return false;

    // 2. Check active/pending bookings
    const hasBookingConflict = allBookings.some((booking) => {
      if (booking.id === excludeBookingId) return false;
      if (booking.status === "Cancelled") return false;
      if (
        !datesOverlap(
          dropOffDate,
          pickUpDate,
          booking.dropOffDate,
          booking.pickUpDate
        )
      ) {
        return false;
      }
      return booking.trailers.some((t) => t.allocatedUnitId === unit.id);
    });

    return !hasBookingConflict;
  });
}

export const DEFAULT_DEPOSIT_PER_TRAILER = 100;
export const DEFAULT_VAT_RATE = 20;

export function calculateVatForNet(
  netBeforeVat: number,
  vatRate: number = DEFAULT_VAT_RATE
): { vatRate: number; vatAmount: number; totalPrice: number } {
  const safeNet = Math.max(0, Number(netBeforeVat) || 0);
  const safeVatRate = Math.max(
    0,
    Math.min(100, Number.isFinite(Number(vatRate)) ? Number(vatRate) : DEFAULT_VAT_RATE)
  );
  const vatAmount = Number((safeNet * (safeVatRate / 100)).toFixed(2));
  const totalPrice = Number((safeNet + vatAmount).toFixed(2));
  return {
    vatRate: safeVatRate,
    vatAmount,
    totalPrice,
  };
}

export function getBookingTotalsWithVat(
  booking: {
    subtotalHire: number;
    discountAmount?: number;
    adminDiscountAdjustment?: number;
    addonsTotal: number;
    deliveryFeeTotal: number;
  },
  vatRate: number = DEFAULT_VAT_RATE
): { vatRate: number; vatAmount: number; totalPrice: number } {
  const netBeforeVat = Math.max(
    0,
    booking.subtotalHire -
      (booking.discountAmount || 0) -
      (booking.adminDiscountAdjustment || 0) +
      booking.addonsTotal +
      booking.deliveryFeeTotal
  );
  return calculateVatForNet(netBeforeVat, vatRate);
}

/**
 * Calculates full night-based combined pricing breakdown for selected trailers,
 * add-ons, delivery fees, Non-Refundable Booking Deposit (subject to VAT), and configurable VAT.
 */
export function calculateBookingPricing(
  selectedTrailers: { categoryId: string }[],
  selectedAddonIds: string[],
  dropOffDate: string,
  pickUpDate: string,
  categories: TrailerCategory[],
  adminDiscountAdjustment = 0,
  premiumDates: PremiumDate[] = [],
  vatRate: number = DEFAULT_VAT_RATE,
  addonsList: BookingAddon[] = DEFAULT_BOOKING_ADDONS
) {
  const hireDays = calculateHireDays(dropOffDate, pickUpDate);

  let subtotalHire = 0;
  let totalSavingsVsDaily = 0;
  let premiumSurchargeTotal = 0;
  let deliveryFeeTotal = 0;
  let depositTotal = 0;

  const lineBreakdown = selectedTrailers.map((item) => {
    const cat = categories.find((c) => c.id === item.categoryId);
    if (!cat) {
      return {
        categoryId: item.categoryId,
        dailyRate: 0,
        rawTotal: 0,
        discountPercent: 0,
        discountValue: 0,
        premiumSurchargeTotal: 0,
        premiumNights: [] as PremiumNightSurcharge[],
        netLineTotal: 0,
        deliveryFee: 0,
        depositAmount: 0,
        breakdownSummary: "",
        segments: [] as PricingSegment[],
      };
    }

    const catPricing = calculateCategoryNightsPricing(
      cat,
      dropOffDate,
      pickUpDate,
      premiumDates
    );
    const depositAmount = cat.depositAmount ?? 0;

    subtotalHire += catPricing.netLineTotal;
    totalSavingsVsDaily += catPricing.savingsVsDaily;
    premiumSurchargeTotal += catPricing.premiumSurchargeTotal;
    deliveryFeeTotal += cat.deliveryFee;
    depositTotal += depositAmount;

    return {
      categoryId: cat.id,
      dailyRate: cat.dailyRate,
      rawTotal: catPricing.rawDailyTotal,
      discountPercent: 0,
      discountValue: catPricing.savingsVsDaily,
      premiumSurchargeTotal: catPricing.premiumSurchargeTotal,
      premiumNights: catPricing.premiumNights,
      netLineTotal: catPricing.netLineTotal,
      deliveryFee: cat.deliveryFee,
      depositAmount,
      breakdownSummary: catPricing.breakdownSummary,
      segments: catPricing.segments,
    };
  });

  const addonsBreakdown = selectedAddonIds
    .map((id) => {
      const addon = addonsList.find((a) => a.id === id);
      if (!addon) return null;
      const total =
        addon.billingType === "per_day" ? addon.price * hireDays : addon.price;
      return {
        addonId: addon.id,
        name: addon.name,
        price: addon.price,
        total,
      };
    })
    .filter(Boolean) as {
    addonId: string;
    name: string;
    price: number;
    total: number;
  }[];

  const addonsTotal = addonsBreakdown.reduce((acc, a) => acc + a.total, 0);
  const safeAdminDiscount = Math.max(0, Number(adminDiscountAdjustment) || 0);
  const finalDepositTotal = Number(depositTotal.toFixed(2));
  // 20% UK VAT is charged on top of hire, add-ons, delivery, and Non-Refundable Booking Deposit
  const netBeforeVat = Math.max(
    0,
    subtotalHire - safeAdminDiscount + addonsTotal + deliveryFeeTotal + finalDepositTotal
  );
  const { vatRate: appliedVatRate, vatAmount, totalPrice } = calculateVatForNet(
    netBeforeVat,
    vatRate
  );

  return {
    hireDays,
    subtotalHire: Number(subtotalHire.toFixed(2)),
    discountAmount: 0,
    totalSavingsVsDaily: Number(totalSavingsVsDaily.toFixed(2)),
    premiumSurchargeTotal: Number(premiumSurchargeTotal.toFixed(2)),
    adminDiscountAdjustment: Number(safeAdminDiscount.toFixed(2)),
    addonsTotal: Number(addonsTotal.toFixed(2)),
    deliveryFeeTotal: Number(deliveryFeeTotal.toFixed(2)),
    vatRate: appliedVatRate,
    vatAmount,
    totalPrice,
    depositAmount: finalDepositTotal,
    depositTotal: finalDepositTotal,
    lineBreakdown,
    addonsBreakdown,
  };
}

/**
 * Compresses an uploaded image file on the client using an HTML5 Canvas
 * so that multiple delivery/collection photos fit comfortably inside a Firestore document
 * without requiring Firebase Cloud Storage (Blaze PAYG plan).
 */
export async function compressImageToDataUrl(
  file: File,
  maxWidth = 820,
  quality = 0.65
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
