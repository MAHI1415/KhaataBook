"use client";

import { useState } from "react";
import Link from "next/link";
import {
  buildWhatsAppReminderUrl,
  formatINR,
  formatShortDate,
  getBorrowerBadgeInfo,
  getBorrowerCycleBreakdown,
  getOverdueDays,
  getWeekdayInfo,
  normalizePhoneForTel,
  parseKistPlan,
  stripKistTag,
} from "@/lib/calculations";
import { Borrower } from "@/types/khaata";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  MessageCircle,
  Phone,
  ShieldCheck,
  Trash2,
} from "lucide-react";

interface BorrowerCardProps {
  borrower: Borrower;
  todayISO: string;
  collectorName?: string;
  onQuickCollect: (borrower: Borrower) => void;
  onDelete: (borrower: Borrower) => Promise<void>;
}

export function BorrowerCard({
  borrower,
  todayISO,
  collectorName,
  onQuickCollect,
  onDelete,
}: BorrowerCardProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const badge = getBorrowerBadgeInfo(borrower, todayISO);
  const breakdown = getBorrowerCycleBreakdown(borrower, todayISO);
  const kist = parseKistPlan(borrower);
  const lateDays = getOverdueDays(borrower, todayISO);
  const dueDay = getWeekdayInfo(borrower.next_due_date);
  const cleanNotes = stripKistTag(borrower.notes);
  const telHref = normalizePhoneForTel(borrower.phone);
  const whatsappUrl = buildWhatsAppReminderUrl(
    borrower,
    todayISO,
    collectorName
  );
  const isSettled = borrower.remaining_principal <= 0;

  const badgeStyles = {
    emerald:
      "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20",
    amber: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-500/30",
    red: "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20",
    slate: "bg-emerald-50 text-[#064E3B] ring-1 ring-inset ring-emerald-600/25",
  }[badge.tone];

  const avatarStyles = {
    emerald: "bg-emerald-100 text-[#064E3B]",
    amber: "bg-amber-100 text-amber-800",
    red: "bg-rose-100 text-rose-700",
    slate: "bg-slate-200/80 text-slate-700",
  }[badge.tone];

  const initials = borrower.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");

  const totalProfitEarned =
    borrower.total_interest_collected + (borrower.total_penalty_collected || 0);

  const handleConfirmDelete = async () => {
    try {
      setDeleting(true);
      await onDelete(borrower);
    } finally {
      setDeleting(false);
      setConfirmingDelete(false);
    }
  };

  return (
    <article
      className={`rounded-2xl border p-4 shadow-card transition-shadow hover:shadow-md ${
        isSettled
          ? "border-slate-200/90 bg-slate-50/70"
          : "border-slate-200/80 bg-white"
      }`}
    >
      <Link
        href={`/borrowers/${borrower.id}`}
        className="block focus:outline-none"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold ${avatarStyles}`}
            >
              {isSettled ? (
                <ShieldCheck className="h-5 w-5 text-[#064E3B]" />
              ) : (
                initials || "?"
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h3 className="truncate text-base font-bold text-[#0F172A]">
                  {borrower.name}
                </h3>
                <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                  {borrower.frequency}
                </span>
                {kist && !isSettled && (
                  <span className="shrink-0 rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200">
                    {kist.paidInstallments}/{kist.totalInstallments} Kist
                  </span>
                )}
                {!isSettled && (
                  <span className="shrink-0 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-[#064E3B]">
                    {dueDay.short}
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-xs font-medium text-slate-500 tabular-nums">
                {borrower.phone ? borrower.phone : "No mobile"}
                {cleanNotes ? ` • ${cleanNotes}` : ""}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end">
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${badgeStyles}`}
            >
              {badge.label}
            </span>
            <span className="mt-1 text-[11px] font-semibold text-slate-500">
              {badge.detail}
            </span>
          </div>
        </div>

        {/* Metrics Strip */}
        {isSettled ? (
          <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-xl border border-slate-200/60 bg-white p-2.5">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Given Mool
              </p>
              <p className="mt-0.5 text-sm font-bold text-slate-700 tabular-nums">
                {formatINR(borrower.principal_amount)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Byaj Earned
              </p>
              <p className="mt-0.5 text-sm font-bold text-[#064E3B] tabular-nums">
                +{formatINR(totalProfitEarned)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Closed On
              </p>
              <p className="mt-0.5 text-sm font-bold text-slate-700 tabular-nums">
                {formatShortDate(
                  borrower.last_payment_date || borrower.updated_at.slice(0, 10)
                )}
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-3.5 space-y-2 rounded-xl bg-slate-50/90 p-2.5">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Baaki Mool
                </p>
                <p className="mt-0.5 text-sm font-bold text-[#0F172A] tabular-nums">
                  {formatINR(borrower.remaining_principal)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {kist
                    ? `${
                        borrower.frequency === "weekly" ? "Wkly" : "Mthly"
                      } Kist`
                    : borrower.frequency === "weekly"
                      ? "Wkly Byaj"
                      : "Mthly Byaj"}
                </p>
                <p className="mt-0.5 text-sm font-bold text-[#064E3B] tabular-nums">
                  {formatINR(breakdown.cycleTotalDue)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Next Due ({dueDay.short})
                </p>
                <p className="mt-0.5 text-sm font-bold text-slate-700 tabular-nums">
                  {formatShortDate(borrower.next_due_date)}
                </p>
              </div>
            </div>

            {kist && (
              <div className="flex items-center justify-between border-t border-slate-200/70 pt-1.5 text-[11px] font-semibold text-slate-600 tabular-nums">
                <span>
                  Mool {formatINR(breakdown.cyclePrincipalDue)} + Byaj{" "}
                  {formatINR(breakdown.cycleInterestDue)}
                </span>
                <span className="text-[#064E3B]">
                  Total Baaki: {formatINR(kist.totalRemainingPayable)}
                </span>
              </div>
            )}
          </div>
        )}

        {breakdown.accruedPenalty > 0 && (
          <div className="mt-2.5 flex items-center justify-between rounded-xl border border-rose-200/80 bg-rose-50 px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 font-bold text-rose-700">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {lateDays}d Late Penalty ({formatINR(borrower.daily_penalty_amount)}/d)
            </span>
            <span className="font-extrabold text-rose-800 tabular-nums">
              +{formatINR(breakdown.accruedPenalty)} (Due{" "}
              {formatINR(breakdown.totalDueWithPenalty)})
            </span>
          </div>
        )}
      </Link>

      {/* Inline Delete Confirmation */}
      {confirmingDelete ? (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2">
          <span className="text-xs font-bold text-rose-800">
            Delete {borrower.name}?
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setConfirmingDelete(false)}
              className="min-h-[34px] rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleConfirmDelete}
              className="min-h-[34px] rounded-lg bg-rose-600 px-3 text-xs font-bold text-white disabled:opacity-60"
            >
              {deleting ? "Deleting..." : "Yes, Delete"}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex items-center gap-2">
          {telHref && (
            <a
              href={`tel:${telHref}`}
              aria-label={`Call ${borrower.name}`}
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 active:scale-[0.98]"
            >
              <Phone className="h-3.5 w-3.5 text-slate-500" />
              Call
            </a>
          )}

          {telHref && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Send WhatsApp message in Hindi to ${borrower.name}`}
              className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-2.5 text-xs font-semibold text-[#064E3B] transition hover:bg-emerald-100/70 active:scale-[0.98]"
            >
              <MessageCircle className="h-3.5 w-3.5 text-[#10B981]" />
              WhatsApp
            </a>
          )}

          {!isSettled ? (
            <button
              type="button"
              onClick={() => onQuickCollect(borrower)}
              className="inline-flex min-h-[40px] flex-[1.2] items-center justify-center gap-1.5 rounded-xl bg-[#064E3B] px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-[#047857] active:scale-[0.98]"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
              Collect
            </button>
          ) : (
            <Link
              href={`/borrowers/${borrower.id}`}
              className="inline-flex min-h-[40px] flex-[1.4] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#064E3B] transition hover:bg-emerald-50"
            >
              Full Record
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          )}

          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            title={`Delete ${borrower.name}`}
            aria-label={`Delete ${borrower.name}`}
            className="inline-flex h-[40px] w-[40px] shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50/80 text-rose-600 transition hover:bg-rose-100 active:scale-[0.96]"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      )}
    </article>
  );
}
