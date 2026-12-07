import {
  Booking,
  TrailerBlockout,
  TrailerCategory,
  TrailerUnit,
} from "@/types";
import { DEFAULT_BOOKING_ADDONS } from "./seedData";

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
 * Calculates the inclusive or billable hire days between dropOffDate and pickUpDate.
 * E.g. Drop-off Friday, Pick-up Monday = 3 days minimum (or 1 day if same day).
 */
export function calculateHireDays(
  dropOffDate: string,
  pickUpDate: string
): number {
  if (!dropOffDate || !pickUpDate) return 1;
  const start = new Date(dropOffDate + "T00:00:00");
  const end = new Date(pickUpDate + "T00:00:00");
  const diffTime = end.getTime() - start.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return Math.max(1, diffDays);
}

/**
 * Returns all physical TrailerUnits in a given category that are available
 * across [dropOffDate, pickUpDate], taking into account:
 * - Unit status (must not be 'Maintenance' or 'Retired')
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

/**
 * Calculates full tiered pricing breakdown for selected trailers and add-ons.
 */
export function calculateBookingPricing(
  selectedTrailers: { categoryId: string }[],
  selectedAddonIds: string[],
  dropOffDate: string,
  pickUpDate: string,
  categories: TrailerCategory[],
  adminDiscountAdjustment = 0
) {
  const hireDays = calculateHireDays(dropOffDate, pickUpDate);

  let subtotalHire = 0;
  let discountAmount = 0;
  let deliveryFeeTotal = 0;

  const lineBreakdown = selectedTrailers.map((item) => {
    const cat = categories.find((c) => c.id === item.categoryId);
    if (!cat) {
      return {
        categoryId: item.categoryId,
        dailyRate: 0,
        rawTotal: 0,
        discountPercent: 0,
        discountValue: 0,
        netLineTotal: 0,
        deliveryFee: 0,
      };
    }

    const rawTotal = cat.dailyRate * hireDays;
    let discountPercent = 0;
    if (hireDays >= 7) {
      discountPercent = cat.weeklyRateDiscountPercent;
    } else if (hireDays >= 3) {
      discountPercent = cat.threeDayDiscountPercent;
    }

    const discountValue = Number(
      ((rawTotal * discountPercent) / 100).toFixed(2)
    );
    const netLineTotal = Number((rawTotal - discountValue).toFixed(2));

    subtotalHire += rawTotal;
    discountAmount += discountValue;
    deliveryFeeTotal += cat.deliveryFee;

    return {
      categoryId: cat.id,
      dailyRate: cat.dailyRate,
      rawTotal,
      discountPercent,
      discountValue,
      netLineTotal,
      deliveryFee: cat.deliveryFee,
    };
  });

  const addonsBreakdown = selectedAddonIds
    .map((id) => {
      const addon = DEFAULT_BOOKING_ADDONS.find((a) => a.id === id);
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
  const netBeforeVat = Math.max(
    0,
    subtotalHire -
      discountAmount -
      safeAdminDiscount +
      addonsTotal +
      deliveryFeeTotal
  );
  const vatAmount = Number((netBeforeVat * 0.2).toFixed(2));
  const totalPrice = Number((netBeforeVat + vatAmount).toFixed(2));
  const depositAmount =
    selectedTrailers.length * DEFAULT_DEPOSIT_PER_TRAILER;

  return {
    hireDays,
    subtotalHire: Number(subtotalHire.toFixed(2)),
    discountAmount: Number(discountAmount.toFixed(2)),
    adminDiscountAdjustment: Number(safeAdminDiscount.toFixed(2)),
    addonsTotal: Number(addonsTotal.toFixed(2)),
    deliveryFeeTotal: Number(deliveryFeeTotal.toFixed(2)),
    vatAmount,
    totalPrice,
    depositAmount,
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
