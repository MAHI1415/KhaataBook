"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BottomNav } from "@/components/BottomNav";
import { BorrowerCard } from "@/components/BorrowerCard";
import { BorrowerFormModal } from "@/components/BorrowerFormModal";
import { PaymentModal } from "@/components/PaymentModal";
import { PdfReportModal, PdfScope } from "@/components/PdfReportModal";
import { RegisterTable } from "@/components/RegisterTable";
import { SetupGuideModal } from "@/components/SetupGuideModal";
import { SummaryGrid } from "@/components/SummaryGrid";
import {
  calculateDailyForecasts,
  calculateDashboardSummary,
  DEFAULT_COLLECTOR_NAME,
  exportKhaataToCSV,
  formatINR,
  formatShortDate,
  getBorrowerCycleBreakdown,
  getBorrowerStatus,
  getTodayISO,
  getWeekdayInfo,
  getWeekdayKey,
  WEEKDAYS,
} from "@/lib/calculations";
import {
  createBorrower,
  deleteBorrower,
  fetchAllTransactions,
  fetchBorrowers,
  recordPayment,
  updateBorrower,
} from "@/lib/dataService";
import { isSupabaseConfigured } from "@/lib/supabase";
import {
  Borrower,
  BorrowerFormValues,
  DayFilter,
  FilterTab,
  RecordPaymentInput,
  Transaction,
} from "@/types/khaata";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Database,
  FileText,
  History,
  IndianRupee,
  LayoutGrid,
  Plus,
  Search,
  ShieldCheck,
  Table2,
  X,
} from "lucide-react";

const STATUS_PRIORITY: Record<string, number> = {
  overdue: 0,
  due_today: 1,
  upcoming: 2,
  paid: 3,
  settled: 4,
};

export default function HomePage() {
  const [borrowers, setBorrowers] = useState<Borrower[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterTab>("all");
  const [activeDay, setActiveDay] = useState<DayFilter>("all");
  const [viewMode, setViewMode] = useState<"cards" | "register">("cards");
  const [showDailyForecast, setShowDailyForecast] = useState(false);
  const [showSettledSection, setShowSettledSection] = useState(true);
  const [showDayHistory, setShowDayHistory] = useState(true);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingBorrower, setEditingBorrower] = useState<Borrower | null>(null);
  const [collectingBorrower, setCollectingBorrower] = useState<Borrower | null>(
    null
  );
  const [isSetupOpen, setIsSetupOpen] = useState(false);
  const [isPdfMenuOpen, setIsPdfMenuOpen] = useState(false);
  const [pdfScope, setPdfScope] = useState<PdfScope | null>(null);
  const [collectorName, setCollectorName] = useState(DEFAULT_COLLECTOR_NAME);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem("khaata_collector_name");
      if (saved && saved.trim()) setCollectorName(saved.trim());
    }
  }, []);

  const handleSaveCollectorName = (name: string) => {
    const clean = name.trim() || DEFAULT_COLLECTOR_NAME;
    setCollectorName(clean);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("khaata_collector_name", clean);
    }
    showToast(`Collector set to ${clean}`);
  };

  const todayISO = getTodayISO();
  const todayWeekdayKey = getWeekdayKey(todayISO);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const [list, txs] = await Promise.all([
        fetchBorrowers(),
        fetchAllTransactions(),
      ]);
      setBorrowers(list);
      setTransactions(txs);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load khaata records."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const summary = useMemo(
    () => calculateDashboardSummary(borrowers, todayISO),
    [borrowers, todayISO]
  );

  const dailyForecasts = useMemo(
    () => calculateDailyForecasts(borrowers, todayISO),
    [borrowers, todayISO]
  );

  const dayFilteredBorrowers = useMemo(() => {
    if (activeDay === "all") return borrowers;
    return borrowers.filter(
      (b) => getWeekdayKey(b.next_due_date) === activeDay
    );
  }, [borrowers, activeDay]);

  const filterCounts = useMemo(() => {
    let activeAll = 0;
    let dueToday = 0;
    let overdue = 0;
    let paid = 0;
    let settled = 0;
    for (const b of dayFilteredBorrowers) {
      const s = getBorrowerStatus(b, todayISO);
      if (s === "settled") {
        settled += 1;
      } else {
        activeAll += 1;
        if (s === "due_today") dueToday += 1;
        else if (s === "overdue") overdue += 1;
        else if (s === "paid") paid += 1;
      }
    }
    return {
      all: activeAll,
      due_today: dueToday,
      overdue,
      paid,
      settled,
    };
  }, [dayFilteredBorrowers, todayISO]);

  const searchFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dayFilteredBorrowers.filter((b) => {
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        b.notes.toLowerCase().includes(q)
      );
    });
  }, [dayFilteredBorrowers, searchQuery]);

  const activeBorrowers = useMemo(() => {
    return searchFiltered
      .filter((b) => {
        const s = getBorrowerStatus(b, todayISO);
        if (s === "settled") return false;
        if (activeFilter === "all") return true;
        if (activeFilter === "settled") return false;
        return s === activeFilter;
      })
      .sort((a, b) => {
        const sa = STATUS_PRIORITY[getBorrowerStatus(a, todayISO)] ?? 9;
        const sb = STATUS_PRIORITY[getBorrowerStatus(b, todayISO)] ?? 9;
        if (sa !== sb) return sa - sb;
        return a.next_due_date.localeCompare(b.next_due_date);
      });
  }, [searchFiltered, activeFilter, todayISO]);

  const settledBorrowers = useMemo(() => {
    return searchFiltered
      .filter((b) => getBorrowerStatus(b, todayISO) === "settled")
      .sort((a, b) =>
        (b.last_payment_date || b.updated_at).localeCompare(
          a.last_payment_date || a.updated_at
        )
      );
  }, [searchFiltered, todayISO]);

  const selectedDayInfo = useMemo(() => {
    if (activeDay === "all") return null;
    const weekday = WEEKDAYS.find((w) => w.key === activeDay) || WEEKDAYS[0];
    const dayIds = new Set(dayFilteredBorrowers.map((b) => b.id));
    const borrowerMap = new Map<string, Borrower>(
      dayFilteredBorrowers.map((b) => [b.id, b])
    );
    const dayTxs = transactions
      .filter((tx) => dayIds.has(tx.borrower_id))
      .sort((a, b) => b.payment_date.localeCompare(a.payment_date));

    let totalRemainingPrincipal = 0;
    let expectedCyclePrincipal = 0;
    let expectedCycleInterest = 0;
    let expectedPenalty = 0;
    let totalCollected = 0;
    for (const b of dayFilteredBorrowers) {
      totalRemainingPrincipal += b.remaining_principal;
      if (b.remaining_principal > 0) {
        const bd = getBorrowerCycleBreakdown(b, todayISO);
        expectedCyclePrincipal += bd.cyclePrincipalDue;
        expectedCycleInterest += bd.cycleInterestDue;
        expectedPenalty += bd.accruedPenalty;
      }
      totalCollected +=
        b.total_interest_collected +
        b.total_principal_collected +
        (b.total_penalty_collected || 0);
    }

    return {
      weekday,
      borrowerCount: dayFilteredBorrowers.length,
      totalRemainingPrincipal,
      expectedCyclePrincipal,
      expectedCycleInterest,
      expectedPenalty,
      expectedCycleTotal:
        expectedCyclePrincipal + expectedCycleInterest + expectedPenalty,
      totalCollected,
      dayTxs,
      borrowerMap,
    };
  }, [activeDay, dayFilteredBorrowers, transactions, todayISO]);

  const handleSaveBorrower = async (values: BorrowerFormValues) => {
    if (editingBorrower) {
      const updated = await updateBorrower(editingBorrower.id, values);
      setBorrowers((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      showToast(`Updated ${updated.name}'s account`);
    } else {
      const created = await createBorrower(values);
      setBorrowers((prev) => [created, ...prev]);
      const freshTxs = await fetchAllTransactions();
      setTransactions(freshTxs);
      const dayLabel = getWeekdayInfo(created.next_due_date).full;
      showToast(`Saved ${created.name} (${dayLabel})`);
    }
  };

  const handleConfirmPayment = async (input: RecordPaymentInput) => {
    const { borrower: updated, transaction } = await recordPayment(input);
    setBorrowers((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
    setTransactions((prev) => [transaction, ...prev]);
    showToast(
      updated.remaining_principal <= 0
        ? `${updated.name} account closed & archived!`
        : `Payment recorded for ${updated.name}`
    );
  };

  const handleDeleteBorrower = async (borrower: Borrower) => {
    try {
      await deleteBorrower(borrower.id);
      setBorrowers((prev) => prev.filter((item) => item.id !== borrower.id));
      setTransactions((prev) =>
        prev.filter((tx) => tx.borrower_id !== borrower.id)
      );
      showToast(`Deleted ${borrower.name}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete borrower."
      );
    }
  };

  const handleExportCSV = async () => {
    try {
      const allTxs = await fetchAllTransactions();
      exportKhaataToCSV(borrowers, allTxs);
      showToast("Downloaded CSV backup");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to export CSV backup."
      );
    }
  };

  const filterTabs: { id: FilterTab; label: string; count: number }[] = [
    { id: "all", label: "Active", count: filterCounts.all },
    { id: "due_today", label: "Due Today", count: filterCounts.due_today },
    { id: "overdue", label: "Overdue", count: filterCounts.overdue },
    { id: "paid", label: "Paid", count: filterCounts.paid },
    { id: "settled", label: "Closed ✓", count: filterCounts.settled },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-28">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-lg px-4 pb-3 pt-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#064E3B] text-white shadow-sm">
                <IndianRupee className="h-5 w-5 text-emerald-300" />
              </div>
              <div>
                <h1 className="text-base font-extrabold tracking-tight text-[#0F172A]">
                  KhaataBook
                </h1>
                <p className="text-[11px] font-medium text-slate-500">
                  कलेक्शन: <span className="font-bold text-[#064E3B]">{collectorName}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsSetupOpen(true)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-2.5 text-[11px] font-bold transition ${
                  isSupabaseConfigured
                    ? "bg-emerald-50 text-[#064E3B] ring-1 ring-emerald-200"
                    : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                }`}
              >
                {isSupabaseConfigured ? (
                  <>
                    <Cloud className="h-3.5 w-3.5 text-[#10B981]" />
                    Cloud Live
                  </>
                ) : (
                  <>
                    <Database className="h-3.5 w-3.5 text-amber-600" />
                    Connect Cloud
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsPdfMenuOpen(true)}
                title="Download PDF Report"
                aria-label="Download PDF Report"
                className="inline-flex h-9 items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-bold text-[#064E3B] transition hover:bg-emerald-100"
              >
                <FileText className="h-3.5 w-3.5" />
                PDF
              </button>
            </div>
          </div>

          <div className="relative mt-3">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search borrower name, phone, or note..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2.5 pl-10 pr-9 text-sm font-medium text-[#0F172A] placeholder:text-slate-400 outline-none transition focus:border-[#064E3B] focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-slate-200 text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-lg space-y-4 px-4 pt-4">
        {error && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <div>
              <p>{error}</p>
              <button
                type="button"
                onClick={() => setIsSetupOpen(true)}
                className="mt-1 font-bold underline"
              >
                Check Supabase Setup Guide
              </button>
            </div>
          </div>
        )}

        <SummaryGrid summary={summary} />

        {/* Monday to Sunday Collection Day Strip + Har Din Ka Hisab */}
        <section
          aria-label="Filter by collection day (Monday to Sunday)"
          className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-card"
        >
          <div className="mb-2 flex items-center justify-between px-0.5">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600">
              <CalendarDays className="h-3.5 w-3.5 text-[#064E3B]" />
              Har Din Ka Hisab (Mon – Sun)
            </span>
            <div className="flex items-center gap-2.5">
              {borrowers.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowDailyForecast((v) => !v)}
                  className="text-[11px] font-bold text-[#064E3B] hover:underline"
                >
                  {showDailyForecast ? "Hide 7-Day Sheet" : "7-Day Sheet"}
                </button>
              )}
              {activeDay !== "all" && (
                <button
                  type="button"
                  onClick={() => setActiveDay("all")}
                  className="text-[11px] font-bold text-amber-700 hover:underline"
                >
                  All Days
                </button>
              )}
            </div>
          </div>

          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setActiveDay("all")}
              className={`inline-flex min-h-[36px] shrink-0 items-center rounded-xl px-3 text-xs font-bold transition ${
                activeDay === "all"
                  ? "bg-[#064E3B] text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              All Days
            </button>

            {dailyForecasts.map((day) => {
              const isSelected = activeDay === day.key;
              const isToday = todayWeekdayKey === day.key;
              return (
                <button
                  key={day.key}
                  type="button"
                  onClick={() => setActiveDay(day.key)}
                  className={`inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl px-2.5 text-xs font-bold transition ${
                    isSelected
                      ? "bg-[#064E3B] text-white shadow-sm"
                      : isToday
                        ? "border border-emerald-300 bg-emerald-50 text-[#064E3B]"
                        : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span>{day.short}</span>
                  {day.borrowerCount > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                        isSelected
                          ? "bg-white/20 text-white"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {day.borrowerCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* 7-Day Daily Expected Collection Breakdown (Mool + Byaj separated) */}
          {showDailyForecast && (
            <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Kis Din Kitna Paisa Aayega (Mool + Byaj Alag)
              </p>
              {dailyForecasts.map((day) => {
                const isToday = todayWeekdayKey === day.key;
                return (
                  <button
                    key={day.key}
                    type="button"
                    onClick={() => {
                      setActiveDay(day.key);
                      setShowDailyForecast(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition ${
                      day.borrowerCount > 0
                        ? isToday
                          ? "bg-emerald-50 ring-1 ring-emerald-200"
                          : "bg-slate-50 hover:bg-slate-100"
                        : "bg-slate-50/40 opacity-60"
                    }`}
                  >
                    <div>
                      <p className="font-bold text-[#0F172A]">
                        {day.full}{" "}
                        {isToday && (
                          <span className="ml-1 rounded bg-[#064E3B] px-1.5 py-0.5 text-[9px] font-bold text-white">
                            TODAY
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {day.borrowerCount}{" "}
                        {day.borrowerCount === 1 ? "person" : "log"} • Mool{" "}
                        {formatINR(day.expectedPrincipal)} + Byaj{" "}
                        {formatINR(day.expectedInterest)}
                        {day.expectedPenalty > 0
                          ? ` + Pen ${formatINR(day.expectedPenalty)}`
                          : ""}
                      </p>
                    </div>
                    <span className="font-extrabold text-[#064E3B] tabular-nums">
                      {formatINR(day.expectedTotal)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Selected Day Summary Banner (with Mool + Byaj split) */}
        {selectedDayInfo && (
          <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-extrabold text-[#064E3B]">
                  {selectedDayInfo.weekday.full} Khaata (
                  {selectedDayInfo.borrowerCount}{" "}
                  {selectedDayInfo.borrowerCount === 1 ? "Person" : "Log"})
                </h2>
                <p className="text-[11px] font-medium text-emerald-900/80">
                  Is din aane wala paisa — Mool aur Byaj alag
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setPdfScope({
                      type: "day",
                      dayKey: selectedDayInfo.weekday.key,
                      borrowers,
                      transactions,
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#064E3B] ring-1 ring-emerald-300 hover:bg-emerald-100"
                >
                  <FileText className="h-3 w-3" />
                  PDF
                </button>
                <span className="rounded-full bg-[#064E3B] px-2.5 py-1 text-[11px] font-bold text-white tabular-nums">
                  Aayega: {formatINR(selectedDayInfo.expectedCycleTotal)}
                </span>
              </div>
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-xl bg-white/90 p-2.5 text-xs">
              <div>
                <p className="text-[10px] font-semibold uppercase text-slate-400">
                  {selectedDayInfo.weekday.short} Mool
                </p>
                <p className="font-extrabold text-[#0F172A] tabular-nums">
                  {formatINR(selectedDayInfo.expectedCyclePrincipal)}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase text-slate-400">
                  {selectedDayInfo.weekday.short} Byaj
                </p>
                <p className="font-extrabold text-[#064E3B] tabular-nums">
                  {formatINR(selectedDayInfo.expectedCycleInterest)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-semibold uppercase text-slate-400">
                  Total Mila
                </p>
                <p className="font-extrabold text-emerald-700 tabular-nums">
                  {formatINR(selectedDayInfo.totalCollected)}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Status Filter Chips + Cards / Register View Switcher */}
        <section aria-label="Filter borrowers" className="space-y-2">
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
            {filterTabs.map((tab) => {
              const active = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveFilter(tab.id)}
                  className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold transition ${
                    active
                      ? "bg-[#064E3B] text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {borrowers.length > 0 && (
            <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white p-1">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition ${
                  viewMode === "cards"
                    ? "bg-[#064E3B] text-white shadow-sm"
                    : "text-slate-600 hover:text-[#0F172A]"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Cards View
              </button>
              <button
                type="button"
                onClick={() => setViewMode("register")}
                className={`flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition ${
                  viewMode === "register"
                    ? "bg-[#064E3B] text-white shadow-sm"
                    : "text-slate-600 hover:text-[#0F172A]"
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                Register Copy (1–10 Sheet)
              </button>
            </div>
          )}
        </section>

        {/* Register Copy Table View (Matches Notebook Layout) */}
        {viewMode === "register" && !loading && (
          <RegisterTable
            borrowers={
              activeFilter === "settled"
                ? settledBorrowers
                : activeFilter === "all"
                  ? [...activeBorrowers, ...settledBorrowers]
                  : activeBorrowers
            }
            transactions={transactions}
            todayISO={todayISO}
            collectorName={collectorName}
            title={
              selectedDayInfo
                ? `${selectedDayInfo.weekday.full} Register Sheet`
                : "Khaata Register Sheet"
            }
            onQuickCollect={(b) => setCollectingBorrower(b)}
          />
        )}

        {/* Active Borrowers Section */}
        {viewMode === "cards" && activeFilter !== "settled" && (
          <section aria-label="Active borrowers" className="space-y-3">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {selectedDayInfo
                  ? `${selectedDayInfo.weekday.full} Active (${activeBorrowers.length})`
                  : `Active Accounts — चालू खाते (${activeBorrowers.length})`}
              </h2>
              <span className="text-[11px] font-medium text-slate-400">
                Tap card for Person Dashboard
              </span>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="h-36 animate-pulse rounded-2xl border border-slate-200/70 bg-white p-4"
                  />
                ))}
              </div>
            ) : activeBorrowers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-9 text-center">
                <p className="text-sm font-bold text-[#0F172A]">
                  {borrowers.length === 0
                    ? "Your KhaataBook is ready for real records"
                    : selectedDayInfo
                      ? `No borrowers scheduled for ${selectedDayInfo.weekday.full}`
                      : "No active borrowers match this filter"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {borrowers.length === 0
                    ? "Tap + Add Borrower to record Kist (EMI) or interest loans with automatic Mool & Byaj split."
                    : "Try selecting All Days or adding a borrower for this day."}
                </p>
                {borrowers.length === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBorrower(null);
                      setIsFormOpen(true);
                    }}
                    className="mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-xs font-bold text-white shadow-sm hover:bg-[#047857]"
                  >
                    <Plus className="h-4 w-4" />
                    Add First Borrower
                  </button>
                )}
              </div>
            ) : (
              activeBorrowers.map((borrower) => (
                <BorrowerCard
                  key={borrower.id}
                  borrower={borrower}
                  todayISO={todayISO}
                  collectorName={collectorName}
                  onQuickCollect={(b) => setCollectingBorrower(b)}
                  onDelete={handleDeleteBorrower}
                />
              ))
            )}
          </section>
        )}

        {/* Combined Payment History for Selected Day */}
        {selectedDayInfo && selectedDayInfo.dayTxs.length > 0 && (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card">
            <button
              type="button"
              onClick={() => setShowDayHistory((v) => !v)}
              className="flex w-full items-center justify-between text-left"
            >
              <span className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#064E3B]">
                <History className="h-4 w-4 text-[#10B981]" />
                {selectedDayInfo.weekday.full} Payment History (
                {selectedDayInfo.dayTxs.length})
              </span>
              {showDayHistory ? (
                <ChevronUp className="h-4 w-4 text-slate-500" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-500" />
              )}
            </button>

            {showDayHistory && (
              <div className="mt-3 space-y-2">
                {selectedDayInfo.dayTxs.slice(0, 30).map((tx) => {
                  const person = selectedDayInfo.borrowerMap.get(
                    tx.borrower_id
                  );
                  const isDisb = tx.type === "disbursement";
                  const label = isDisb
                    ? "Loan Given"
                    : tx.type === "both"
                      ? "Kist (Mool + Byaj)"
                      : tx.type === "principal"
                        ? "Mool"
                        : "Byaj";
                  return (
                    <Link
                      key={tx.id}
                      href={`/borrowers/${tx.borrower_id}`}
                      className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 transition hover:bg-slate-100"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#0F172A]">
                          {person?.name || "Borrower"} •{" "}
                          <span className="font-semibold text-slate-500">
                            {label}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {formatShortDate(tx.payment_date)}
                          {!isDisb &&
                          (tx.principal_amount > 0 || tx.interest_amount > 0)
                            ? ` • M:${formatINR(tx.principal_amount)} B:${formatINR(
                                tx.interest_amount
                              )}`
                            : ""}
                          {tx.notes ? ` • ${tx.notes}` : ""}
                        </p>
                      </div>
                      <span
                        className={`ml-2 shrink-0 text-xs font-extrabold tabular-nums ${
                          isDisb ? "text-slate-700" : "text-[#064E3B]"
                        }`}
                      >
                        {isDisb ? "" : "+"}
                        {formatINR(tx.amount)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Separate Settled / Closed Accounts Section */}
        {viewMode === "cards" &&
          (activeFilter === "settled" ||
            (activeFilter === "all" && settledBorrowers.length > 0)) && (
          <section
            aria-label="Settled accounts"
            className="space-y-3 border-t border-slate-200/80 pt-4"
          >
            <button
              type="button"
              onClick={() => setShowSettledSection((v) => !v)}
              className="flex w-full items-center justify-between px-0.5 text-left"
            >
              <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#064E3B]">
                <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                Closed / Settled — चुकता खाते ({settledBorrowers.length})
              </span>
              {activeFilter !== "settled" &&
                (showSettledSection ? (
                  <ChevronUp className="h-4 w-4 text-slate-500" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-500" />
                ))}
            </button>

            {(activeFilter === "settled" || showSettledSection) &&
              (settledBorrowers.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center">
                  <p className="text-sm font-bold text-[#0F172A]">
                    No closed accounts yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    When someone pays off their full loan, their permanent
                    record automatically moves here.
                  </p>
                </div>
              ) : (
                settledBorrowers.map((borrower) => (
                  <BorrowerCard
                    key={borrower.id}
                    borrower={borrower}
                    todayISO={todayISO}
                    collectorName={collectorName}
                    onQuickCollect={(b) => setCollectingBorrower(b)}
                    onDelete={handleDeleteBorrower}
                  />
                ))
              ))}
          </section>
        )}
      </main>

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-lg">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            {toast}
          </div>
        </div>
      )}

      <BottomNav
        onAddBorrower={() => {
          setEditingBorrower(null);
          setIsFormOpen(true);
        }}
        onOpenPdfMenu={() => setIsPdfMenuOpen(true)}
        onOpenSetup={() => setIsSetupOpen(true)}
      />

      {/* PDF Download Options Sheet */}
      {isPdfMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[2px] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-extrabold text-[#0F172A]">
                  Download PDF Report
                </h2>
                <p className="text-xs text-slate-500">
                  सभी का, किसी एक दिन का, या किसी एक व्यक्ति की PDF बनाएं
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPdfMenuOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <button
                type="button"
                onClick={() => {
                  setIsPdfMenuOpen(false);
                  setPdfScope({
                    type: "all",
                    borrowers,
                    transactions,
                  });
                }}
                className="flex w-full items-center justify-between rounded-2xl bg-[#064E3B] p-4 text-left text-white shadow-sm hover:bg-[#047857]"
              >
                <div>
                  <p className="text-sm font-extrabold">
                    सभी का पूरा खाता (Full Week PDF)
                  </p>
                  <p className="text-[11px] text-emerald-100">
                    All {borrowers.length} accounts + Mon–Sun register sheets
                  </p>
                </div>
                <FileText className="h-5 w-5 text-emerald-200" />
              </button>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-xs font-bold text-[#0F172A]">
                  किसी एक दिन (Day-Wise) की PDF डाउनलोड करें:
                </p>
                <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                  {WEEKDAYS.map((wd) => (
                    <button
                      key={wd.key}
                      type="button"
                      onClick={() => {
                        setIsPdfMenuOpen(false);
                        setPdfScope({
                          type: "day",
                          dayKey: wd.key,
                          borrowers,
                          transactions,
                        });
                      }}
                      className="min-h-[38px] rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#064E3B] hover:bg-emerald-50"
                    >
                      {wd.short} PDF
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-dashed border-slate-200 px-3.5 py-2.5 text-xs text-slate-500">
                <span>किसी 1 Person की PDF के लिए उसके नाम पर टैप करें</span>
                <button
                  type="button"
                  onClick={() => {
                    setIsPdfMenuOpen(false);
                    handleExportCSV();
                  }}
                  className="font-bold text-slate-600 underline"
                >
                  Excel/CSV
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <PdfReportModal
        scope={pdfScope}
        collectorName={collectorName}
        onClose={() => setPdfScope(null)}
      />

      <BorrowerFormModal
        isOpen={isFormOpen}
        editingBorrower={editingBorrower}
        onClose={() => {
          setIsFormOpen(false);
          setEditingBorrower(null);
        }}
        onSave={handleSaveBorrower}
      />

      <PaymentModal
        isOpen={Boolean(collectingBorrower)}
        borrower={collectingBorrower}
        onClose={() => setCollectingBorrower(null)}
        onConfirm={handleConfirmPayment}
      />

      <SetupGuideModal
        isOpen={isSetupOpen}
        collectorName={collectorName}
        onSaveCollectorName={handleSaveCollectorName}
        onClose={() => setIsSetupOpen(false)}
      />
    </div>
  );
}
