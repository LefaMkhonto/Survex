import Link from "next/link";
import { AlertTriangle, CheckCircle2, Circle, ExternalLink } from "lucide-react";
import type { StoreReadiness } from "@/src/lib/store-visibility";

// "checking" is the streaming placeholder while TradeSafe answers.
export type BankStatus = "done" | "not_done" | "unknown" | "checking";

type Step = {
  key: string;
  title: string;
  detail: string;
  done: boolean;
  href?: string;
  cta?: string;
  highlight?: boolean;
};

interface Props {
  businessId: string | null;
  readiness: StoreReadiness | null;
  bank: BankStatus;
}

function listTitles(titles: string[]) {
  const shown = titles.slice(0, 3).join(", ");
  return titles.length > 3 ? `${shown}…` : shown;
}

export default function StoreSetupChecklist({
  businessId,
  readiness,
  bank,
}: Props) {
  // Always render the wrapper so the guided tour can find it.
  if (businessId && !readiness) {
    // Business exists but the readiness lookup failed — don't tell them to
    // create a business they already have.
    return (
      <div data-tour="setup-checklist" className="mb-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="font-semibold text-slate-900">
            We couldn&apos;t load your setup steps
          </p>
          <p className="text-sm text-slate-500 mt-1">
            Refresh the page to try again.
          </p>
        </div>
      </div>
    );
  }

  if (!businessId || !readiness) {
    return (
      <div data-tour="setup-checklist" className="mb-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <p className="font-semibold text-slate-900">
            Add your business details
          </p>
          <p className="text-sm text-slate-500 mt-1">
            Set up your business so customers can find you.
          </p>
          <Link
            href="/dashboard/account"
            className="mt-3 inline-flex h-11 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            Add business details
          </Link>
        </div>
      </div>
    );
  }

  const {
    liveProducts,
    liveServices,
    servicesMissingForm,
    unavailableListings,
    totalListings,
    isLive,
  } = readiness;

  const hasAvailable = totalListings - unavailableListings > 0;
  const hasServices = liveServices + servicesMissingForm.length > 0;
  const showFormStep = hasServices || liveProducts === 0;
  const formsDone = servicesMissingForm.length === 0 && liveServices > 0;

  const steps: Step[] = [
    {
      key: "account",
      title: "Create your account",
      detail: "You're signed up.",
      done: true,
    },
    {
      key: "business",
      title: "Add your business details",
      detail: "Your business name and info are saved.",
      done: true,
      href: "/dashboard/account",
      cta: "Edit",
    },
    {
      key: "listing",
      title: "Add something to sell",
      detail: hasAvailable
        ? "You have items on your menu."
        : totalListings > 0
          ? "All your items are switched off. Turn one on."
          : "Add your first product or service.",
      done: hasAvailable,
      href: "/dashboard/menu",
      cta: totalListings > 0 ? "Open menu" : "Add an item",
    },
  ];

  if (showFormStep) {
    steps.push({
      key: "forms",
      title: "Make your services bookable",
      detail:
        servicesMissingForm.length > 0
          ? `${listTitles(servicesMissingForm.map((s) => s.title))} need${servicesMissingForm.length === 1 ? "s" : ""} a request form.`
          : formsDone
            ? "Customers can book your services."
            : "Add a service and give it a request form so customers can book.",
      done: formsDone,
      href: "/dashboard/forms",
      cta: "Add request form",
    });
  }

  steps.push({
    key: "bank",
    title: "Add your bank details so you can get paid",
    detail:
      bank === "done"
        ? "Your bank account is saved."
        : bank === "checking"
          ? "Checking your bank details…"
          : bank === "unknown"
            ? "We couldn't check — open Finances to confirm."
            : "We need this to pay you. You can go live without it.",
    done: bank === "done",
    href: "/dashboard/finances",
    cta:
      bank === "unknown" || bank === "checking"
        ? "Open Finances"
        : "Add bank details",
    highlight: isLive,
  });

  const doneCount = steps.filter((s) => s.done).length;
  const allDone = doneCount === steps.length;

  // Compact: live and everything done.
  if (isLive && allDone) {
    return (
      <div data-tour="setup-checklist" className="mb-6">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <p className="flex-1 min-w-[12rem] text-sm font-medium text-emerald-900">
            Your store is live — customers can find you
          </p>
          <Link
            href={`/browse/${businessId}`}
            className="inline-flex h-10 items-center gap-1.5 text-sm font-medium text-emerald-800 underline"
          >
            View my store
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  const tone = isLive
    ? {
        box: "border-emerald-200 bg-emerald-50",
        icon: "text-emerald-600",
        title: "text-emerald-900",
        sub: "text-emerald-800",
        bar: "bg-emerald-500",
        track: "bg-emerald-100",
      }
    : {
        box: "border-amber-200 bg-amber-50",
        icon: "text-amber-600",
        title: "text-amber-900",
        sub: "text-amber-800",
        bar: "bg-amber-500",
        track: "bg-amber-100",
      };

  return (
    <div data-tour="setup-checklist" className="mb-6">
      <div className={`rounded-xl border p-4 sm:p-5 ${tone.box}`}>
        <div className="flex items-start gap-3">
          {isLive ? (
            <CheckCircle2 className={`w-6 h-6 shrink-0 ${tone.icon}`} />
          ) : (
            <AlertTriangle className={`w-6 h-6 shrink-0 ${tone.icon}`} />
          )}
          <div className="min-w-0 flex-1">
            <p className={`text-lg font-bold leading-snug ${tone.title}`}>
              {isLive
                ? "Your store is live — customers can find you"
                : "Customers can't see your store yet"}
            </p>
            <p className={`text-sm mt-0.5 ${tone.sub}`}>
              {isLive
                ? `${liveProducts} product${liveProducts === 1 ? "" : "s"} and ${liveServices} service${liveServices === 1 ? "" : "s"} showing.`
                : "Add your first product, or a service with a request form."}
            </p>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between text-xs font-medium mb-1.5">
            <span className={tone.sub}>
              {doneCount} of {steps.length} done
            </span>
          </div>
          <div
            className={`h-2 w-full rounded-full ${tone.track}`}
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={steps.length}
            aria-valuenow={doneCount}
          >
            <div
              className={`h-2 rounded-full ${tone.bar}`}
              style={{ width: `${(doneCount / steps.length) * 100}%` }}
            />
          </div>
        </div>

        <ul className="mt-4 space-y-2">
          {steps.map((step) => (
            <li
              key={step.key}
              className={`rounded-lg bg-white border p-3 ${
                step.highlight && !step.done
                  ? "border-emerald-400 ring-1 ring-emerald-300"
                  : "border-slate-200"
              }`}
            >
              <div className="flex items-start gap-3">
                {step.done ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <Circle className="w-5 h-5 text-slate-300 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 flex-1">
                  <p
                    className={`text-sm font-semibold ${step.done ? "text-slate-500" : "text-slate-900"}`}
                  >
                    {step.title}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{step.detail}</p>
                  {!step.done && step.href ? (
                    <Link
                      href={step.href}
                      className="mt-2 inline-flex h-11 w-full sm:w-auto items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
                    >
                      {step.cta}
                    </Link>
                  ) : null}
                </div>
                {step.done && step.href && step.key === "business" ? (
                  <Link
                    href={step.href}
                    className="text-xs text-primary shrink-0 py-1"
                  >
                    {step.cta}
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ul>

        {isLive ? (
          <Link
            href={`/browse/${businessId}`}
            className="mt-3 inline-flex h-10 items-center gap-1.5 text-sm font-medium text-emerald-800 underline"
          >
            View my store
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        ) : null}
      </div>
    </div>
  );
}
