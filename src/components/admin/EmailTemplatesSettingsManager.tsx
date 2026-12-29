"use client";

import React, { useMemo, useRef, useState } from "react";
import { useFrostByte } from "@/context/FrostByteContext";
import {
  DEFAULT_EMAIL_SETTINGS,
  EMAIL_TEMPLATE_KEYS,
  EMAIL_TEMPLATE_VARIABLES,
  renderEmailTemplate,
} from "@/lib/emailTemplates";
import { EmailSettings, EmailTemplateKey } from "@/types";
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Eye,
  Mail,
  RotateCcw,
  Save,
  Sparkles,
} from "lucide-react";

const TEMPLATE_BADGES: Record<EmailTemplateKey, string> = {
  account_welcome_sso: "Auth / SSO",
  new_booking: "Booking",
  complete_booking_form: "Reminder",
  booking_completed_review: "Post-Hire",
};

export function EmailTemplatesSettingsManager() {
  const { emailSettings, saveEmailSettings } = useFrostByte();

  const [draftOverride, setDraftOverride] = useState<EmailSettings | null>(
    null
  );
  const draft = draftOverride ?? emailSettings;
  const isDirty = draftOverride !== null;
  const [selectedKey, setSelectedKey] =
    useState<EmailTemplateKey>("account_welcome_sso");
  const [previewMode, setPreviewMode] = useState<"html" | "text">("html");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const subjectInputRef = useRef<HTMLInputElement>(null);
  const bodyTextareaRef = useRef<HTMLTextAreaElement>(null);
  const lastFocusedFieldRef = useRef<"subject" | "body">("body");

  const activeTemplate = draft.templates[selectedKey];

  const sampleVariables = useMemo(() => {
    const vars: Record<string, string> = {};
    for (const meta of EMAIL_TEMPLATE_VARIABLES) {
      vars[meta.key] = meta.sampleValue;
    }
    return vars;
  }, []);

  const renderedPreview = useMemo(
    () =>
      renderEmailTemplate(
        {
          subject: activeTemplate.subject,
          body: activeTemplate.body,
        },
        sampleVariables
      ),
    [activeTemplate.subject, activeTemplate.body, sampleVariables]
  );

  const updateGlobalField = (
    field: "senderName" | "replyToEmail",
    value: string
  ) => {
    setDraftOverride((prev) => {
      const base = prev ?? emailSettings;
      return {
        ...base,
        [field]: value,
      };
    });
    setFeedback(null);
  };

  const updateActiveTemplate = (
    patch: Partial<EmailSettings["templates"][EmailTemplateKey]>
  ) => {
    setDraftOverride((prev) => {
      const base = prev ?? emailSettings;
      return {
        ...base,
        templates: {
          ...base.templates,
          [selectedKey]: {
            ...base.templates[selectedKey],
            ...patch,
            updatedAt: new Date().toISOString(),
          },
        },
      };
    });
    setFeedback(null);
  };

  const handleInsertMergeTag = (token: string) => {
    const targetField = lastFocusedFieldRef.current;

    if (targetField === "subject" && subjectInputRef.current) {
      const input = subjectInputRef.current;
      const start = input.selectionStart ?? activeTemplate.subject.length;
      const end = input.selectionEnd ?? activeTemplate.subject.length;
      const nextValue =
        activeTemplate.subject.slice(0, start) +
        token +
        activeTemplate.subject.slice(end);
      updateActiveTemplate({ subject: nextValue });
      requestAnimationFrame(() => {
        input.focus();
        const cursorPos = start + token.length;
        input.setSelectionRange(cursorPos, cursorPos);
      });
      return;
    }

    const textarea = bodyTextareaRef.current;
    if (textarea) {
      const start = textarea.selectionStart ?? activeTemplate.body.length;
      const end = textarea.selectionEnd ?? activeTemplate.body.length;
      const nextValue =
        activeTemplate.body.slice(0, start) +
        token +
        activeTemplate.body.slice(end);
      updateActiveTemplate({ body: nextValue });
      requestAnimationFrame(() => {
        textarea.focus();
        const cursorPos = start + token.length;
        textarea.setSelectionRange(cursorPos, cursorPos);
      });
    } else {
      updateActiveTemplate({ body: `${activeTemplate.body}${token}` });
    }
  };

  const handleResetTemplateToDefault = () => {
    const defaultTpl = DEFAULT_EMAIL_SETTINGS.templates[selectedKey];
    updateActiveTemplate({
      enabled: defaultTpl.enabled,
      subject: defaultTpl.subject,
      body: defaultTpl.body,
    });
    setFeedback({
      type: "success",
      text: `"${defaultTpl.name}" reset to default content. Click Save Settings to persist.`,
    });
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const senderName = draft.senderName.trim();
    const replyToEmail = draft.replyToEmail.trim();

    if (!senderName) {
      setFeedback({
        type: "error",
        text: "Sender Name is required.",
      });
      return;
    }

    if (!replyToEmail || !replyToEmail.includes("@")) {
      setFeedback({
        type: "error",
        text: "Please enter a valid Reply-To Email address.",
      });
      return;
    }

    for (const key of EMAIL_TEMPLATE_KEYS) {
      const tpl = draft.templates[key];
      if (!tpl.subject.trim() || !tpl.body.trim()) {
        setSelectedKey(key);
        setFeedback({
          type: "error",
          text: `Template "${tpl.name}" requires both a subject and a body.`,
        });
        return;
      }
    }

    setSaving(true);
    try {
      const now = new Date().toISOString();
      await saveEmailSettings({
        ...draft,
        id: "default",
        senderName,
        replyToEmail,
        updatedAt: now,
      });
      setDraftOverride(null);
      setFeedback({
        type: "success",
        text: "Email templates and sender settings saved.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to save email settings.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSaveSettings} className="space-y-6">
      {/* Global Email Settings Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Mail className="w-5 h-5 text-[#12458D]" />
              Email Templates &amp; Sender Settings
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Configure the global sender identity and customise automated
              transactional emails queued via Firebase.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {isDirty && (
              <span className="text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                Unsaved changes
              </span>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#12458D] hover:bg-[#0e3670] text-white text-sm font-semibold transition shadow-2xs disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-lg text-sm font-medium border ${
              feedback.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                : "bg-red-50 border-red-200 text-red-800"
            }`}
          >
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="email-sender-name"
              className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5"
            >
              Sender Name
            </label>
            <input
              id="email-sender-name"
              type="text"
              value={draft.senderName}
              onChange={(e) => updateGlobalField("senderName", e.target.value)}
              placeholder="FrostByte Refrigerated Trailers"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#12458D]/20 focus:border-[#12458D]"
            />
          </div>

          <div>
            <label
              htmlFor="email-reply-to"
              className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5"
            >
              Reply-To Email
            </label>
            <input
              id="email-reply-to"
              type="email"
              value={draft.replyToEmail}
              onChange={(e) =>
                updateGlobalField("replyToEmail", e.target.value)
              }
              placeholder="bookings@frostbyte.co.uk"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#12458D]/20 focus:border-[#12458D]"
            />
          </div>
        </div>
      </div>

      {/* Template Selector Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {EMAIL_TEMPLATE_KEYS.map((key) => {
          const tpl = draft.templates[key];
          const isSelected = selectedKey === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedKey(key)}
              className={`text-left p-4 rounded-xl border transition shadow-2xs ${
                isSelected
                  ? "bg-[#12458D] text-white border-[#12458D]"
                  : "bg-white text-slate-900 border-slate-200 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    isSelected
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {TEMPLATE_BADGES[key]}
                </span>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    tpl.enabled
                      ? isSelected
                        ? "bg-emerald-400/20 text-emerald-100"
                        : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : isSelected
                      ? "bg-white/10 text-slate-200"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {tpl.enabled ? "Enabled" : "Disabled"}
                </span>
              </div>
              <div className="text-sm font-bold leading-snug">{tpl.name}</div>
              <p
                className={`text-xs mt-1 line-clamp-2 ${
                  isSelected ? "text-sky-100" : "text-slate-500"
                }`}
              >
                {tpl.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Template Editor & Live Preview Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Editor Pane */}
        <div className="xl:col-span-7 bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {activeTemplate.name}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeTemplate.description}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={activeTemplate.enabled}
                  onChange={(e) =>
                    updateActiveTemplate({ enabled: e.target.checked })
                  }
                  className="sr-only peer"
                />
                <span className="relative w-10 h-5 bg-slate-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[#12458D]/25 rounded-full peer peer-checked:bg-emerald-600 transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-5" />
                <span className="text-xs font-semibold text-slate-700">
                  {activeTemplate.enabled ? "Enabled" : "Disabled"}
                </span>
              </label>

              <button
                type="button"
                onClick={handleResetTemplateToDefault}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Template to Default
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="template-subject"
              className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5"
            >
              Subject Line
            </label>
            <input
              ref={subjectInputRef}
              id="template-subject"
              type="text"
              value={activeTemplate.subject}
              onFocus={() => {
                lastFocusedFieldRef.current = "subject";
              }}
              onChange={(e) =>
                updateActiveTemplate({ subject: e.target.value })
              }
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#12458D]/20 focus:border-[#12458D]"
            />
          </div>

          {/* Clickable Merge-Tag Chips */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#12458D]" />
                Merge Tags (click to insert)
              </span>
              <span className="text-[11px] text-slate-400">
                Inserts at cursor in Subject or Body
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {EMAIL_TEMPLATE_VARIABLES.map((variable) => (
                <button
                  key={variable.key}
                  type="button"
                  title={`${variable.label}: ${variable.description} (e.g. ${variable.sampleValue})`}
                  onClick={() => handleInsertMergeTag(variable.token)}
                  className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-[#12458D]/10 hover:text-[#12458D] border border-slate-200 hover:border-[#12458D]/30 text-xs font-mono text-slate-700 transition"
                >
                  {variable.token}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="template-body"
              className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5"
            >
              Email Body
            </label>
            <textarea
              ref={bodyTextareaRef}
              id="template-body"
              rows={14}
              value={activeTemplate.body}
              onFocus={() => {
                lastFocusedFieldRef.current = "body";
              }}
              onChange={(e) => updateActiveTemplate({ body: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#12458D]/20 focus:border-[#12458D]"
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <span className="text-xs text-slate-400">
              Template key: <code className="font-mono">{selectedKey}</code>
            </span>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#12458D] hover:bg-[#0e3670] text-white text-sm font-semibold transition shadow-2xs disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving..." : "Save Settings"}
            </button>
          </div>
        </div>

        {/* Live Rendered Preview Pane */}
        <div className="xl:col-span-5 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-[#12458D]" />
                Live Rendered Preview
              </h3>
              <p className="text-[11px] text-slate-500">
                Sample data: Charlotte Bennett &bull; FB-2026-1042
              </p>
            </div>

            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setPreviewMode("html")}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition flex items-center gap-1 ${
                  previewMode === "html"
                    ? "bg-[#12458D] text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Eye className="w-3 h-3" />
                HTML
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode("text")}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition flex items-center gap-1 ${
                  previewMode === "text"
                    ? "bg-[#12458D] text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Code2 className="w-3 h-3" />
                Plain Text
              </button>
            </div>
          </div>

          <div className="px-5 py-3 border-b border-slate-100 bg-white space-y-1 text-xs">
            <div className="flex gap-2">
              <span className="font-semibold text-slate-500 w-16 shrink-0">
                From:
              </span>
              <span className="text-slate-800 truncate">
                {draft.senderName || "FrostByte"} &lt;
                {draft.replyToEmail || "bookings@frostbyte.co.uk"}&gt;
              </span>
            </div>
            <div className="flex gap-2">
              <span className="font-semibold text-slate-500 w-16 shrink-0">
                Subject:
              </span>
              <span className="font-semibold text-slate-900">
                {renderedPreview.subject || "(No subject)"}
              </span>
            </div>
          </div>

          {previewMode === "html" ? (
            <iframe
              title="Email Template Preview"
              srcDoc={renderedPreview.html}
              sandbox=""
              className="w-full h-[520px] bg-slate-100 border-0"
            />
          ) : (
            <pre className="p-5 text-xs text-slate-700 font-mono whitespace-pre-wrap leading-relaxed bg-slate-50 h-[520px] overflow-y-auto">
              {renderedPreview.text}
            </pre>
          )}
        </div>
      </div>
    </form>
  );
}
