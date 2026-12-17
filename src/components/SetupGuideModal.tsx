"use client";

import { useState } from "react";
import { DEFAULT_COLLECTOR_NAME } from "@/lib/calculations";
import { isSupabaseConfigured } from "@/lib/supabase";
import { Cloud, Database, ShieldCheck, UserCheck, X } from "lucide-react";

interface SetupGuideModalProps {
  isOpen: boolean;
  collectorName: string;
  onSaveCollectorName: (name: string) => void;
  onClose: () => void;
}

export function SetupGuideModal({
  isOpen,
  collectorName,
  onSaveCollectorName,
  onClose,
}: SetupGuideModalProps) {
  const [nameInput, setNameInput] = useState(
    collectorName || DEFAULT_COLLECTOR_NAME
  );

  if (!isOpen) return null;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveCollectorName(nameInput.trim() || DEFAULT_COLLECTOR_NAME);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                isSupabaseConfigured
                  ? "bg-emerald-100 text-[#064E3B]"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {isSupabaseConfigured ? (
                <Cloud className="h-4 w-4" />
              ) : (
                <Database className="h-4 w-4" />
              )}
            </span>
            <div>
              <h2
                id="setup-modal-title"
                className="text-base font-extrabold text-[#0F172A]"
              >
                {isSupabaseConfigured
                  ? "Supabase Cloud Connected"
                  : "Connect Supabase Cloud"}
              </h2>
              <p className="text-xs text-slate-500">
                {isSupabaseConfigured
                  ? "Aapka saara hisab-kitab cloud mein permanently save hai"
                  : "Abhi browser mein save ho raha hai — cloud sync ke liye keys lagayein"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup modal"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-4 text-xs leading-relaxed text-slate-600">
          {/* Collection Boy Setting */}
          <form
            onSubmit={handleSaveName}
            className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5"
          >
            <label className="flex items-center gap-1.5 font-bold text-[#0F172A]">
              <UserCheck className="h-4 w-4 text-[#064E3B]" />
              Collection Boy Name (WhatsApp Message में नाम)
            </label>
            <p className="mt-0.5 text-[11px] text-slate-500">
              हर हिंदी WhatsApp रिमाइंडर में यही नाम जाएगा:
            </p>
            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder={DEFAULT_COLLECTOR_NAME}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-[#0F172A] outline-none focus:border-[#064E3B]"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#064E3B] px-4 text-xs font-bold text-white hover:bg-[#047857]"
              >
                Save
              </button>
            </div>
          </form>

          <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-[#064E3B]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#10B981]" />
            <div>
              <p className="font-bold">Permanent Record Protection</p>
              <p className="mt-0.5 text-emerald-900/80">
                Aapke saare active aur settled (चुकता) khaaton ka record hamesha
                save rehta hai. Kisi bhi ek person ko hatana ho toh card par
                delete icon se safely delete kar sakte hain.
              </p>
            </div>
          </div>

          {!isSupabaseConfigured && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="font-bold text-[#0F172A]">
                Supabase + Vercel Live Setup (3 Steps):
              </p>
              <ol className="mt-2 list-decimal space-y-1.5 pl-4">
                <li>
                  <span className="font-semibold text-[#064E3B]">
                    supabase.com
                  </span>{" "}
                  par free project banayein → <strong>SQL Editor</strong> mein{" "}
                  <code className="rounded bg-slate-200/70 px-1 py-0.5 text-[11px] font-semibold text-[#0F172A]">
                    supabase/schema.sql
                  </code>{" "}
                  run karein.
                </li>
                <li>
                  <strong>Project Settings → API</strong> se{" "}
                  <strong>Project URL</strong> aur{" "}
                  <strong>anon public key</strong> copy karein.
                </li>
                <li>
                  <strong>Vercel → Environment Variables</strong> mein paste
                  karein:
                  <div className="mt-1.5 rounded-lg bg-slate-900 p-2.5 font-mono text-[11px] text-emerald-300">
                    NEXT_PUBLIC_SUPABASE_URL=...
                    <br />
                    NEXT_PUBLIC_SUPABASE_ANON_KEY=...
                  </div>
                </li>
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
