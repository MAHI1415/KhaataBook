"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BottomNav } from "@/components/BottomNav";
import { BorrowerCard } from "@/components/BorrowerCard";
import { BorrowerFormModal } from "@/components/BorrowerFormModal";
import { PaymentModal } from "@/components/PaymentModal";
import { SetupGuideModal } from "@/components/SetupGuideModal";
import { SummaryGrid } from "@/components/SummaryGrid";
import {
  calculateDashboardSummary,
  exportKhaataToCSV,
  getBorrowerStatus,
  getTodayISO,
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
  FilterTab,
  RecordPaymentInput,
} from "@/types/khaata";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Database,
  Download,
  IndianRupee,
  Plus,
  Search,
  ShieldCheck,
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterTab>("all");
  const [showSettledSection, setShowSettledSection] = useState(true);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingBorrower, setEditingBorrower] = useState<Borrower | null>(null);
  const [collectingBorrower, setCollectingBorrower] = useState<Borrower | null>(
    null
  );
  const [isSetupOpen, setIsSetupOpen] = useState(false);

  const todayISO = getTodayISO();

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const list = await fetchBorrowers();
      setBorrowers(list);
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

  const filterCounts = useMemo(() => {
    let activeAll = 0;
    let dueToday = 0;
    let overdue = 0;
    let paid = 0;
    let settled = 0;
    for (const b of borrowers) {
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
  }, [borrowers, todayISO]);

  const searchFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return borrowers.filter((b) => {
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q) ||
        b.notes.toLowerCase().includes(q)
      );
    });
  }, [borrowers, searchQuery]);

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
      showToast(`Saved ${created.name} permanently`);
    }
  };

  const handleConfirmPayment = async (input: RecordPaymentInput) => {
    const { borrower: updated } = await recordPayment(input);
    setBorrowers((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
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
      showToast(`Deleted ${borrower.name}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete borrower."
      );
    }
  };

  const handleExportCSV = async () => {
    try {
      const transactions = await fetchAllTransactions();
      exportKhaataToCSV(borrowers, transactions);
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
                  Hisab-Kitab &amp; Collection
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
                onClick={handleExportCSV}
                title="Export CSV Backup"
                aria-label="Export CSV Backup"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50"
              >
                <Download className="h-4 w-4" />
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

        {/* Filter Chips */}
        <section aria-label="Filter borrowers">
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
        </section>

        {/* Active Borrowers Section */}
        {activeFilter !== "settled" && (
          <section aria-label="Active borrowers" className="space-y-3">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Active Accounts — चालू खाते ({activeBorrowers.length})
              </h2>
              <span className="text-[11px] font-medium text-slate-400">
                Tap for ledger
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
                    : "No active borrowers match this filter"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {borrowers.length === 0
                    ? "Tap + Add Borrower to record your first loan with fixed extra or % interest."
                    : "Try switching tabs or clearing your search."}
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
                  onQuickCollect={(b) => setCollectingBorrower(b)}
                  onDelete={handleDeleteBorrower}
                />
              ))
            )}
          </section>
        )}

        {/* Separate Settled / Closed Accounts Section */}
        {(activeFilter === "settled" ||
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
        onExportCSV={handleExportCSV}
        onOpenSetup={() => setIsSetupOpen(true)}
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
        onClose={() => setIsSetupOpen(false)}
      />
    </div>
  );
}
