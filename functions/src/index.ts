import { getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import * as logger from "firebase-functions/logger";
import {
  onDocumentCreated,
  onDocumentUpdated,
} from "firebase-functions/v2/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";

if (getApps().length === 0) {
  initializeApp();
} else {
  getApp();
}

const db = getFirestore();
const auth = getAuth();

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

interface UserDoc {
  uid?: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  role?: string;
  isAdmin?: boolean;
  sendWelcomeEmail?: boolean;
}

interface BookingDoc {
  id?: string;
  bookingReference?: string;
  customerId?: string;
  customerFirstName?: string;
  customerLastName?: string;
  customerEmail?: string;
  eventName?: string;
  dropOffDate?: string;
  pickUpDate?: string;
  totalPrice?: number;
  depositAmount?: number;
  depositTotal?: number;
  createdByAdmin?: boolean;
  questionnaireCompleted?: boolean;
  status?: string;
  emailControls?: Partial<BookingEmailControls>;
  emailLogs?: BookingEmailLogEntry[];
}

const VALID_TEMPLATE_KEYS: EmailTemplateKey[] = [
  "account_welcome_sso",
  "new_booking",
  "complete_booking_form",
  "booking_completed_review",
];

const SUPER_ADMIN_EMAILS = (
  process.env.ADMIN_EMAILS ||
  process.env.NEXT_PUBLIC_ADMIN_EMAILS ||
  "dankershaw4@gmail.com"
)
  .split(",")
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

const APP_URL = (
  process.env.APP_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "https://frostbyte-prod.web.app"
).replace(/\/+$/, "");

const DEFAULT_UPDATED_AT = "2026-01-01T00:00:00.000Z";

const DEFAULT_EMAIL_SETTINGS: EmailSettings = {
  id: "default",
  senderName: "FrostByte Refrigerated Trailers",
  replyToEmail: "bookings@frostbyte.co.uk",
  updatedAt: DEFAULT_UPDATED_AT,
  templates: {
    account_welcome_sso: {
      key: "account_welcome_sso",
      name: "Account Welcome & SSO Link",
      description:
        "Sent when a new customer account is created, providing a one-click passwordless sign-in link.",
      enabled: true,
      subject: "Welcome to FrostByte – Your Customer Portal Sign-In Link",
      body: `Hi {{customerFirstName}},

Welcome to FrostByte Refrigerated Trailers!

Your customer account is ready. You can sign in securely without a password using the one-click link below to view your bookings, track deliveries, and manage your details:

{{signInUrl}}

You can also access the booking portal anytime at:
{{portalUrl}}

If you didn't expect this email or need any assistance, simply reply to this message and our team will be happy to help.

Kind regards,
The FrostByte Team`,
      updatedAt: DEFAULT_UPDATED_AT,
    },
    new_booking: {
      key: "new_booking",
      name: "New Booking Confirmation",
      description:
        "Sent when a new refrigerated trailer booking is created (self-serve or admin phone booking).",
      enabled: true,
      subject:
        "Booking Received: {{bookingReference}} ({{dropOffDate}} – {{pickUpDate}})",
      body: `Hi {{customerFirstName}},

Thank you for booking with FrostByte Refrigerated Trailers! We have received your booking request and our team is reviewing your allocation.

Booking Summary
• Reference: {{bookingReference}}
• Event: {{eventName}}
• Drop-Off Date: {{dropOffDate}}
• Pick-Up Date: {{pickUpDate}}
• Total Price: {{totalPrice}}
• Deposit Due: {{depositAmount}}

You can view your booking status, delivery updates, and invoice details in your customer portal:
{{portalUrl}}

If you need to make any changes, please reply to this email quoting {{bookingReference}}.

Kind regards,
The FrostByte Team`,
      updatedAt: DEFAULT_UPDATED_AT,
    },
    complete_booking_form: {
      key: "complete_booking_form",
      name: "Complete Booking Form Reminder",
      description:
        "Sent for admin-created bookings when the customer still needs to complete their delivery questionnaire and deposit.",
      enabled: true,
      subject:
        "Action Required: Complete Your Delivery Details for {{bookingReference}}",
      body: `Hi {{customerFirstName}},

We have reserved your refrigerated trailer for {{eventName}} ({{dropOffDate}} – {{pickUpDate}}) under reference {{bookingReference}}.

To finalise your delivery and confirm site access details, please sign in to your customer portal and complete your delivery questionnaire:
{{signInUrl}}

Booking Reference: {{bookingReference}}
Total Price: {{totalPrice}}
Deposit Amount: {{depositAmount}}

Portal link: {{portalUrl}}

Completing this form ensures our driver has the exact access, power, and on-site contact details for a smooth drop-off.

Kind regards,
The FrostByte Team`,
      updatedAt: DEFAULT_UPDATED_AT,
    },
    booking_completed_review: {
      key: "booking_completed_review",
      name: "Booking Completed & Google Review",
      description:
        "Sent automatically when a booking status transitions to Completed, thanking the customer and inviting a Google review.",
      enabled: true,
      subject:
        "Thank You for Hiring with FrostByte ({{bookingReference}}) – How Did We Do?",
      body: `Hi {{customerFirstName}},

Thank you for choosing FrostByte Refrigerated Trailers for {{eventName}} ({{bookingReference}})!

Now that your trailer has been collected and your hire is complete, we would really appreciate a quick moment of your time to leave us a Google review:
https://search.google.com/local/writereview?placeid=YOUR_GOOGLE_PLACE_ID

Your feedback helps local event organisers and businesses find reliable refrigerated trailer hire.

Need a trailer again in the future? You can book anytime at:
{{portalUrl}}

Warm regards,
The FrostByte Team`,
      updatedAt: DEFAULT_UPDATED_AT,
    },
  },
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function interpolateTemplate(
  raw: string,
  variables: Record<string, string | number | undefined | null>
): string {
  return raw.replace(
    /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g,
    (_match, key: string) => {
      const value = variables[key];
      if (value === undefined || value === null) return "";
      return String(value);
    }
  );
}

function linkifyEscapedText(escaped: string): string {
  return escaped.replace(
    /(https?:\/\/[^\s<]+)/g,
    (url) =>
      `<a href="${url}" style="color:#0284c7;text-decoration:underline;" target="_blank" rel="noopener noreferrer">${url}</a>`
  );
}

function renderEmailTemplate(
  template: Pick<EmailTemplateConfig, "subject" | "body">,
  variables: Record<string, string | number | undefined | null>
): { subject: string; text: string; html: string } {
  const subject = interpolateTemplate(template.subject, variables).trim();
  const text = interpolateTemplate(template.body, variables).trim();

  const paragraphs = text
    .split(/\n{2,}/)
    .map((block) => {
      const escapedBlock = escapeHtml(block.trim());
      const linked = linkifyEscapedText(escapedBlock).replace(/\n/g, "<br />");
      return `<p style="margin:0 0 16px 0;line-height:1.6;color:#1e293b;font-size:15px;">${linked}</p>`;
    })
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f1f5f9;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background-color:#0f172a;padding:24px 32px;">
              <div style="font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.02em;">FrostByte</div>
              <div style="font-size:12px;color:#94a3b8;margin-top:4px;">Refrigerated Trailer Hire &amp; Event Cooling</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              ${paragraphs}
            </td>
          </tr>
          <tr>
            <td style="background-color:#f8fafc;padding:20px 32px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
              FrostByte Refrigerated Trailers &bull; Automated Booking Notification
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

function formatCurrency(amount?: number | null): string {
  const numeric = typeof amount === "number" && Number.isFinite(amount) ? amount : 0;
  return `£${numeric.toFixed(2)}`;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out as T;
}

function createLogId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function getEmailSettings(): Promise<EmailSettings> {
  try {
    const snap = await db.collection("emailSettings").doc("default").get();
    if (!snap.exists) {
      return DEFAULT_EMAIL_SETTINGS;
    }
    const data = snap.data() as Partial<EmailSettings> | undefined;
    if (!data) {
      return DEFAULT_EMAIL_SETTINGS;
    }

    const mergedTemplates: Record<EmailTemplateKey, EmailTemplateConfig> = {
      account_welcome_sso: {
        ...DEFAULT_EMAIL_SETTINGS.templates.account_welcome_sso,
        ...(data.templates?.account_welcome_sso || {}),
      },
      new_booking: {
        ...DEFAULT_EMAIL_SETTINGS.templates.new_booking,
        ...(data.templates?.new_booking || {}),
      },
      complete_booking_form: {
        ...DEFAULT_EMAIL_SETTINGS.templates.complete_booking_form,
        ...(data.templates?.complete_booking_form || {}),
      },
      booking_completed_review: {
        ...DEFAULT_EMAIL_SETTINGS.templates.booking_completed_review,
        ...(data.templates?.booking_completed_review || {}),
      },
    };

    return {
      id: data.id || "default",
      senderName: data.senderName || DEFAULT_EMAIL_SETTINGS.senderName,
      replyToEmail: data.replyToEmail || DEFAULT_EMAIL_SETTINGS.replyToEmail,
      templates: mergedTemplates,
      updatedAt: data.updatedAt || DEFAULT_EMAIL_SETTINGS.updatedAt,
    };
  } catch (err) {
    logger.warn("Failed to read emailSettings/default, falling back to defaults", err);
    return DEFAULT_EMAIL_SETTINGS;
  }
}

async function generateSsoSignInUrl(
  email: string,
  redirectPath = "/book"
): Promise<string> {
  const cleanEmail = email.trim();
  const continueUrl = `${APP_URL}/login?email=${encodeURIComponent(
    cleanEmail
  )}&redirect=${encodeURIComponent(redirectPath)}`;

  try {
    const link = await auth.generateSignInWithEmailLink(cleanEmail, {
      url: continueUrl,
      handleCodeInApp: true,
    });
    return link;
  } catch (err) {
    logger.warn(
      "generateSignInWithEmailLink failed (email-link auth or authorized domain may not be configured); falling back to login URL",
      { email: cleanEmail, error: err instanceof Error ? err.message : String(err) }
    );
    return continueUrl;
  }
}

async function queueMailDocument(params: {
  to: string;
  settings: EmailSettings;
  rendered: { subject: string; text: string; html: string };
  metadata: Record<string, unknown>;
}): Promise<string> {
  const { to, settings, rendered, metadata } = params;

  const mailPayload = stripUndefined({
    to: [to],
    replyTo: settings.replyToEmail,
    message: {
      subject: rendered.subject,
      text: rendered.text,
      html: rendered.html,
    },
    metadata: stripUndefined({
      ...metadata,
      senderName: settings.senderName,
      queuedAt: new Date().toISOString(),
    }),
  });

  const docRef = await db.collection("mail").add(mailPayload);
  return docRef.id;
}

function buildBookingVariables(
  booking: BookingDoc,
  signInUrl = ""
): Record<string, string | number | undefined | null> {
  return {
    customerFirstName: booking.customerFirstName || "Customer",
    customerLastName: booking.customerLastName || "",
    bookingReference: booking.bookingReference || booking.id || "",
    eventName: booking.eventName || "Your Event",
    dropOffDate: booking.dropOffDate || "",
    pickUpDate: booking.pickUpDate || "",
    totalPrice: formatCurrency(booking.totalPrice),
    depositAmount: formatCurrency(
      booking.depositAmount ?? booking.depositTotal ?? 0
    ),
    portalUrl: `${APP_URL}/book`,
    signInUrl: signInUrl || `${APP_URL}/login`,
  };
}

async function appendBookingEmailLogs(
  bookingId: string,
  entries: BookingEmailLogEntry[]
): Promise<void> {
  if (entries.length === 0) return;
  const cleanEntries = entries.map((entry) => stripUndefined({ ...entry }));
  await db
    .collection("bookings")
    .doc(bookingId)
    .update({
      emailLogs: FieldValue.arrayUnion(...cleanEntries),
    });
}

export const onUserCreated = onDocumentCreated(
  "users/{uid}",
  async (event) => {
    const uid = event.params.uid;
    const user = event.data?.data() as UserDoc | undefined;
    if (!user) return;

    if (user.role !== "customer") {
      logger.info("Skipping welcome email for non-customer user", {
        uid,
        role: user.role,
      });
      return;
    }

    if (user.sendWelcomeEmail === false) {
      logger.info("Skipping welcome email because sendWelcomeEmail === false", {
        uid,
      });
      return;
    }

    const email = (user.email || "").trim();
    if (!email) {
      logger.warn("Customer user created without email; cannot send welcome SSO", {
        uid,
      });
      return;
    }

    const settings = await getEmailSettings();
    const template = settings.templates.account_welcome_sso;
    if (!template.enabled) {
      logger.info("account_welcome_sso template is disabled; skipping", { uid });
      return;
    }

    const signInUrl = await generateSsoSignInUrl(email, "/book");
    const rendered = renderEmailTemplate(template, {
      customerFirstName: user.firstName || "Customer",
      customerLastName: user.lastName || "",
      portalUrl: `${APP_URL}/book`,
      signInUrl,
    });

    const mailDocId = await queueMailDocument({
      to: email,
      settings,
      rendered,
      metadata: {
        templateKey: "account_welcome_sso",
        uid,
        source: "onUserCreated",
      },
    });

    logger.info("Queued account_welcome_sso email", { uid, email, mailDocId });
  }
);

export const onBookingCreated = onDocumentCreated(
  "bookings/{bookingId}",
  async (event) => {
    const bookingId = event.params.bookingId;
    const booking = event.data?.data() as BookingDoc | undefined;
    if (!booking) return;

    const to = (booking.customerEmail || "").trim();
    if (!to) {
      logger.warn("Booking created without customerEmail; skipping emails", {
        bookingId,
      });
      return;
    }

    const controls: BookingEmailControls = {
      sendAccountWelcomeEmail:
        booking.emailControls?.sendAccountWelcomeEmail ?? true,
      sendNewBookingEmail: booking.emailControls?.sendNewBookingEmail ?? true,
      sendCompleteFormEmail:
        booking.emailControls?.sendCompleteFormEmail ?? true,
      sendCompletionReviewEmail:
        booking.emailControls?.sendCompletionReviewEmail ?? true,
    };

    const settings = await getEmailSettings();
    const logsToAppend: BookingEmailLogEntry[] = [];
    const now = new Date().toISOString();

    // 1. New Booking Confirmation
    const newBookingTemplate = settings.templates.new_booking;
    const baseVars = buildBookingVariables(booking);
    const renderedNewBooking = renderEmailTemplate(newBookingTemplate, baseVars);

    if (!controls.sendNewBookingEmail) {
      logsToAppend.push({
        id: createLogId("elog"),
        templateKey: "new_booking",
        to,
        subject: renderedNewBooking.subject,
        status: "skipped_by_admin",
        sentAt: now,
        triggeredBy: "onBookingCreated",
        note: "Skipped via booking emailControls.sendNewBookingEmail = false",
      });
    } else if (!newBookingTemplate.enabled) {
      logsToAppend.push({
        id: createLogId("elog"),
        templateKey: "new_booking",
        to,
        subject: renderedNewBooking.subject,
        status: "skipped_disabled",
        sentAt: now,
        triggeredBy: "onBookingCreated",
        note: "Template disabled in emailSettings/default",
      });
    } else {
      try {
        const mailDocId = await queueMailDocument({
          to,
          settings,
          rendered: renderedNewBooking,
          metadata: {
            templateKey: "new_booking",
            bookingId,
            bookingReference: booking.bookingReference || bookingId,
            source: "onBookingCreated",
          },
        });
        logsToAppend.push({
          id: createLogId("elog"),
          templateKey: "new_booking",
          to,
          subject: renderedNewBooking.subject,
          status: "queued",
          sentAt: now,
          triggeredBy: "onBookingCreated",
          mailDocId,
        });
      } catch (err) {
        logsToAppend.push({
          id: createLogId("elog"),
          templateKey: "new_booking",
          to,
          subject: renderedNewBooking.subject,
          status: "failed",
          sentAt: now,
          triggeredBy: "onBookingCreated",
          note: err instanceof Error ? err.message : "Failed to queue mail",
        });
      }
    }

    // 2. Complete Booking Form Reminder (admin-created & questionnaire incomplete)
    if (booking.createdByAdmin && !booking.questionnaireCompleted) {
      const completeFormTemplate = settings.templates.complete_booking_form;
      const signInUrl = controls.sendCompleteFormEmail && completeFormTemplate.enabled
        ? await generateSsoSignInUrl(to, "/book")
        : `${APP_URL}/login?email=${encodeURIComponent(to)}`;
      const formVars = buildBookingVariables(booking, signInUrl);
      const renderedCompleteForm = renderEmailTemplate(
        completeFormTemplate,
        formVars
      );

      if (!controls.sendCompleteFormEmail) {
        logsToAppend.push({
          id: createLogId("elog"),
          templateKey: "complete_booking_form",
          to,
          subject: renderedCompleteForm.subject,
          status: "skipped_by_admin",
          sentAt: now,
          triggeredBy: "onBookingCreated",
          note: "Skipped via booking emailControls.sendCompleteFormEmail = false",
        });
      } else if (!completeFormTemplate.enabled) {
        logsToAppend.push({
          id: createLogId("elog"),
          templateKey: "complete_booking_form",
          to,
          subject: renderedCompleteForm.subject,
          status: "skipped_disabled",
          sentAt: now,
          triggeredBy: "onBookingCreated",
          note: "Template disabled in emailSettings/default",
        });
      } else {
        try {
          const mailDocId = await queueMailDocument({
            to,
            settings,
            rendered: renderedCompleteForm,
            metadata: {
              templateKey: "complete_booking_form",
              bookingId,
              bookingReference: booking.bookingReference || bookingId,
              source: "onBookingCreated",
            },
          });
          logsToAppend.push({
            id: createLogId("elog"),
            templateKey: "complete_booking_form",
            to,
            subject: renderedCompleteForm.subject,
            status: "queued",
            sentAt: now,
            triggeredBy: "onBookingCreated",
            mailDocId,
          });
        } catch (err) {
          logsToAppend.push({
            id: createLogId("elog"),
            templateKey: "complete_booking_form",
            to,
            subject: renderedCompleteForm.subject,
            status: "failed",
            sentAt: now,
            triggeredBy: "onBookingCreated",
            note: err instanceof Error ? err.message : "Failed to queue mail",
          });
        }
      }
    }

    await appendBookingEmailLogs(bookingId, logsToAppend);
    logger.info("Processed onBookingCreated emails", {
      bookingId,
      count: logsToAppend.length,
    });
  }
);

export const onBookingUpdated = onDocumentUpdated(
  "bookings/{bookingId}",
  async (event) => {
    const bookingId = event.params.bookingId;
    const before = event.data?.before.data() as BookingDoc | undefined;
    const after = event.data?.after.data() as BookingDoc | undefined;
    if (!before || !after) return;

    // Detect transition into "Completed"
    if (before.status === "Completed" || after.status !== "Completed") {
      return;
    }

    const to = (after.customerEmail || "").trim();
    if (!to) {
      logger.warn(
        "Booking completed without customerEmail; skipping review email",
        { bookingId }
      );
      return;
    }

    // Idempotency: do not resend if already queued in emailLogs
    const existingLogs = Array.isArray(after.emailLogs) ? after.emailLogs : [];
    const alreadyQueued = existingLogs.some(
      (entry) =>
        entry.templateKey === "booking_completed_review" &&
        entry.status === "queued"
    );
    if (alreadyQueued) {
      logger.info(
        "booking_completed_review already queued for booking; skipping duplicate",
        { bookingId }
      );
      return;
    }

    const shouldSend = after.emailControls?.sendCompletionReviewEmail ?? true;
    const settings = await getEmailSettings();
    const reviewTemplate = settings.templates.booking_completed_review;
    const rendered = renderEmailTemplate(
      reviewTemplate,
      buildBookingVariables(after)
    );
    const now = new Date().toISOString();

    let logEntry: BookingEmailLogEntry;

    if (!shouldSend) {
      logEntry = {
        id: createLogId("elog"),
        templateKey: "booking_completed_review",
        to,
        subject: rendered.subject,
        status: "skipped_by_admin",
        sentAt: now,
        triggeredBy: "onBookingUpdated",
        note: "Skipped via booking emailControls.sendCompletionReviewEmail = false",
      };
    } else if (!reviewTemplate.enabled) {
      logEntry = {
        id: createLogId("elog"),
        templateKey: "booking_completed_review",
        to,
        subject: rendered.subject,
        status: "skipped_disabled",
        sentAt: now,
        triggeredBy: "onBookingUpdated",
        note: "Template disabled in emailSettings/default",
      };
    } else {
      try {
        const mailDocId = await queueMailDocument({
          to,
          settings,
          rendered,
          metadata: {
            templateKey: "booking_completed_review",
            bookingId,
            bookingReference: after.bookingReference || bookingId,
            source: "onBookingUpdated",
          },
        });
        logEntry = {
          id: createLogId("elog"),
          templateKey: "booking_completed_review",
          to,
          subject: rendered.subject,
          status: "queued",
          sentAt: now,
          triggeredBy: "onBookingUpdated",
          mailDocId,
        };
      } catch (err) {
        logEntry = {
          id: createLogId("elog"),
          templateKey: "booking_completed_review",
          to,
          subject: rendered.subject,
          status: "failed",
          sentAt: now,
          triggeredBy: "onBookingUpdated",
          note: err instanceof Error ? err.message : "Failed to queue mail",
        };
      }
    }

    await appendBookingEmailLogs(bookingId, [logEntry]);
    logger.info("Processed onBookingUpdated completion review email", {
      bookingId,
      status: logEntry.status,
    });
  }
);

async function verifyIsAdmin(uid: string, tokenEmail?: string): Promise<boolean> {
  if (tokenEmail && SUPER_ADMIN_EMAILS.includes(tokenEmail.trim().toLowerCase())) {
    return true;
  }
  const userSnap = await db.collection("users").doc(uid).get();
  if (!userSnap.exists) return false;
  const userData = userSnap.data() as UserDoc | undefined;
  return Boolean(userData?.isAdmin === true || userData?.role === "admin");
}

export const resendBookingEmail = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError(
      "unauthenticated",
      "You must be signed in to resend booking emails."
    );
  }

  const callerUid = request.auth.uid;
  const callerEmail = request.auth.token.email;
  const isAdmin = await verifyIsAdmin(callerUid, callerEmail);
  if (!isAdmin) {
    throw new HttpsError(
      "permission-denied",
      "Only administrators can manually send or resend booking emails."
    );
  }

  const data = (request.data || {}) as {
    bookingId?: unknown;
    templateKey?: unknown;
  };

  if (typeof data.bookingId !== "string" || !data.bookingId.trim()) {
    throw new HttpsError("invalid-argument", "bookingId is required.");
  }
  if (
    typeof data.templateKey !== "string" ||
    !VALID_TEMPLATE_KEYS.includes(data.templateKey as EmailTemplateKey)
  ) {
    throw new HttpsError(
      "invalid-argument",
      `templateKey must be one of: ${VALID_TEMPLATE_KEYS.join(", ")}`
    );
  }

  const bookingId = data.bookingId.trim();
  const templateKey = data.templateKey as EmailTemplateKey;

  const bookingSnap = await db.collection("bookings").doc(bookingId).get();
  if (!bookingSnap.exists) {
    throw new HttpsError("not-found", `Booking ${bookingId} was not found.`);
  }

  const booking = bookingSnap.data() as BookingDoc;
  const to = (booking.customerEmail || "").trim();
  if (!to) {
    throw new HttpsError(
      "failed-precondition",
      "Booking does not have a customerEmail address."
    );
  }

  const settings = await getEmailSettings();
  const template = settings.templates[templateKey];

  let signInUrl = "";
  if (
    templateKey === "account_welcome_sso" ||
    templateKey === "complete_booking_form"
  ) {
    signInUrl = await generateSsoSignInUrl(to, "/book");
  }

  const rendered = renderEmailTemplate(
    template,
    buildBookingVariables(booking, signInUrl)
  );

  const mailDocId = await queueMailDocument({
    to,
    settings,
    rendered,
    metadata: {
      templateKey,
      bookingId,
      bookingReference: booking.bookingReference || bookingId,
      source: "resendBookingEmail",
      triggeredByUid: callerUid,
    },
  });

  const logEntry: BookingEmailLogEntry = {
    id: createLogId("elog"),
    templateKey,
    to,
    subject: rendered.subject,
    status: "queued",
    sentAt: new Date().toISOString(),
    triggeredBy: callerEmail || callerUid,
    mailDocId,
    note: "Manually sent / resent by admin",
  };

  await appendBookingEmailLogs(bookingId, [logEntry]);
  logger.info("Admin resent booking email", {
    bookingId,
    templateKey,
    mailDocId,
    triggeredBy: callerEmail || callerUid,
  });

  return {
    success: true,
    mailDocId,
    logEntry,
  };
});
