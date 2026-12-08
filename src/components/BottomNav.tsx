"use client";

import { BookOpen, Download, Plus, Settings2 } from "lucide-react";

interface BottomNavProps {
  onAddBorrower: () => void;
  onExportCSV: () => void;
  onOpenSetup: () => void;
}

export function BottomNav({
  onAddBorrower,
  onExportCSV,
  onOpenSetup,
}: BottomNavProps) {
  return (
    <nav
      aria-label="Primary mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-2">
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-3 text-[#064E3B]"
        >
          <BookOpen className="h-5 w-5" />
          <span className="text-[11px] font-bold">Khaata</span>
        </button>

        <button
          type="button"
          onClick={onExportCSV}
          className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-3 text-slate-600 transition hover:text-[#0F172A]"
        >
          <Download className="h-5 w-5" />
          <span className="text-[11px] font-semibold">Export CSV</span>
        </button>

        <button
          type="button"
          onClick={onAddBorrower}
          className="inline-flex min-h-[46px] items-center gap-1.5 rounded-full bg-[#064E3B] px-5 text-sm font-bold text-white shadow-float transition hover:bg-[#047857] active:scale-[0.97]"
        >
          <Plus className="h-4 w-4 text-emerald-300" />
          Add Borrower
        </button>

        <button
          type="button"
          onClick={onOpenSetup}
          className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-3 text-slate-600 transition hover:text-[#0F172A]"
        >
          <Settings2 className="h-5 w-5" />
          <span className="text-[11px] font-semibold">Cloud</span>
        </button>
      </div>
    </nav>
  );
}
