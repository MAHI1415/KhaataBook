"use client";

import Link from "next/link";
import {
  buildWhatsAppReminderUrl,
  formatINR,
  getBorrowerBadgeInfo,
  normalizePhoneForTel,
  parseKistPlan,
  parseISODate,
} from "@/lib/calculations";
import { Borrower, Transaction } from "@/types/khaata";
import { MessageCircle, Phone } from "lucide-react";

interface RegisterTableProps {
  borrowers: Borrower[];
  transactions: Transaction[];
  todayISO: string;
  collectorName?: string;
  title: string;
  onQuickCollect: (borrower: Borrower) => void;
}

function formatMiniDate(dateStr: string): string {
  const d = parseISODate(dateStr);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

export function RegisterTable({
  borrowers,
  transactions,
  todayISO,
  collectorName,
  title,
  onQuickCollect,
}: RegisterTableProps) {
  const kistCols = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  const txByBorrower = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    if (tx.type === "disbursement") continue;
    const arr = txByBorrower.get(tx.borrower_id) || [];
    arr.push(tx);
    txByBorrower.set(tx.borrower_id, arr);
  }

  for (const [id, arr] of txByBorrower.entries()) {
    arr.sort((a, b) => {
      const cmp = a.payment_date.localeCompare(b.payment_date);
      if (cmp !== 0) return cmp;
      return a.created_at.localeCompare(b.created_at);
    });
    txByBorrower.set(id, arr);
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
      <div className="flex items-center justify-between border-b border-slate-200 bg-[#064E3B] px-4 py-2.5 text-white">
        <h3 className="text-xs font-extrabold uppercase tracking-wider">
          {title} ({borrowers.length})
        </h3>
        <span className="text-[11px] font-medium text-emerald-100">
          Swipe left/right • Tap name for full dashboard
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[920px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
              <th className="sticky left-0 z-10 w-8 border-r border-slate-200 bg-slate-50 px-2 py-2.5 text-center">
                क्र.
              </th>
              <th className="sticky left-8 z-10 min-w-[145px] border-r border-slate-200 bg-slate-50 px-3 py-2.5">
                नाम (Name)
              </th>
              <th className="border-r border-slate-200 px-2.5 py-2.5">मो.</th>
              <th className="border-r border-slate-200 px-2.5 py-2.5">
                Amount
              </th>
              {kistCols.map((num) => (
                <th
                  key={num}
                  className="min-w-[68px] border-r border-slate-200 px-1.5 py-2.5 text-center"
                >
                  {num}
                </th>
              ))}
              <th className="px-2.5 py-2.5 text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/80">
            {borrowers.map((b, idx) => {
              const payments = txByBorrower.get(b.id) || [];
              const badge = getBorrowerBadgeInfo(b, todayISO);
              const kist = parseKistPlan(b);
              const telHref = normalizePhoneForTel(b.phone);
              const waHref = buildWhatsAppReminderUrl(
                b,
                todayISO,
                collectorName
              );
              const isSettled = b.remaining_principal <= 0;
              const badgeCls =
                badge.tone === "red"
                  ? "bg-rose-50 text-rose-700"
                  : badge.tone === "amber"
                    ? "bg-amber-50 text-amber-800"
                    : "bg-emerald-50 text-[#064E3B]";

              return (
                <tr
                  key={b.id}
                  className={
                    isSettled
                      ? "bg-emerald-50/30 hover:bg-emerald-50/60"
                      : "hover:bg-slate-50/80"
                  }
                >
                  <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-2 py-2.5 text-center font-bold text-slate-500 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="sticky left-8 z-10 border-r border-slate-200 bg-white px-3 py-2.5">
                    <Link
                      href={`/borrowers/${b.id}`}
                      className="block font-bold text-[#0F172A] hover:text-[#064E3B] hover:underline"
                    >
                      {b.name}
                    </Link>
                    <span className="text-[10px] font-semibold text-slate-400">
                      Baaki: {formatINR(b.remaining_principal)}
                    </span>
                  </td>
                  <td className="border-r border-slate-200 px-2.5 py-2.5 font-medium text-slate-600 tabular-nums">
                    <div>{b.phone || "—"}</div>
                    {telHref && (
                      <div className="mt-1 flex items-center gap-1">
                        <a
                          href={`tel:${telHref}`}
                          title="Call"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                        >
                          <Phone className="h-3 w-3" />
                        </a>
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="WhatsApp Reminder (Hindi)"
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-emerald-200 bg-emerald-50 text-[#064E3B] hover:bg-emerald-100"
                        >
                          <MessageCircle className="h-3 w-3" />
                        </a>
                      </div>
                    )}
                  </td>
                  <td className="border-r border-slate-200 px-2.5 py-2.5 tabular-nums">
                    <div className="font-extrabold text-[#0F172A]">
                      {formatINR(b.principal_amount)}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {formatMiniDate(b.start_date)}
                    </div>
                  </td>

                  {kistCols.map((col, cIdx) => {
                    const tx = payments[cIdx];
                    const expectedKist = kist ? kist.installmentAmount : 0;
                    const isPartial =
                      tx && expectedKist > 0 && tx.amount < expectedKist;
                    return (
                      <td
                        key={col}
                        className={`border-r border-slate-200 px-1.5 py-2 text-center tabular-nums ${
                          tx
                            ? isPartial
                              ? "bg-amber-50/80"
                              : "bg-emerald-50/50"
                            : ""
                        }`}
                      >
                        {tx ? (
                          <div>
                            <div
                              className={`font-extrabold ${
                                isPartial
                                  ? "text-amber-800"
                                  : "text-[#064E3B]"
                              }`}
                            >
                              {tx.amount}
                            </div>
                            <div className="text-[9px] text-slate-500">
                              {formatMiniDate(tx.payment_date)}
                            </div>
                          </div>
                        ) : !isSettled && cIdx === payments.length ? (
                          <button
                            type="button"
                            onClick={() => onQuickCollect(b)}
                            className="rounded-md bg-[#064E3B] px-1.5 py-1 text-[10px] font-bold text-white hover:bg-[#047857]"
                          >
                            + Pay
                          </button>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                    );
                  })}

                  <td className="px-2.5 py-2.5 text-center">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeCls}`}
                    >
                      {isSettled ? "All Close ✓" : badge.label}
                    </span>
                    <div className="mt-0.5 text-[9px] font-semibold text-slate-500">
                      {badge.detail}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
