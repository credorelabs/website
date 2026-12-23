"use client";

import { useId, useMemo, useRef, useState } from "react";
import axios from "axios";

import ArrowForward from "@mui/icons-material/ArrowForward";
import Autorenew from "@mui/icons-material/Autorenew";
import ChatBubbleOutlineOutlined from "@mui/icons-material/ChatBubbleOutlineOutlined";
import Check from "@mui/icons-material/Check";
import BusinessOutlined from "@mui/icons-material/BusinessOutlined";
import CheckCircle from "@mui/icons-material/CheckCircle";
import CheckCircleOutlined from "@mui/icons-material/CheckCircleOutlined";
import CloudUploadOutlined from "@mui/icons-material/CloudUploadOutlined";
import Close from "@mui/icons-material/Close";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import EmailOutlined from "@mui/icons-material/EmailOutlined";
import ErrorOutlined from "@mui/icons-material/ErrorOutlined";
import EventOutlined from "@mui/icons-material/EventOutlined";
import HighlightOffOutlined from "@mui/icons-material/HighlightOffOutlined";
import HourglassEmptyOutlined from "@mui/icons-material/HourglassEmptyOutlined";
import InsertDriveFileOutlined from "@mui/icons-material/InsertDriveFileOutlined";
import LanguageOutlined from "@mui/icons-material/LanguageOutlined";
import LockOutlined from "@mui/icons-material/LockOutlined";
import ManageSearchOutlined from "@mui/icons-material/ManageSearchOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import SecurityOutlined from "@mui/icons-material/SecurityOutlined";
import Tag from "@mui/icons-material/Tag";
import VerifiedUserOutlined from "@mui/icons-material/VerifiedUserOutlined";
import Header from "../Header";

/* ---------------- Config ---------------- */

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_JUSTIFICATION = 1000;
const MIN_JUSTIFICATION = 20;
const MIN_SLUG_LENGTH = 3;
const MAX_SLUG_LENGTH = 50;

const ACCEPTED_TYPES = {
  "application/pdf": "PDF",
  "application/msword": "DOC",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "DOCX",
  "image/jpeg": "JPG",
  "image/png": "PNG",
};

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
const APPLICATION_API_URL = API_BASE_URL ? `${API_BASE_URL}/tenant/customer/applications/apply` : "";
const APPLICATION_STATUS_API_URL = API_BASE_URL ? `${API_BASE_URL}/tenant/customer/applications/status` : "";

const INITIAL_FORM = {
  requestedName: "",
  requestedSlug: "",
  requestedLoginEmail: "",
  requestedDomain: "",
  businessJustification: "",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DOMAIN_RE = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const ONBOARDING_STEPS = [
  { title: "KYB review", description: "Compliance reviews your organisation and documents.", icon: DescriptionOutlined },
  { title: "Approval", description: "Your administrator receives next steps by email.", icon: EmailOutlined },
  { title: "Registration", description: "Register your organisation and set up the workspace.", icon: LockOutlined },
  { title: "Domain check", description: "Verify domain ownership to activate access.", icon: SecurityOutlined },
];

/* ---------------- Helpers ---------------- */

const cx = (...c) => c.filter(Boolean).join(" ");

const generateSlug = (value = "") =>
  value
    .toLowerCase()
    .trim()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, "");

const normalizeDomain = (value = "") =>
  value.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/[/?#].*$/, "");

const formatDate = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

const formatStatus = (s = "") =>
  s.toLowerCase().split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

const STATUS_STYLE = {
  PENDING_APPROVAL: "bg-amber-50 text-amber-800 ring-amber-200",
  APPROVED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  REJECTED: "bg-rose-50 text-rose-800 ring-rose-200",
  UNDER_REVIEW: "bg-sky-50 text-sky-800 ring-sky-200",
};
const getStatusStyle = (s) => STATUS_STYLE[s] || "bg-slate-100 text-slate-700 ring-slate-200";

const extractApiError = (error, fallback) => {
  const msg = error.response?.data?.message || error.response?.data?.data?.message || error.message;
  return Array.isArray(msg) ? msg.join(", ") : msg || fallback;
};

function validate(form) {
  const errors = {};
  const name = form.requestedName.trim();
  const slug = form.requestedSlug.trim();
  const email = form.requestedLoginEmail.trim();
  const domain = normalizeDomain(form.requestedDomain);
  const justification = form.businessJustification.trim();

  if (!name) errors.requestedName = "Enter the registered legal name of your organisation.";
  else if (name.length < 2) errors.requestedName = "Organisation name must contain at least 2 characters.";

  if (!slug) errors.requestedSlug = "Enter an organisation slug.";
  else if (slug.length < MIN_SLUG_LENGTH || slug.length > MAX_SLUG_LENGTH)
    errors.requestedSlug = `Slug must be between ${MIN_SLUG_LENGTH} and ${MAX_SLUG_LENGTH} characters.`;
  else if (!SLUG_RE.test(slug)) errors.requestedSlug = "Use lowercase letters, numbers and single hyphens only.";

  if (!email) errors.requestedLoginEmail = "Enter the primary administrator's email address.";
  else if (!EMAIL_RE.test(email)) errors.requestedLoginEmail = "Enter a valid email address.";

  if (!domain) errors.requestedDomain = "Enter your organisation's custom domain.";
  else if (!DOMAIN_RE.test(domain)) errors.requestedDomain = "Enter a valid domain, such as portal.company.com.";

  if (!justification) errors.businessJustification = "Briefly describe how you will use the platform.";
  else if (justification.length < MIN_JUSTIFICATION)
    errors.businessJustification = `Add at least ${MIN_JUSTIFICATION} characters.`;

  return errors;
}

/* ---------------- Primitives ---------------- */


const inputBase =
  "w-full h-[38px] rounded-md border bg-white py-2 text-[13px] leading-5 text-slate-900 placeholder:text-slate-400 outline-none transition-all duration-150 focus-visible:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50";

const inputState = (error) =>
  error
    ? "border-rose-300 focus-visible:border-rose-500 focus-visible:ring-rose-500/10"
    : "border-slate-200 hover:border-slate-300 focus-visible:border-teal-700 focus-visible:ring-teal-700/10";


function Field({ id, label, optional, error, hint, aside, children }) {
  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-[12px] font-semibold tracking-[-0.01em] text-slate-700"
        >
          {label}
          {optional ? (
            <span className="ml-1 font-normal text-slate-400">
              (optional)
            </span>
          ) : (
            <span className="ml-0.5 text-teal-700">*</span>
          )}
        </label>
        {aside}
      </div>

      {children}

      {error ? (
        <p
          id={`${id}-error`}
          className="mt-1 flex items-center gap-1 text-[11px] font-medium text-rose-600"
        >
          <ErrorOutlined sx={{ fontSize: 13 }} />
          {error}
        </p>
      ) : hint ? (
        <p
          id={`${id}-hint`}
          className="mt-1 text-[10px] leading-4 text-slate-500"
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}


function TextInput({
  id,
  icon: Icon,
  error,
  valid,
  hint,
  mono,
  className,
  ...props
}) {
  const ok = valid && !error;

  return (
    <div className="relative">
      {Icon && (
        <Icon
          aria-hidden="true"
          sx={{ fontSize: 16 }}
          className={cx(
            "pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2",
            error
              ? "text-rose-400"
              : ok
                ? "text-teal-700"
                : "text-slate-400"
          )}
        />
      )}

      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          error ? `${id}-error` : hint ? `${id}-hint` : undefined
        }
        className={cx(
          inputBase,
          Icon ? "pl-8" : "pl-3",
          ok ? "pr-8" : "pr-3",
          mono && "font-mono text-[12px]",
          inputState(!!error),
          className
        )}
        {...props}
      />

      {ok && (
        <CheckCircleOutlined
          aria-hidden="true"
          sx={{ fontSize: 15 }}
          className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-emerald-600"
        />
      )}
    </div>
  );
}


/* Horizontal route-style stepper — replaces the long vertical lists */
function Stepper({ tone = "dark", activeIndex = 0 }) {
  const dark = tone === "dark";
  return (
    <ol className="grid grid-cols-4 gap-2">
      {ONBOARDING_STEPS.map(({ title, description, icon: Icon }, i) => {
        const active = i === activeIndex;
        const done = i < activeIndex;
        return (
          <li key={title} className="relative min-w-0" title={description}>
            {i < ONBOARDING_STEPS.length - 1 && (
              <span
                aria-hidden="true"
                className={cx(
                  "absolute left-[calc(50%+20px)] right-[calc(-50%+20px)] top-[17px] h-px",
                  dark ? "bg-white/15" : "bg-slate-200",
                  done && (dark ? "bg-teal-300/60" : "bg-teal-600"),
                )}
              />
            )}
            <div className="flex flex-col items-center text-center">
              <span
                className={cx(
                  "relative z-10 flex h-9 w-9 items-center justify-center rounded-full border",
                  active
                    ? dark
                      ? "border-teal-300 bg-teal-300 text-[#0b2e30] shadow-[0_0_0_5px_rgba(94,234,212,0.15)]"
                      : "border-teal-700 bg-teal-700 text-white shadow-[0_0_0_5px_rgba(15,118,110,0.12)]"
                    : dark
                      ? "border-white/15 bg-[#0b2e30] text-teal-100/60"
                      : "border-slate-200 bg-white text-slate-400",
                )}
              >
                <Icon sx={{ fontSize: 17 }} />
              </span>
              <p className={cx("mt-2 text-[12px] font-semibold", dark ? (active ? "text-white" : "text-teal-50/70") : active ? "text-slate-900" : "text-slate-500")}>
                {title}
              </p>
              <p className={cx("mt-0.5 hidden text-[12px] font-normal leading-4 med:block", dark ? "text-teal-50/75" : "text-slate-400")}>
                {description}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function FileUpload({ files, onChange }) {
  const inputId = useId();
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");

  const addFiles = (list) => {
    if (!list?.length) return;
    const accepted = [];
    const problems = [];
    Array.from(list).forEach((file) => {
      if (!ACCEPTED_TYPES[file.type]) problems.push(`${file.name} is not a supported format.`);
      else if (file.size > MAX_FILE_SIZE) problems.push(`${file.name} is larger than 10 MB.`);
      else if (![...files, ...accepted].some((f) => f.name === file.name && f.size === file.size)) accepted.push(file);
    });
    setError(problems.join(" "));
    if (accepted.length) onChange([...files, ...accepted]);
  };

  return (
    <div>
      <label
        htmlFor={inputId}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); }}
        className={cx(
          "flex cursor-pointer items-center gap-3 rounded-lg border border-dashed px-4 py-3.5 transition focus-within:ring-4 focus-within:ring-teal-700/10",
          dragging ? "border-teal-600 bg-teal-50" : "border-slate-300 bg-slate-50/70 hover:border-teal-600/60 hover:bg-teal-50/40",
        )}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-teal-700 ring-1 ring-slate-200">
          <CloudUploadOutlined sx={{ fontSize: 19 }} />
        </span>
        <span className="min-w-0 text-left">
          <span className="block text-[13px] font-medium text-slate-800">
            <span className="font-semibold text-teal-700 underline underline-offset-2">Browse</span> or drop files here
          </span>
          <span className="block text-[11px] text-slate-500">PDF, DOC, DOCX, JPG or PNG, up to 10 MB each</span>
        </span>
        <input
          id={inputId}
          type="file"
          multiple
          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
          className="sr-only"
          onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }}
        />
      </label>

      {error && <p className="mt-2 text-xs font-medium text-rose-600" role="alert">{error}</p>}

      {files.length > 0 && (
        <ul className="mt-2 max-h-36 space-y-1.5 overflow-y-auto pr-1">
          {files.map((file, i) => (
            <li key={`${file.name}-${file.size}`} className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
              <InsertDriveFileOutlined sx={{ fontSize: 16 }} className="shrink-0 text-teal-700" />
              <p className="min-w-0 flex-1 truncate text-xs font-medium text-slate-800">{file.name}</p>
              <span className="shrink-0 text-[11px] tabular-nums text-slate-400">
                {ACCEPTED_TYPES[file.type]},{" "}
                {file.size < 1024 * 1024 ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `${(file.size / 1024 / 1024).toFixed(1)} MB`}
              </span>
              <button
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={() => { onChange(files.filter((_, idx) => idx !== i)); setError(""); }}
                className="rounded p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
              >
                <Close sx={{ fontSize: 15 }} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------------- Application record (shared by status + success views) ---------------- */

const STATUS_META = {
  PENDING_APPROVAL: {
    icon: HourglassEmptyOutlined,
    title: "Awaiting review",
    body: "Your application is in the compliance queue. We will email your administrator as soon as a decision is made.",
    banner: "border-amber-200 bg-amber-50/70 text-amber-900",
    iconBox: "bg-amber-100 text-amber-700",
  },
  UNDER_REVIEW: {
    icon: ManageSearchOutlined,
    title: "Under review",
    body: "A reviewer is checking your organisation details and documents. No action is needed from you right now.",
    banner: "border-sky-200 bg-sky-50/70 text-sky-900",
    iconBox: "bg-sky-100 text-sky-700",
  },
  APPROVED: {
    icon: CheckCircleOutlined,
    title: "Approved",
    body: "Check your administrator inbox for the registration link to set up your workspace.",
    banner: "border-emerald-200 bg-emerald-50/70 text-emerald-900",
    iconBox: "bg-emerald-100 text-emerald-700",
  },
  REJECTED: {
    icon: HighlightOffOutlined,
    title: "Not approved",
    body: "The reviewer's remarks explain the decision. You can contact support or submit a new application.",
    banner: "border-rose-200 bg-rose-50/70 text-rose-900",
    iconBox: "bg-rose-100 text-rose-700",
  },
};

const STATE_CAPTION = { done: "Completed", current: "In progress", failed: "Declined", upcoming: "Pending" };

function getStageStates(status) {
  if (status === "APPROVED") return ["done", "done", "current", "upcoming"];
  if (status === "REJECTED") return ["done", "failed", "upcoming", "upcoming"];
  return ["current", "upcoming", "upcoming", "upcoming"];
}

const getInitials = (name = "") =>
  name.replace(/[^a-zA-Z0-9 ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "OR";

function StatusPill({ status }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ring-1", getStatusStyle(status))}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {formatStatus(status)}
    </span>
  );
}

/* Progress tracker driven by the real application status */
function StageTracker({ status }) {
  const states = getStageStates(status);
  return (
    <ol className="flex">
      {ONBOARDING_STEPS.map(({ title, icon: Icon }, i) => {
        const s = states[i];
        const next = states[i + 1];
        return (
          <li key={title} className="relative flex flex-1 flex-col items-center text-center">
            {i < ONBOARDING_STEPS.length - 1 && (
              <span
                aria-hidden="true"
                className={cx(
                  "absolute left-1/2 top-[18px] h-0.5 w-full",
                  s === "done" && next !== "upcoming" ? "bg-teal-600" : "bg-slate-200",
                )}
              />
            )}
            <span
              className={cx(
                "relative z-10 flex h-9 w-9 items-center justify-center rounded-full",
                s === "done" && "bg-teal-700 text-white",
                s === "current" && "bg-white text-teal-700 ring-2 ring-teal-700 shadow-[0_0_0_6px_rgba(15,118,110,0.12)]",
                s === "failed" && "bg-rose-600 text-white",
                s === "upcoming" && "bg-white text-slate-400 ring-1 ring-slate-200",
              )}
            >
              {s === "done" ? <Check sx={{ fontSize: 18 }} /> : s === "failed" ? <Close sx={{ fontSize: 18 }} /> : <Icon sx={{ fontSize: 17 }} />}
            </span>
            <p className={cx("mt-2.5 px-1 text-[12px] font-semibold leading-4", s === "upcoming" ? "text-slate-400" : "text-slate-900")}>
              {title}
            </p>
            <p
              className={cx(
                "mt-0.5 text-[11px]",
                s === "current" ? "font-medium text-teal-700" : s === "failed" ? "font-medium text-rose-600" : "text-slate-400",
              )}
            >
              {STATE_CAPTION[s]}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

/* Tiled detail grid: hairline-separated cells, each with an icon */
function DetailGrid({ items }) {
  const list = items.filter((x) => x.value);
  return (
    <dl className="grid gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sml:grid-cols-2">
      {list.map(({ label, value, icon: Icon, mono }, i) => (
        <div
          key={label}
          className={cx("flex items-center gap-3 bg-white px-4 py-3.5", list.length % 2 && i === list.length - 1 && "sml:col-span-2")}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-50 text-slate-500 ring-1 ring-slate-200/80">
            <Icon sx={{ fontSize: 17 }} />
          </span>
          <div className="min-w-0">
            <dt className="text-[11px] font-medium text-slate-500">{label}</dt>
            <dd title={value} className={cx("mt-0.5 truncate text-[13px] font-semibold text-slate-900", mono && "font-mono text-[12.5px]")}>
              {value}
            </dd>
          </div>
        </div>
      ))}
    </dl>
  );
}

/* Vertical activity log for dates */
function ActivityLog({ events }) {
  const list = events.filter((e) => e.date);
  if (!list.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <h5 className="text-[13px] font-semibold text-slate-900">Activity</h5>
      <ol className="mt-3">
        {list.map(({ label, date }, i) => (
          <li key={label} className="relative flex gap-3 pb-4 last:pb-0">
            {i < list.length - 1 && <span aria-hidden="true" className="absolute left-[4.5px] top-3 h-full w-px bg-slate-200" />}
            <span className={cx("relative mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ring-4 ring-white", i === list.length - 1 ? "bg-teal-600" : "bg-slate-300")} />
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-800">{label}</p>
              <p className="text-[11px] tabular-nums text-slate-500">{formatDate(date)}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

function StatusBanner({ status }) {
  const meta = STATUS_META[status];
  if (!meta) return null;
  const Icon = meta.icon;
  return (
    <div className={cx("flex items-start gap-3 rounded-xl border px-4 py-3.5", meta.banner)}>
      <span className={cx("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", meta.iconBox)}>
        <Icon sx={{ fontSize: 18 }} />
      </span>
      <div>
        <p className="text-sm font-semibold">{meta.title}</p>
        <p className="mt-0.5 text-xs leading-5 opacity-80">{meta.body}</p>
      </div>
    </div>
  );
}

function ApplicationRecord({ app }) {
  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_12px_32px_-20px_rgba(11,46,48,0.35)]">
      <header className="flex flex-wrap items-center gap-4 px-5 pt-4 sml:px-6">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0b2e30] text-sm font-bold text-teal-200">
          {getInitials(app.requestedName)}
        </span>
        <div className="min-w-0 flex-1">
          <h4 className="truncate text-base font-semibold text-slate-900">{app.requestedName || "Organisation application"}</h4>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {app.requestedSlug && (
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">{app.requestedSlug}</span>
            )}
            {app.requestedDomain && (
              <span className="rounded-md bg-teal-50 px-2 py-0.5 font-mono text-[11px] text-teal-800">{app.requestedDomain}</span>
            )}
          </div>
        </div>
        <StatusPill status={app.status} />
      </header>

      <div className="space-y-4 p-5 pt-0 sml:p-6">
        <StatusBanner status={app.status} />

        <div className="grid gap-4 med:grid-cols-2">
          <DetailGrid
            items={[
              { label: "Organisation", value: app.requestedName, icon: BusinessOutlined },
              { label: "Administrator email", value: app.requestedLoginEmail, icon: EmailOutlined },
              { label: "Organisation slug", value: app.requestedSlug, icon: Tag, mono: true },
              { label: "Requested domain", value: app.requestedDomain, icon: LanguageOutlined, mono: true },
            ]}
          />
          <ActivityLog
            events={[
              { label: "Application submitted", date: app.createdAt },
              { label: "Reviewed", date: app.reviewedAt },
              { label: "Last updated", date: app.updatedAt },
            ]}
          />
        </div>

        {app.reviewRemarks && (
          <figure className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <figcaption className="flex items-center gap-2 text-[13px] font-semibold text-slate-900">
              <ChatBubbleOutlineOutlined sx={{ fontSize: 16 }} className="text-teal-700" />
              Reviewer remarks
            </figcaption>
            <blockquote className="mt-2 border-l-2 border-teal-600 pl-3 text-[13px] leading-6 text-slate-700">
              {app.reviewRemarks}
            </blockquote>
          </figure>
        )}
      </div>
    </article>
  );
}

/* ---------------- Status lookup (tab panel) ---------------- */

function StatusPanel({ statusEmail, setStatusEmail, statusLoading, statusError, statusResult, onSubmit }) {
  return (
    <div className="space-y-6 p-5 sml:p-8">
      <div className="grid items-end gap-4 med:grid-cols-[1fr_1.3fr]">
        <div>
          <h3 className="text-lg font-semibold tracking-tight text-slate-900">Track your application</h3>
          <p className="mt-1 text-sm font-normal text-slate-600">
            Use the administrator email from your application to see its current stage.
          </p>
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-2.5 sml:flex-row">
          <div className="flex-1 col-span-2">
            <label htmlFor="statusEmail" className="sr-only">Administrator email</label>
            <TextInput
              id="statusEmail"
              icon={EmailOutlined}
              type="email"
              autoComplete="email"
              placeholder="admin@company.com"
              value={statusEmail}
              onChange={(e) => setStatusEmail(e.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={statusLoading || !EMAIL_RE.test(statusEmail.trim())}
            className="inline-flex my-auto h-[42px] items-center justify-center gap-2 rounded-lg bg-teal-700 p-5 text-sm font-semibold text-white transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-700/20 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {statusLoading ? <Autorenew sx={{ fontSize: 17 }} className="animate-spin" /> : <SearchOutlined sx={{ fontSize: 17 }} />}
            {statusLoading ? "Checking..." : "Check status"}
          </button>
        </form>
      </div>

      {statusError && (
        <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-800">
          <ErrorOutlined sx={{ fontSize: 18 }} className="mt-px shrink-0 text-rose-600" />
          {statusError}
        </div>
      )}

      {statusResult ? (
        <ApplicationRecord app={statusResult} />
      ) : statusLoading ? (
        <div className="animate-pulse space-y-3 rounded-2xl border border-slate-200 p-6" aria-hidden="true">
          <div className="flex items-center gap-4">
            <div className="h-11 w-11 rounded-xl bg-slate-200" />
            <div className="h-4 w-48 rounded bg-slate-200" />
          </div>
          <div className="h-16 rounded-xl bg-slate-100" />
          <div className="grid gap-3 sml:grid-cols-2">
            <div className="h-14 rounded-xl bg-slate-100" />
            <div className="h-14 rounded-xl bg-slate-100" />
          </div>
        </div>
      ) : (
        !statusError && (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 px-6 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-teal-700 ring-1 ring-slate-200">
              <ManageSearchOutlined sx={{ fontSize: 24 }} />
            </span>
            <p className="mt-3 text-sm font-semibold text-slate-800">Your application record will appear here</p>
            <p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">
              You will see its stage, the details we received and any remarks from the reviewer.
            </p>
          </div>
        )
      )}
    </div>
  );
}


/* ---------------- Shared page shell ---------------- */

function Shell({ hero, children }) {
  return (
    <div>
      <Header/>
      <section className="relative isolate overflow-hidden bg-[#0b2e30] pb-24 pt-10 text-white sml:pt-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07]"
          style={{
            backgroundImage: "linear-gradient(#99f6e4 1px, transparent 1px), linear-gradient(90deg, #99f6e4 1px, transparent 1px)",
            backgroundSize: "44px 44px",
            maskImage: "radial-gradient(ellipse at 70% 0%, black 30%, transparent 75%)",
          }}
        />
        <div className="mx-auto max-w-5xl px-4 sml:px-6">{hero}</div>
      </section>
      <main className="relative mx-auto -mt-16 max-w-5xl px-4 pb-10 sml:px-6">{children}</main>
    </div>
  );
}

/* ---------------- Success view ---------------- */

function SuccessView({ form, result, onTrack }) {
  const app = result.application;
  const status = app.status || "PENDING_APPROVAL";
  const count = app.supportingDocumentCount ?? 0;
  const reference = app.applicationNumber || app.referenceId || app.id || app._id;
  const [copied, setCopied] = useState(false);

  const copyReference = async () => {
    try {
      await navigator.clipboard.writeText(String(reference));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable: ignore */
    }
  };

  return (
    <Shell
      hero={
        <div className="flex flex-col items-start gap-5 sml:flex-row sml:items-center">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-teal-300 text-[#0b2e30] shadow-[0_0_0_8px_rgba(94,234,212,0.12)]">
            <CheckCircle sx={{ fontSize: 30 }} />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold tracking-tight sml:text-[30px]">Application submitted</h1>
            <p className="mt-1.5 max-w-xl text-sm leading-6 text-teal-50/75">{result.message}</p>
          </div>
          {reference && (
            <div className="rounded-xl bg-white/[0.06] px-4 py-3 ring-1 ring-white/10">
              <p className="text-[11px] text-teal-100/60">Application reference</p>
              <div className="mt-0.5 flex items-center gap-2">
                <span className="font-mono text-sm font-semibold text-white">{reference}</span>
                <button
                  type="button"
                  onClick={copyReference}
                  aria-label="Copy application reference"
                  className="rounded-md p-1 text-teal-200 transition hover:bg-white/10"
                >
                  {copied ? <Check sx={{ fontSize: 16 }} /> : <ContentCopyOutlined sx={{ fontSize: 15 }} />}
                </button>
              </div>
            </div>
          )}
        </div>
      }
    >
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_20px_50px_-28px_rgba(11,46,48,0.35)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sml:px-8">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Onboarding progress</h2>
            <p className="text-xs text-slate-500">Submitted {formatDate(app.createdAt)}</p>
          </div>
          <StatusPill status={status} />
        </div>

        <div className="border-b border-slate-100 bg-slate-50/60 px-3 py-7 sml:px-10">
          <StageTracker status={status} />
        </div>

        <div className="grid gap-8 p-5 sml:p-8 lg:grid-cols-[1.35fr_1fr]">
          <section>
            <h3 className="mb-3 text-sm font-semibold text-slate-900">What we received</h3>
            <DetailGrid
              items={[
                { label: "Legal organisation name", value: app.requestedName || form.requestedName, icon: BusinessOutlined },
                { label: "Administrator email", value: form.requestedLoginEmail, icon: EmailOutlined },
                { label: "Organisation slug", value: app.requestedSlug || form.requestedSlug, icon: Tag, mono: true },
                { label: "Requested domain", value: normalizeDomain(form.requestedDomain), icon: LanguageOutlined, mono: true },
                { label: "Supporting documents", value: `${count} ${count === 1 ? "document" : "documents"} received`, icon: DescriptionOutlined },
                { label: "Submitted on", value: formatDate(app.createdAt), icon: EventOutlined },
              ]}
            />
          </section>

          <section>
            <h3 className="mb-3 text-sm font-semibold text-slate-900">What happens next</h3>
            <ol className="space-y-0">
              {ONBOARDING_STEPS.map(({ title, description }, i) => (
                <li key={title} className="relative flex gap-3.5 pb-5 last:pb-0">
                  {i < ONBOARDING_STEPS.length - 1 && (
                    <span aria-hidden="true" className="absolute left-[13px] top-8 h-[calc(100%-28px)] w-px bg-slate-200" />
                  )}
                  <span
                    className={cx(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                      i === 0 ? "bg-teal-700 text-white" : "bg-slate-100 text-slate-500",
                    )}
                  >
                    {i + 1}
                  </span>
                  <div className="pt-0.5">
                    <p className="text-[13px] font-semibold text-slate-900">
                      {title}
                      {i === 0 && <span className="ml-2 rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700">Now</span>}
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-slate-500">{description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="flex flex-col gap-4 border-t border-slate-200 bg-slate-50/80 px-5 py-4 sml:flex-row sml:items-center sml:justify-between sml:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 ring-1 ring-teal-100">
              <EmailOutlined sx={{ fontSize: 18 }} />
            </span>
            <p className="min-w-0 text-xs leading-5 text-slate-600">
              Updates will be sent to{" "}
              <span className="break-all font-semibold text-slate-900">{form.requestedLoginEmail}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onTrack}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-teal-700 bg-white px-5 py-2.5 text-sm font-semibold text-teal-800 transition hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-700/20"
          >
            <SearchOutlined sx={{ fontSize: 17 }} />
            Track this application
          </button>
        </div>
      </div>
    </Shell>
  );
}


/* ---------------- Main page ---------------- */

export default function TenantApplicationPage() {
  const [tab, setTab] = useState("apply");
  const [form, setForm] = useState(INITIAL_FORM);
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [result, setResult] = useState(null);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);

  const [statusEmail, setStatusEmail] = useState("");
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [statusResult, setStatusResult] = useState(null);

  const formRef = useRef(null);

  const fieldStatus = useMemo(
    () => ({
      nameValid: form.requestedName.trim().length > 1,
      slugValid:
        form.requestedSlug.length >= MIN_SLUG_LENGTH &&
        form.requestedSlug.length <= MAX_SLUG_LENGTH &&
        SLUG_RE.test(form.requestedSlug),
      emailValid: EMAIL_RE.test(form.requestedLoginEmail.trim()),
      domainValid: DOMAIN_RE.test(normalizeDomain(form.requestedDomain)),
    }),
    [form],
  );

  const setField = (field, value) => {
    setForm((p) => ({ ...p, [field]: value }));
    setErrors((p) => ({ ...p, [field]: "" }));
  };

  const handleOrganisationNameChange = (value) => {
    setForm((p) => ({ ...p, requestedName: value, requestedSlug: slugManuallyEdited ? p.requestedSlug : generateSlug(value) }));
    setErrors((p) => ({ ...p, requestedName: "", requestedSlug: "" }));
  };

  const handleSlugChange = (value) => {
    setSlugManuallyEdited(true);
    setField("requestedSlug", generateSlug(value));
  };

  const resetSlug = () => {
    setSlugManuallyEdited(false);
    setField("requestedSlug", generateSlug(form.requestedName));
  };

  const blurValidate = (field) => {
    const message = validate(form)[field];
    if (message) setErrors((p) => ({ ...p, [field]: message }));
  };

  const handleDomainBlur = () => {
    const cleaned = normalizeDomain(form.requestedDomain);
    if (cleaned !== form.requestedDomain) setField("requestedDomain", cleaned);
    const message = validate({ ...form, requestedDomain: cleaned }).requestedDomain;
    if (message) setErrors((p) => ({ ...p, requestedDomain: message }));
  };

  const handleStatusLookup = async (event) => {
    event.preventDefault();
    setStatusError("");
    setStatusResult(null);

    const email = statusEmail.trim();
    if (!EMAIL_RE.test(email)) return setStatusError("Enter a valid email address.");
    if (!APPLICATION_STATUS_API_URL) return setStatusError("API configuration is missing. Set NEXT_PUBLIC_API_URL.");

    try {
      setStatusLoading(true);
      // Assumes the status endpoint accepts an email query parameter.
      const response = await axios.get(APPLICATION_STATUS_API_URL, {
        params: { email },
        headers: { Accept: "application/json" },
      });
      const payload = response.data?.data ?? response.data;
      const application = payload?.application ?? payload;
      if (!application?.status) throw new Error(payload?.message || "No application details were returned.");
      setStatusResult(application);
    } catch (error) {
      console.error("Application status lookup error:", error);
      setStatusError(extractApiError(error, "Could not retrieve your application status. Try again."));
    } finally {
      setStatusLoading(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitError("");

    const nextErrors = validate(form);
    setErrors(nextErrors);
    const firstInvalid = Object.keys(nextErrors)[0];
    if (firstInvalid) {
      formRef.current?.querySelector(`#${firstInvalid}`)?.focus();
      return;
    }
    if (!APPLICATION_API_URL) return setSubmitError("API configuration is missing. Set NEXT_PUBLIC_API_URL.");

    try {
      setSubmitting(true);
      const body = new FormData();
      body.append("requestedName", form.requestedName.trim());
      body.append("requestedSlug", form.requestedSlug.trim());
      body.append("requestedLoginEmail", form.requestedLoginEmail.trim());
      body.append("requestedDomain", normalizeDomain(form.requestedDomain));
      body.append("businessJustification", form.businessJustification.trim());
      files.forEach((file) => body.append("documents", file));

      const response = await axios.post(APPLICATION_API_URL, body, { headers: { Accept: "application/json" } });
      const payload = response.data?.data ?? response.data;
      const application = payload?.application;
      if (!application) {
        throw new Error("The server returned an unexpected response. Contact support if your application was submitted.");
      }

      setResult({
        message: payload.message || "Your application has been submitted and is pending review.",
        application,
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      console.error("Application submission error:", error);
      setSubmitError(extractApiError(error, "Could not submit your application. Try again."));
    } finally {
      setSubmitting(false);
    }
  };

  const trackSubmittedApplication = () => {
    const email = form.requestedLoginEmail.trim();
    setResult(null);
    setForm(INITIAL_FORM);
    setFiles([]);
    setErrors({});
    setSlugManuallyEdited(false);
    setStatusEmail(email);
    setStatusError("");
    setStatusResult(null);
    setTab("status");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (result) return <SuccessView form={form} result={result} onTrack={trackSubmittedApplication} />;

  const remaining = MAX_JUSTIFICATION - form.businessJustification.length;
  const justLen = form.businessJustification.trim().length;

  return (
    <Shell
      hero={
        <div className="grid items-center gap-8 mx-auto max-w-screen-dsk lg:grid-cols-[1fr_1.15fr]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-teal-300/10 px-3 py-1 text-xs font-medium text-teal-200 ring-1 ring-teal-300/20">
              <VerifiedUserOutlined sx={{ fontSize: 14 }} /> Enterprise onboarding
            </p>
            <h1 className="mt-4 text-[28px] text-white font-bold leading-tight tracking-tight sml:text-[34px]">
              Request a Credore workspace
            </h1>
            <p className="mt-2.5 max-w-xl text-sm text-teal-50/70">
              A dedicated trade workspace on your own domain, with controlled administration and secure document
              workflows. Applications are reviewed before registration opens.
            </p>
          </div>
          <Stepper tone="dark" activeIndex={0} />
        </div>
      }
    >
      <div className="overflow-hidden mx-auto max-w-screen-dsk rounded-2xl border border-slate-200 bg-white shadow-[0_20px_50px_-28px_rgba(11,46,48,0.35)]">
        {/* Tabs */}
        <div role="tablist" aria-label="Application options" className="flex border-b border-slate-200 px-2 sml:px-4">
          {[
            ["apply", "New application"],
            ["status", "Track an application"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={cx(
                "relative p-3 font-semibold capitalize sml:px-4",
                tab === key ? "text-teal-800" : "text-slate-500 hover:text-slate-800",
              )}
            >
              {label}
              {tab === key && <span className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-teal-700 sml:inset-x-4" />}
            </button>
          ))}
        </div>

        {tab === "status" ? (
          <StatusPanel
            statusEmail={statusEmail}
            setStatusEmail={(v) => { setStatusEmail(v); setStatusError(""); setStatusResult(null); }}
            statusLoading={statusLoading}
            statusError={statusError}
            statusResult={statusResult}
            onSubmit={handleStatusLookup}
          />
        ) : (
          <form ref={formRef} onSubmit={handleSubmit} noValidate>
            <div className="grid gap-x-6 gap-y-4 p-5 sml:grid-cols-2 sml:p-8">
              <Field id="requestedName" label="Legal organisation name" error={errors.requestedName}>
                <TextInput
                  id="requestedName"
                  icon={BusinessOutlined}
                  autoComplete="organization"
                  value={form.requestedName}
                  error={errors.requestedName}
                  valid={fieldStatus.nameValid}
                  onChange={(e) => handleOrganisationNameChange(e.target.value)}
                  onBlur={() => blurValidate("requestedName")}
                  placeholder="Acme Global Holdings Ltd."
                />
              </Field>

              <Field
                id="requestedLoginEmail"
                label="Primary administrator email"
                error={errors.requestedLoginEmail}
                hint="Application updates will be sent here."
              >
                <TextInput
                  id="requestedLoginEmail"
                  icon={EmailOutlined}
                  type="email"
                  autoComplete="email"
                  value={form.requestedLoginEmail}
                  error={errors.requestedLoginEmail}
                  valid={fieldStatus.emailValid}
                  onChange={(e) => setField("requestedLoginEmail", e.target.value)}
                  onBlur={() => blurValidate("requestedLoginEmail")}
                  placeholder="admin@company.com"
                />
              </Field>

              <Field
                id="requestedSlug"
                label="Organisation slug"
                error={errors.requestedSlug}
                hint={slugManuallyEdited ? "Your internal identifier, not your login domain." : "Suggested from your organisation name. Internal identifier only."}
                aside={
                  slugManuallyEdited && (
                    <button type="button" onClick={resetSlug} className="text-xs font-semibold text-teal-700 hover:text-teal-900">
                      Use suggested
                    </button>
                  )
                }
              >
                <TextInput
                  id="requestedSlug"
                  icon={Tag}
                  mono
                  autoCapitalize="none"
                  spellCheck={false}
                  autoComplete="off"
                  value={form.requestedSlug}
                  error={errors.requestedSlug}
                  valid={fieldStatus.slugValid}
                  onChange={(e) => handleSlugChange(e.target.value)}
                  onBlur={() => blurValidate("requestedSlug")}
                  placeholder="acme-global-holdings"
                />
              </Field>

              <Field
                id="requestedDomain"
                label="Requested custom domain"
                error={errors.requestedDomain}
                hint="Ownership verification steps follow approval."
              >
                <TextInput
                  id="requestedDomain"
                  icon={LanguageOutlined}
                  mono
                  inputMode="url"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={form.requestedDomain}
                  error={errors.requestedDomain}
                  valid={fieldStatus.domainValid}
                  onChange={(e) => setField("requestedDomain", e.target.value)}
                  onBlur={handleDomainBlur}
                  placeholder="portal.company.com"
                />
              </Field>

              <Field
                id="businessJustification"
                label="Business purpose"
                error={errors.businessJustification}
                hint={`Trade or logistics operations, intended use, expected volume and number of users. ${MIN_JUSTIFICATION}–${MAX_JUSTIFICATION} characters.`}
                aside={
                  <span className={cx("text-[11px] tabular-nums", remaining < 100 ? "font-semibold text-amber-700" : justLen >= MIN_JUSTIFICATION ? "text-emerald-600" : "text-slate-400")}>
                    {remaining} left
                  </span>
                }
              >
                <textarea
                  id="businessJustification"
                  rows={2}
                  className={cx(
                    "w-full min-h-[82px] rounded-md border bg-white px-3 py-2 text-[13px] leading-5 text-slate-900 placeholder:text-slate-400 outline-none transition focus-visible:ring-2 resize-y",
                    inputState(!!errors.businessJustification)
                  )}
                  maxLength={MAX_JUSTIFICATION}
                  value={form.businessJustification}
                  aria-invalid={errors.businessJustification ? true : undefined}
                  aria-describedby={errors.businessJustification ? "businessJustification-error" : "businessJustification-hint"}
                  onChange={(e) => setField("businessJustification", e.target.value)}
                  onBlur={() => blurValidate("businessJustification")}
                  placeholder="We run cross-border commodity trade between..."
                />
              </Field>

              <div className="min-w-0">
                <div className="mb-1.5 flex items-baseline justify-between gap-3">
                  <p className="text-[13px] font-semibold text-slate-800">
                    KYB documents <span className="ml-1 font-normal text-slate-400">(optional)</span>
                  </p>
                  <span className="text-[11px] text-slate-400">Speeds up review</span>
                </div>
                <FileUpload files={files} onChange={setFiles} />
              </div>
            </div>

            {submitError && (
              <div role="alert" className="flex items-start gap-2 border-t border-rose-200 bg-rose-50 px-5 py-3 text-[13px] text-rose-800 sml:px-8">
                <ErrorOutlined sx={{ fontSize: 18 }} className="mt-px shrink-0 text-rose-600" />
                {submitError}
              </div>
            )}

            <div className="flex flex-col gap-4 border-t border-slate-200 bg-slate-50/80 px-5 py-4 sml:flex-row sml:items-center sml:justify-between sml:px-8">
              <p className="max-w-md text-xs leading-5 text-slate-500">
                By submitting, you confirm the information is accurate and that you are authorised to represent this
                organisation.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-teal-700 px-6 py-2.5 text-sm font-semibold text-white shadow-[0_8px_18px_-8px_rgba(15,118,110,0.7)] transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-700/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Autorenew sx={{ fontSize: 18 }} className="animate-spin" /> Submitting...
                  </>
                ) : (
                  <>
                    Submit application <ArrowForward sx={{ fontSize: 17 }} />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </Shell>
  );
}