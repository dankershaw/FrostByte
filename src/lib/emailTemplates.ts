import {
  BookingEmailControls,
  EmailSettings,
  EmailTemplateConfig,
  EmailTemplateKey,
} from "@/types";

export interface EmailTemplateVariableMeta {
  key: string;
  token: string;
  label: string;
  description: string;
  sampleValue: string;
}

export const EMAIL_TEMPLATE_VARIABLES: EmailTemplateVariableMeta[] = [
  {
    key: "customerFirstName",
    token: "{{customerFirstName}}",
    label: "Customer First Name",
    description: "Customer's first name",
    sampleValue: "Charlotte",
  },
  {
    key: "customerLastName",
    token: "{{customerLastName}}",
    label: "Customer Last Name",
    description: "Customer's last name",
    sampleValue: "Bennett",
  },
  {
    key: "bookingReference",
    token: "{{bookingReference}}",
    label: "Booking Reference",
    description: "Unique booking reference code",
    sampleValue: "FB-2026-1042",
  },
  {
    key: "eventName",
    token: "{{eventName}}",
    label: "Event Name",
    description: "Event or occasion name (if provided)",
    sampleValue: "Cotswold Summer Wedding",
  },
  {
    key: "dropOffDate",
    token: "{{dropOffDate}}",
    label: "Drop-Off Date",
    description: "Scheduled trailer delivery date",
    sampleValue: "2026-07-17",
  },
  {
    key: "pickUpDate",
    token: "{{pickUpDate}}",
    label: "Pick-Up Date",
    description: "Scheduled trailer collection date",
    sampleValue: "2026-07-20",
  },
  {
    key: "totalPrice",
    token: "{{totalPrice}}",
    label: "Total Price",
    description: "Formatted total booking price",
    sampleValue: "£468.00",
  },
  {
    key: "depositAmount",
    token: "{{depositAmount}}",
    label: "Deposit Amount",
    description: "Formatted security / booking deposit amount",
    sampleValue: "£150.00",
  },
  {
    key: "portalUrl",
    token: "{{portalUrl}}",
    label: "Customer Portal URL",
    description: "Link to the FrostByte customer booking portal",
    sampleValue: "https://frostbyte-prod.web.app/book",
  },
  {
    key: "signInUrl",
    token: "{{signInUrl}}",
    label: "SSO Sign-In URL",
    description: "One-click passwordless email sign-in link",
    sampleValue: "https://frostbyte-prod.web.app/login?email=charlotte%40example.co.uk",
  },
];

export const DEFAULT_BOOKING_EMAIL_CONTROLS: BookingEmailControls = {
  sendAccountWelcomeEmail: true,
  sendNewBookingEmail: true,
  sendCompleteFormEmail: true,
  sendCompletionReviewEmail: true,
};

const DEFAULT_UPDATED_AT = "2026-01-01T00:00:00.000Z";

export const DEFAULT_EMAIL_SETTINGS: EmailSettings = {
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
      subject: "Booking Received: {{bookingReference}} ({{dropOffDate}} – {{pickUpDate}})",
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
      subject: "Action Required: Complete Your Delivery Details for {{bookingReference}}",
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
      subject: "Thank You for Hiring with FrostByte ({{bookingReference}}) – How Did We Do?",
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

export type EmailTemplateVariables = Record<
  string,
  string | number | undefined | null
>;

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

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
  variables: EmailTemplateVariables
): string {
  return raw.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    const value = variables[key];
    if (value === undefined || value === null) return "";
    return String(value);
  });
}

function linkifyEscapedText(escaped: string): string {
  return escaped.replace(
    /(https?:\/\/[^\s<]+)/g,
    (url) =>
      `<a href="${url}" style="color:#0284c7;text-decoration:underline;" target="_blank" rel="noopener noreferrer">${url}</a>`
  );
}

export function renderEmailTemplate(
  template: Pick<EmailTemplateConfig, "subject" | "body">,
  variables: EmailTemplateVariables
): RenderedEmail {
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

export const EMAIL_TEMPLATE_KEYS: EmailTemplateKey[] = [
  "account_welcome_sso",
  "new_booking",
  "complete_booking_form",
  "booking_completed_review",
];
