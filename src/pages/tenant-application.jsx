
import React, { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import axios from "axios";

import TenantApplicationPage from "../components/Tenant/TenantApplication.jsx";
import TenantInvitationOnboarding from "../components/Tenant/TenantInvitationOnboarding.jsx";

const TenantApplication = () => {
  const router = useRouter();

  const [validationStatus, setValidationStatus] = useState("idle");
  const [validationData, setValidationData] = useState(null);
  const [validationError, setValidationError] = useState("");

  const accessToken = Array.isArray(router.query.accessToken)
    ? router.query.accessToken[0]
    : router.query.accessToken;

  const nodeType = router.query.node || "prod";

  const API_BASE_URL = (
    nodeType === "dev"
      ? process.env.NEXT_PUBLIC_DEV_API_BASE_URL
      : process.env.NEXT_PUBLIC_API_BASE_URL
  )?.replace(/\/+$/, "");

  const VALIDATE_INVITATION_URL = API_BASE_URL
    ? `${API_BASE_URL}/tenant/customer/onboarding/validate-invitation`
    : "";
  // Dynamic browser title
  const pageTitle = !accessToken
    ? "Tenant Application | Credore"
    : validationStatus === "error"
      ? "Invitation Verification Failed | Credore"
      : validationStatus === "success"
        ? "Complete Your Registration | Credore"
        : "Verifying Invitation | Credore";

  useEffect(() => {
    if (!router.isReady || !accessToken) {
      setValidationStatus("idle");
      setValidationData(null);
      setValidationError("");
      return;
    }

    let isMounted = true;

    const validateInvitation = async () => {
      try {
        setValidationStatus("loading");
        setValidationError("");
        setValidationData(null);

        if (!VALIDATE_INVITATION_URL) {
          throw new Error(
            "API configuration is missing. Please configure NEXT_PUBLIC_API_URL and NEXT_PUBLIC_DEV_API_BASE_URL."
          );
        }

        const response = await axios.post(
          VALIDATE_INVITATION_URL,
          {
            token: accessToken,
          },
          {
            headers: {
              Accept: "application/json",
              "Content-Type": "application/json",
            },
          }
        );

        const payload = response.data?.data ?? response.data;

        // Handle APIs that return HTTP 200 with an explicit invalid status.
        if (
          payload?.success === false ||
          payload?.valid === false ||
          payload?.isValid === false
        ) {
          throw new Error(
            payload?.message || "This invitation link is invalid or expired."
          );
        }

        if (isMounted) {
          setValidationData(payload);
          setValidationStatus("success");
        }
      } catch (error) {
        console.error("Invitation validation error:", error?.response || error);

        const apiResponse = error?.response?.data?.data ?? error?.response?.data;

        const message =
          apiResponse?.message ||
          error?.message ||
          "Unable to validate this invitation. Please try again.";

        if (isMounted) {
          setValidationError(
            Array.isArray(message) ? message.join(", ") : message
          );
          setValidationStatus("error");
        }
      }
    };

    validateInvitation();

    return () => {
      isMounted = false;
    };
  }, [router.isReady, accessToken, VALIDATE_INVITATION_URL]);

  // Wait for Next.js router initialization.
  if (!router.isReady) {
    return (
      <>
        <Head>
          <title>Loading | Credore</title>
          <meta name="robots" content="noindex, nofollow" />
        </Head>
        <LoadingScreen message="Preparing your workspace..." />
      </>
    );
  }

  // No invitation token: show normal application page.
  if (!accessToken) {
    return (
      <>
        <Head>
          <title>{pageTitle}</title>
          <meta
            name="description"
            content="Register your organisation and get started with Credore."
          />
        </Head>

        <TenantApplicationPage />
      </>
    );
  }

  // Invitation token is being verified.
  if (validationStatus === "idle" || validationStatus === "loading") {
    return (
      <>
        <Head>
          <title>{pageTitle}</title>
          <meta name="robots" content="noindex, nofollow" />
        </Head>

        <LoadingScreen message="Verifying your invitation..." />
      </>
    );
  }

  // Invitation is invalid or validation failed.
  if (validationStatus === "error") {
    return (
      <>
        <Head>
          <title>{pageTitle}</title>
          <meta name="robots" content="noindex, nofollow" />
        </Head>

        <InvitationError message={validationError} />
      </>
    );
  }

  // Invitation successfully validated.
  if (validationStatus === "success") {
    return (
      <>
        <Head>
          <title>{pageTitle}</title>
          <meta
            name="description"
            content="Complete your organisation registration with Credore."
          />
          <meta name="robots" content="noindex, nofollow" />
        </Head>

        <TenantInvitationOnboarding
          accessToken={accessToken}
          invitationData={validationData}
        />
      </>
    );
  }

  return null;
};

export default TenantApplication;

/* -------------------------------------------------------
   Loading Screen
------------------------------------------------------- */

function LoadingScreen({ message }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f3f6f5] px-4">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50">
          <svg
            className="h-7 w-7 animate-spin text-teal-700"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle
              className="opacity-20"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="3"
            />
            <path
              className="opacity-90"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V1C5.925 1 1 5.925 1 12h3z"
            />
          </svg>
        </div>

        <h2 className="mt-5 text-base font-bold text-slate-900">
          Please wait
        </h2>

        <p className="mt-2 text-sm text-slate-500">{message}</p>
      </div>
    </div>
  );
}

/* -------------------------------------------------------
   Invitation Validation Error
------------------------------------------------------- */

function InvitationError({ message }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f3f6f5] px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm sm:p-9">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <svg
            className="h-7 w-7"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" strokeWidth="1.8" />
            <path
              d="M12 8v5m0 3h.01"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <h1 className="mt-5 text-xl font-bold tracking-tight text-slate-900">
          Invitation verification failed
        </h1>

        <p className="mt-2 text-sm leading-6 text-slate-600">
          {message}
        </p>

        <div className="mt-6 rounded-xl border border-rose-100 bg-rose-50/60 p-3 text-left">
          <p className="text-xs font-semibold text-rose-800">
            Unable to continue
          </p>

          <p className="mt-1 text-xs leading-5 text-rose-700">
            This invitation may have expired, already been used, or may no
            longer be valid. Please contact your organisation administrator
            for assistance.
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-teal-800"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
