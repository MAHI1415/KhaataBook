"use client";

import { formatINR } from "@/lib/calculations";
import { DashboardSummary } from "@/types/khaata";
import {
  AlertCircle,
  CheckCircle2,
  TrendingUp,
  Wallet,
} from "lucide-react";

interface SummaryGridProps {
  summary: DashboardSummary;
}

export function SummaryGrid({ summary }: SummaryGridProps) {
  const hasWeekly = summary.expectedWeeklyInterest > 0;
  const hasMonthly = summary.expectedMonthlyInterest > 0;

  let expectedMain = formatINR(summary.expectedMonthlyInterest);
  let expectedSub = "Monthly cycle";

  if (hasWeekly && hasMonthly) {
    expectedMain = formatINR(summary.totalExpectedInterestNormalizedMonthly);
    expectedSub = `${formatINR(summary.expectedMonthlyInterest)}/mo + ${formatINR(
      summary.expectedWeeklyInterest
    )}/wk`;
  } else if (hasWeekly && !hasMonthly) {
    expectedMain = formatINR(summary.expectedWeeklyInterest);
    expectedSub = "Weekly cycle";
  } else if (!hasWeekly && !hasMonthly) {
    expectedMain = formatINR(0);
    expectedSub = "No active loans";
  }

  return (
    <section aria-label="Portfolio summary" className="grid grid-cols-2 gap-3">
      {/* 1. Total Principal Lent */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#064E3B] to-[#047857] p-3.5 text-white shadow-card">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-100/90">
              Principal Lent
            </p>
            <p className="text-[11px] text-emerald-200/80">कुल दिया मूलधन</p>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15 text-emerald-100">
            <Wallet className="h-4 w-4" />
          </span>
        </div>
        <p className="mt-2.5 text-xl font-extrabold tracking-tight tabular-nums sm:text-2xl">
          {formatINR(summary.totalRemainingPrincipal)}
        </p>
        <p className="mt-1 truncate text-[11px] text-emerald-100/85 tabular-nums">
          Total given: {formatINR(summary.totalPrincipalLent)}
        </p>
      </div>

      {/* 2. Expected Interest */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-card">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Expected Interest
            </p>
            <p className="text-[11px] text-slate-400">आने वाला ब्याज</p>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#064E3B]">
            <TrendingUp className="h-4 w-4" />
          </span>
        </div>
        <p className="mt-2.5 text-xl font-extrabold tracking-tight text-[#0F172A] tabular-nums sm:text-2xl">
          {expectedMain}
        </p>
        <p className="mt-1 truncate text-[11px] font-medium text-slate-500 tabular-nums">
          {expectedSub}
        </p>
      </div>

      {/* 3. Total Collected So Far */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-card">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Total Collected
            </p>
            <p className="text-[11px] text-slate-400">कुल वसूली</p>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#10B981]">
            <CheckCircle2 className="h-4 w-4" />
          </span>
        </div>
        <p className="mt-2.5 text-xl font-extrabold tracking-tight text-[#064E3B] tabular-nums sm:text-2xl">
          {formatINR(summary.totalCollectedSoFar)}
        </p>
        <p className="mt-1 truncate text-[11px] font-medium text-slate-500 tabular-nums">
          Int: {formatINR(summary.totalInterestCollected)}
          {summary.totalPenaltyCollected > 0
            ? ` • Pen: ${formatINR(summary.totalPenaltyCollected)}`
            : ""}
        </p>
      </div>

      {/* 4. Pending Dues Today / Overdue + Penalty */}
      <div
        className={`rounded-2xl border p-3.5 shadow-card ${
          summary.overdueCount > 0
            ? "border-amber-300/80 bg-amber-50/50"
            : "border-slate-200/80 bg-white"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Pending Dues
            </p>
            <p className="text-[11px] text-slate-400">बाकी बकाया</p>
          </div>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-[#D97706]">
            <AlertCircle className="h-4 w-4" />
          </span>
        </div>
        <p className="mt-2.5 text-xl font-extrabold tracking-tight text-[#B45309] tabular-nums sm:text-2xl">
          {formatINR(summary.pendingDuesAmount)}
        </p>
        <p className="mt-1 truncate text-[11px] font-medium text-slate-600 tabular-nums">
          {summary.overdueCount} overdue • {summary.dueTodayCount} today
          {summary.pendingPenaltyAmount > 0
            ? ` (Pen ${formatINR(summary.pendingPenaltyAmount)})`
            : ""}
        </p>
      </div>
    </section>
  );
}
