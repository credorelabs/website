
import React, { useState } from "react";
import axios from "axios";
import {
  ArrowForward,
  BusinessOutlined,
  CheckCircle,
  DomainOutlined,
  LockOutlined,
  SecurityOutlined,
  VerifiedUserOutlined,
  Visibility,
  VisibilityOff,
} from "@mui/icons-material";
import Header from "../Header";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

const DOMAIN_REGEX =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/i;

const INITIAL_FORM = {
  password: "",
  confirmPassword: "",
  legalName: "",
  registrationNumber: "",
  countryCode: "IN",
  hostname: "",
};

const getApiError = (error) => {
  const responseData =
    error?.response?.data?.data ?? error?.response?.data;

  if (Array.isArray(responseData?.message)) {
    return responseData.message.join("\n");
  }

  return (
    responseData?.message ||
    error?.message ||
    "Unable to complete your registration. Please try again."
  );
};

const TenantInvitationOnboarding = ({ accessToken }) => {
  const [form, setForm] = useState(INITIAL_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [successData, setSuccessData] = useState(null);

  // Live password comparison
  const passwordsMismatch =
    form.password.length > 0 &&
    form.confirmPassword.length > 0 &&
    form.password !== form.confirmPassword;

  const passwordsMatch =
    form.password.length > 0 &&
    form.confirmPassword.length > 0 &&
    form.password === form.confirmPassword;

  const updateField = (field, value) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: "",
    }));

    setSubmitError("");
  };

  const validateForm = () => {
    const newErrors = {};

    const legalName = form.legalName.trim();
    const registrationNumber = form.registrationNumber.trim();
    const countryCode = form.countryCode.trim().toUpperCase();
    const hostname = form.hostname.trim().toLowerCase().replace(/\.$/, "");

    if (legalName.length < 2) {
      newErrors.legalName = "Enter a valid legal business name.";
    } else if (legalName.length > 255) {
      newErrors.legalName =
        "Business name cannot exceed 255 characters.";
    }

    if (!registrationNumber) {
      newErrors.registrationNumber =
        "Registration number is required.";
    } else if (registrationNumber.length > 100) {
      newErrors.registrationNumber =
        "Registration number cannot exceed 100 characters.";
    }

    if (!/^[A-Z]{2}$/.test(countryCode)) {
      newErrors.countryCode =
        "Enter a valid two-letter country code.";
    }

    if (form.password.length < 8 || form.password.length > 72) {
      newErrors.password =
        "Password must be between 8 and 72 characters.";
    }

    if (!form.confirmPassword) {
      newErrors.confirmPassword =
        "Please confirm your password.";
    } else if (form.password !== form.confirmPassword) {
      newErrors.confirmPassword =
        "Passwords do not match.";
    }

    // Domain is optional, but validate it when provided.
    if (hostname && !DOMAIN_REGEX.test(hostname)) {
      newErrors.hostname =
        "Enter a valid domain, e.g. example.com.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!accessToken) {
      setSubmitError(
        "Your invitation link is invalid or missing its token."
      );
      return;
    }

    // Prevent submission if passwords do not match.
    if (passwordsMismatch) {
      setErrors((previous) => ({
        ...previous,
        confirmPassword: "Passwords do not match.",
      }));
      return;
    }

    if (!validateForm()) return;

    setSubmitting(true);
    setSubmitError("");

    try {
      const hostname = form.hostname
        .trim()
        .toLowerCase()
        .replace(/\.$/, "");

      const payload = {
        token: accessToken,
        password: form.password,
        confirmPassword: form.confirmPassword,
        legalName: form.legalName.trim(),
        registrationNumber: form.registrationNumber.trim(),
        countryCode: form.countryCode.trim().toUpperCase(),
        ...(hostname
          ? {
              domain: {
                hostname,
              },
            }
          : {}),
      };

      const response = await axios.post(
        `${API_URL}/tenant/customer/onboarding/accept-invitation`,
        payload
      );

      const responseData =
        response.data?.data ?? response.data;

      setSuccessData(
        responseData?.tenant ??
          responseData?.application ??
          responseData
      );
    } catch (error) {
      setSubmitError(getApiError(error));
    } finally {
      setSubmitting(false);
    }
  };

  // Regular render function, not a nested React component.
  // Prevents inputs from remounting and losing focus.
  const renderField = ({
    label,
    name,
    placeholder,
    icon,
    type = "text",
    autoComplete,
    rightElement,
    hint,
    customError,
    successMessage,
  }) => {
    const fieldError = customError || errors[name];

    return (
      <div className="min-w-0 space-y-1">
        <label
          htmlFor={name}
          className="block text-xs font-semibold text-slate-700"
        >
          {label}
        </label>

        <div className="relative">
          {icon && (
            <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
              {icon}
            </div>
          )}

          <input
            id={name}
            name={name}
            type={type}
            value={form[name]}
            onChange={(event) =>
              updateField(name, event.target.value)
            }
            placeholder={placeholder}
            autoComplete={autoComplete}
            disabled={submitting}
            aria-invalid={Boolean(fieldError)}
            className={`h-9 w-full rounded-lg border bg-white text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/10 disabled:cursor-not-allowed disabled:bg-slate-50 ${
              icon ? "pl-9" : "pl-3"
            } ${rightElement ? "pr-10" : "pr-3"} ${
              fieldError
                ? "border-red-400 focus:border-red-500 focus:ring-red-500/10"
                : successMessage
                  ? "border-emerald-400"
                  : "border-slate-200"
            }`}
          />

          {rightElement && (
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
              {rightElement}
            </div>
          )}
        </div>

        {fieldError && (
          <p className="text-[11px] font-medium text-red-600">
            {fieldError}
          </p>
        )}

        {!fieldError && successMessage && (
          <p className="flex items-center gap-1 text-[11px] font-medium text-emerald-600">
            <CheckCircle sx={{ fontSize: 13 }} />
            {successMessage}
          </p>
        )}

        {!fieldError && !successMessage && hint && (
          <p className="text-[11px] text-slate-500">{hint}</p>
        )}
      </div>
    );
  };

  // Success screen
  if (successData) {
    return (
      <div className="min-h-screen bg-[#f3f6f5]">
        <Header />

        <div className="flex min-h-[calc(100vh-70px)] items-center justify-center px-4 py-8">
          <div className="w-full max-w-lg rounded-2xl border border-slate-100 bg-white p-6 text-center shadow-lg shadow-slate-200/40">
            <div className="mx-auto mb-1 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50">
              <CheckCircle
                className="!text-emerald-600"
                sx={{ fontSize: 32 }}
              />
            </div>

            <h1 className="text-xl font-bold text-slate-900">
              Registration completed!
            </h1>

            <p className="mx-auto mt-1 text-sm font-normal text-slate-500">
              Your business registration details have been submitted
              successfully. Your tenant setup will proceed through
              the approval process.
            </p>

            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Registration details
              </p>

              <div className="mt-3 space-y-3">
                <div>
                  <p className="text-xs text-slate-500">
                    Legal business name
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-800">
                    {form.legalName}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-slate-500">
                    Registration number
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-800">
                    {form.registrationNumber}
                  </p>
                </div>

                {form.hostname.trim() && (
                  <div>
                    <p className="text-xs text-slate-500">
                      Domain hostname
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-slate-800">
                      {form.hostname}
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-teal-100 bg-teal-50 p-3 text-left">
              <SecurityOutlined
                className="my-auto shrink-0 !text-teal-700"
                sx={{ fontSize: 19 }}
              />
              <p className="text-xs font-normal text-teal-800">
                Keep your credentials secure. You can sign in once
                your tenant setup and domain approval are complete.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f3f6f5]">
      <Header />

      <main className="mx-auto max-w-3xl p-4 sml:p-6">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {/* Page header */}
          <div className="bg-[#062b2b] p-6 text-white sml:px-9">
            <div className="inline-flex items-center gap-2 rounded-full border border-teal-300/20 bg-teal-400/10 px-3 py-1 text-[11px] font-semibold text-teal-200">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-300" />
              INVITATION VERIFIED
            </div>

            <div className="mt-3 flex items-center gap-2">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-md shadow-teal-700/20">
                <BusinessOutlined sx={{ fontSize: 23 }} />
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-white sml:text-3xl">
                Complete your registration
              </h1>
            </div>

            <p className="mt-2 text-sm font-normal text-teal-50/75">
              Your invitation has been successfully verified. Complete
              your registration to set up your organisation workspace.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="bg-white"
          >
            {/* Business information */}
            <section className="border-b border-slate-100 px-5 py-4 sml:px-6">
              <div className="mb-4 flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                  <BusinessOutlined sx={{ fontSize: 19 }} />
                </div>

                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Business information
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Your official business details.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sml:grid-cols-2">
                <div className="sml:col-span-2">
                  {renderField({
                    label: "Legal business name",
                    name: "legalName",
                    placeholder: "Enter your registered business name",
                    icon: <BusinessOutlined sx={{ fontSize: 17 }} />,
                    autoComplete: "organization",
                  })}
                </div>

                {renderField({
                  label: "Registration number",
                  name: "registrationNumber",
                  placeholder: "Enter registration number",
                  autoComplete: "off",
                })}

                {renderField({
                  label: "Country code",
                  name: "countryCode",
                  placeholder: "IN",
                  hint: "Two-letter ISO code, e.g. IN.",
                  autoComplete: "country",
                })}
              </div>
            </section>

            {/* Account security */}
            <section className="border-b border-slate-100 px-5 py-4 sml:px-6">
              <div className="mb-4 flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                  <LockOutlined sx={{ fontSize: 19 }} />
                </div>

                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Account security
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Create a password for your account.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sml:grid-cols-2">
                {renderField({
                  label: "Password",
                  name: "password",
                  placeholder: "Create a password",
                  icon: <LockOutlined sx={{ fontSize: 17 }} />,
                  type: showPassword ? "text" : "password",
                  autoComplete: "new-password",
                  rightElement: (
                    <button
                      type="button"
                      onClick={() =>
                        setShowPassword((value) => !value)
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showPassword ? (
                        <VisibilityOff sx={{ fontSize: 18 }} />
                      ) : (
                        <Visibility sx={{ fontSize: 18 }} />
                      )}
                    </button>
                  ),
                })}

                {renderField({
                  label: "Confirm password",
                  name: "confirmPassword",
                  placeholder: "Confirm your password",
                  icon: <LockOutlined sx={{ fontSize: 17 }} />,
                  type: showConfirmPassword ? "text" : "password",
                  autoComplete: "new-password",
                  customError: passwordsMismatch
                    ? "Passwords do not match."
                    : "",
                  successMessage: passwordsMatch
                    ? "Passwords match."
                    : "",
                  rightElement: (
                    <button
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword((value) => !value)
                      }
                      className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                      aria-label={
                        showConfirmPassword
                          ? "Hide password"
                          : "Show password"
                      }
                    >
                      {showConfirmPassword ? (
                        <VisibilityOff sx={{ fontSize: 18 }} />
                      ) : (
                        <Visibility sx={{ fontSize: 18 }} />
                      )}
                    </button>
                  ),
                })}
              </div>

              <p className="mt-2.5 text-[11px] text-slate-400">
                Password must contain between 8 and 72 characters.
              </p>
            </section>

            {/* Domain configuration */}
            <section className="px-5 py-4 sml:px-6">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                  <DomainOutlined sx={{ fontSize: 19 }} />
                </div>

                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Domain configuration
                    <span className="ml-2 text-[10px] font-medium text-slate-400">
                      OPTIONAL
                    </span>
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Add a domain now, or leave this field empty.
                  </p>
                </div>
              </div>

              <div className="mt-4">
                {renderField({
                  label: "Domain hostname",
                  name: "hostname",
                  placeholder: "example.com",
                  icon: <DomainOutlined sx={{ fontSize: 17 }} />,
                  hint: "Enter the domain without https:// or a URL path.",
                })}
              </div>
            </section>

            {/* API error */}
            {submitError && (
              <div className="mx-5 mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 sml:mx-6">
                <SecurityOutlined
                  className="mt-0.5 shrink-0 !text-red-600"
                  sx={{ fontSize: 18 }}
                />
                <p className="whitespace-pre-line text-xs leading-5 text-red-700">
                  {submitError}
                </p>
              </div>
            )}

            {/* Submit */}
            <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-4 sml:px-6">
              <div className="mb-3 flex items-start gap-2">
                <VerifiedUserOutlined
                  className="mt-0.5 shrink-0 !text-teal-700"
                  sx={{ fontSize: 17 }}
                />
                <p className="text-[11px] leading-4 text-slate-500">
                  By continuing, you confirm that the information
                  provided is accurate and that you are authorized
                  to register this business.
                </p>
              </div>

              <button
                type="submit"
                disabled={
                  submitting ||
                  !accessToken ||
                  passwordsMismatch
                }
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 text-sm font-semibold text-white shadow-md shadow-teal-700/15 transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Completing registration...
                  </>
                ) : (
                  <>
                    Complete registration
                    <ArrowForward sx={{ fontSize: 17 }} />
                  </>
                )}
              </button>

              {passwordsMismatch && (
                <p className="mt-2 text-center text-[11px] font-medium text-red-600">
                  Please make sure both passwords match before continuing.
                </p>
              )}

              <p className="mt-2 text-center text-[10px] text-slate-400">
                Securely processed by Credore.
              </p>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
};

export default TenantInvitationOnboarding;
