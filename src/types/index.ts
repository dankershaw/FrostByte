export type UserRole = "customer" | "admin" | "driver";

export interface AddressDetails {
  street1: string;
  street2?: string;
  city: string;
  county: string;
  postCode: string;
}

export interface CustomerContact {
  id: string;
  name: string;
  role?: string;
  email?: string;
  phone?: string;
  notes?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  role: UserRole;
  isAdmin?: boolean;
  isDriver?: boolean;
  companyName?: string;
  invoiceAddress?: AddressDetails;
  invoicePhone?: string;
  invoiceEmail?: string;
  defaultDeliveryAddress?: AddressDetails;
  contacts?: CustomerContact[];
  vehicleReg?: string; // For drivers
  driverNotes?: string;
  inviteToken?: string; // Magic/invite login token for admin-created customers
  inviteCreatedAt?: string;
  photoURL?: string;
  sendWelcomeEmail?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type StorageTemperatureOption =
  | "+3 / +5c – Food"
  | "+8 / +10c – Drinks"
  | "-18c / -21c Frozen";

export type LocationAccessOption = "Easy" | "Not so Easy" | "Secured";
export type SurfaceTypeOption = "Field" | "Gravel" | "Hard Standing";
export type SurfaceLevelOption = "Flat" | "Slightly Sloped" | "Hill";

export interface TrailerCategory {
  id: string;
  name: string; // e.g., "Event / Wedding Small (Shelved)"
  shortCode: string; // e.g., "EWS-S"
  description: string;
  shelved: boolean;
  sizeClass: "Event Small" | "Small" | "Medium" | "Large";
  internalDimensions: string; // e.g., "2.4m (L) x 1.5m (W) x 1.9m (H)"
  externalDimensions: string;
  capacityCubicMeters: number;
  payloadKg: number;
  powerRequirement: string; // e.g., "13A Standard UK Plug or 16A C-Form (230V)"
  supportedTemperatures: StorageTemperatureOption[];
  dailyRate: number; // Base per-night rate (£)
  weekdayRate: number; // Flat rate for Tue-Thu (2 nights) (£)
  weekendRate: number; // Flat rate for Fri-Mon (3 nights) (£)
  weeklyRate: number; // Flat rate for 7 consecutive nights (£)
  depositAmount: number; // Fixed Non-Refundable Booking Deposit per unit (£, subject to 20% VAT)
  deliveryFee: number; // Flat delivery & collection fee (£)
  features: string[];
  images?: UnitImage[];
}

export type TrailerUnitStatus = "Available" | "On Hire" | "Maintenance" | "Retired";

export type UnitChillType = "Drinks" | "Food" | "Frozen";

export type UnitDoorLocation = "Rear" | "Side (Left)" | "Side (Right)";

export type UnitDoorSwing = "Left" | "Right";

export interface UnitCustomAttribute {
  id: string;
  label: string;
  value: string;
}

export interface UnitImage {
  id: string;
  dataUrl: string;
  caption?: string;
  isPrimary: boolean;
  uploadedAt: string;
}

export interface TrailerUnit {
  id: string;
  unitCode: string; // e.g., "FB-101"
  categoryId: string;
  categoryName: string;
  name: string; // e.g., "Arctic 240 Event Chiller #1"
  serialNumber: string;
  registrationPlate: string;
  status: TrailerUnitStatus;
  currentTempSetting?: string;
  notes?: string;
  lastServicedDate: string;
  // Unit-level specifications
  length?: string; // Internal length, e.g. "2.4m"
  width?: string; // Internal width, e.g. "1.45m"
  height?: string; // Internal height, e.g. "1.9m"
  shelvingAddon?: boolean;
  shelvingNotes?: string;
  powerCable?: string; // e.g. "16A C-Form (20m lead)"
  chillTypes?: UnitChillType[];
  doorLocation?: UnitDoorLocation;
  doorOpensOn?: UnitDoorSwing;
  customAttributes?: UnitCustomAttribute[];
  images?: UnitImage[];
  archivedAt?: string | null;
}

export interface TrailerBlockout {
  id: string;
  unitId: string;
  unitCode: string;
  categoryId: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  reason: string; // e.g., "Annual Fridge Servicing", "Private Event Block"
  createdBy: string;
  createdAt: string;
}

export interface BookingAddon {
  id: string;
  name: string;
  description?: string;
  price: number;
  billingType: "flat" | "per_day";
  enabled: boolean;
  sortOrder: number;
}

export interface BookedTrailerItem {
  itemId: string;
  categoryId: string;
  categoryName: string;
  storageTemperature: StorageTemperatureOption;
  allocatedUnitId: string | null;
  allocatedUnitCode: string | null;
  dailyRate: number;
  lineTotal: number;
  pricingBreakdownSummary?: string;
  depositAmount?: number;
  deliveryDriverId?: string | null;
  deliveryDriverName?: string | null;
  collectionDriverId?: string | null;
  collectionDriverName?: string | null;
}

export interface ProofOfOperation {
  completedAt: string;
  completedByDriverId: string;
  completedByDriverName: string;
  signeeName: string;
  signatureDataUrl: string; // Compressed PNG DataURL stored in Firestore
  photos: {
    id: string;
    caption: string;
    dataUrl: string; // Compressed JPEG DataURL stored in Firestore
    takenAt: string;
  }[];
  checklist: {
    unitLevelAndChocked: boolean;
    powerConnectedAndTested: boolean;
    temperatureVerified: boolean;
    cleanAndUndamaged: boolean;
    keysAndLocksHandedOver: boolean;
  };
  actualTemperatureReading: string;
  driverNotes?: string;
}

export type BookingStatus =
  | "Awaiting Deposit & Info"
  | "Pending Approval"
  | "Confirmed"
  | "Allocated"
  | "Out for Delivery"
  | "Delivered / On Hire"
  | "Collection Scheduled"
  | "Completed"
  | "Cancelled"
  | "Change Requested";

export interface Booking {
  id: string;
  bookingReference: string; // e.g., "FB-2026-1042"
  customerId: string; // UID or guest email key
  // 1. Customer Contact (JotForm fields 1-3)
  customerFirstName: string;
  customerLastName: string;
  customerPhone: string;
  customerEmail: string;

  // 2. Invoice Details (JotForm fields 4-7)
  companyName?: string;
  invoiceAddress: AddressDetails;
  invoicePhone?: string;
  invoiceEmail?: string;

  // 3. Delivery Address & On-Site Contact (JotForm fields 8-11)
  deliveryAddress: AddressDetails;
  deliveryContactFirstName: string;
  deliveryContactLastName: string;
  deliveryContactPhone: string;
  deliveryContactEmail?: string;

  // 4. Event & Dates (JotForm fields 12-15)
  eventName?: string;
  eventDate?: string; // YYYY-MM-DD
  dropOffDate: string; // YYYY-MM-DD
  pickUpDate: string; // YYYY-MM-DD
  preferredDropOffWindow?: string; // e.g. "08:00 - 12:00"
  preferredPickUpWindow?: string; // e.g. "09:00 - 13:00"
  hireDays: number;

  // 5. Trailer Selection & Temperature (JotForm fields 17-18)
  trailers: BookedTrailerItem[];
  selectedAddons: {
    addonId: string;
    name: string;
    price: number;
    total: number;
  }[];

  // 6. Site & Location Assessment (JotForm fields 19-24)
  locationAccess: LocationAccessOption;
  surfaceType: SurfaceTypeOption;
  surfaceLevel: SurfaceLevelOption;
  unevenSurfaceAcknowledged: boolean;
  assistanceAvailable: "Yes" | "No";
  additionalComments?: string;
  questionnaireAnswers?: Record<string, string | boolean>;

  // 7. Pricing Breakdown & Deposit
  subtotalHire: number;
  discountAmount: number;
  adminDiscountAdjustment?: number;
  priceOverrideNote?: string;
  addonsTotal: number;
  deliveryFeeTotal: number;
  vatAmount: number; // Calculated from system-wide VAT rate
  vatRate?: number; // System-wide VAT percentage applied
  totalPrice: number;
  depositAmount?: number;
  depositPaid?: boolean;
  depositPaidAt?: string;
  depositPaymentMethod?: string;
  depositTotal?: number; // Non-Refundable Booking Deposit (subject to 20% VAT)

  // 8. Customer Delivery Questionnaire & Admin Creation Flag
  createdByAdmin?: boolean;
  questionnaireCompleted?: boolean;
  questionnaireCompletedAt?: string;

  // 9. Operations, Driver Allocation & Status
  status: BookingStatus;
  deliveryDriverId?: string | null;
  deliveryDriverName?: string | null;
  collectionDriverId?: string | null;
  collectionDriverName?: string | null;

  // 10. Delivery & Collection Proofs (Signatures & Photos in Firestore)
  deliveryProof?: ProofOfOperation | null;
  collectionProof?: ProofOfOperation | null;

  // 11. Customer Change/Cancel Request Note & Admin Notes
  customerChangeRequestNote?: string;
  adminInternalNotes?: string;

  // 12. Additional Features: what3words, Payment Status, Premium Surcharges & Audit Trail
  deliveryWhat3Words?: string;
  paymentStatus?: PaymentStatus;
  premiumSurchargeTotal?: number;
  auditLogs?: BookingAuditEntry[];

  // 13. Automated Email Controls & Delivery Logs
  emailControls?: BookingEmailControls;
  emailLogs?: BookingEmailLogEntry[];

  createdAt: string;
  updatedAt: string;
}

export type PaymentStatus =
  | "unpaid"
  | "deposit_paid"
  | "invoice_sent"
  | "invoice_paid";

export interface BookingAuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  note?: string;
}

export type EmailTemplateKey =
  | "account_welcome_sso"
  | "new_booking"
  | "complete_booking_form"
  | "booking_completed_review";

export interface EmailTemplateConfig {
  key: EmailTemplateKey;
  name: string;
  description: string;
  enabled: boolean;
  subject: string;
  body: string;
  updatedAt: string;
}

export interface EmailSettings {
  id: string;
  senderName: string;
  replyToEmail: string;
  templates: Record<EmailTemplateKey, EmailTemplateConfig>;
  updatedAt: string;
}

export interface BookingEmailControls {
  sendAccountWelcomeEmail: boolean;
  sendNewBookingEmail: boolean;
  sendCompleteFormEmail: boolean;
  sendCompletionReviewEmail: boolean;
}

export interface BookingEmailLogEntry {
  id: string;
  templateKey: EmailTemplateKey;
  to: string;
  subject: string;
  status: "queued" | "skipped_by_admin" | "skipped_disabled" | "failed";
  sentAt: string;
  triggeredBy: string;
  mailDocId?: string;
  note?: string;
}

export interface PremiumDate {
  id: string;
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  surchargePercent: number;
  createdAt: string;
}

export interface CountyRule {
  id: string;
  county: string;
  deliver: boolean;
  zone: string;
}

export interface SiteQuestion {
  id: string;
  label: string;
  type: "radio" | "select" | "text" | "textarea" | "checkbox";
  options?: string[];
  required: boolean;
  enabled: boolean;
  sortOrder: number;
  helpText?: string;
  legacyFieldKey?: string;
}

export interface PublicBookingSettings {
  publicBookingEnabled: boolean;
  disabledTitle: string;
  disabledMessage: string;
  allowedEmbedOrigins: string[];
}

export interface QuoteEnquiry {
  id: string;
  quoteReference: string;
  resumeToken: string;
  status: "New" | "Followed Up" | "Discount Offered" | "Converted" | "Archived";
  customerFirstName: string;
  customerLastName: string;
  customerEmail: string;
  customerPhone: string;
  companyName?: string;
  deliveryAddress: AddressDetails;
  deliveryWhat3Words?: string;
  dropOffDate: string;
  pickUpDate: string;
  preferredDropOffWindow?: string;
  preferredPickUpWindow?: string;
  eventName?: string;
  eventDate?: string;
  requestedTrailers: {
    key: string;
    categoryId: string;
    storageTemperature: StorageTemperatureOption;
  }[];
  selectedAddonIds: string[];
  questionnaireAnswers?: Record<string, string | boolean>;
  subtotalHire: number;
  addonsTotal: number;
  deliveryFeeTotal: number;
  depositTotal: number;
  premiumSurchargeTotal: number;
  vatAmount: number;
  totalPrice: number;
  discountOfferType?: "fixed" | "percent";
  discountOfferValue?: number;
  discountOfferNote?: string;
  followUpNotes?: string;
  convertedBookingId?: string;
  createdAt: string;
  updatedAt: string;
}
