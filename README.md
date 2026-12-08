# KhaataBook — Personal Loan & Collection Manager

A mobile-first, modern fintech web application (Hisab-Kitab / Khaata) built with **Next.js (App Router)**, **Tailwind CSS**, **Lucide React**, and **Supabase** (with automatic LocalStorage demo fallback).

## Features
- **Dashboard Summary Cards**: Principal Lent, Expected Weekly/Monthly Interest, Total Collected So Far, and Pending Dues.
- **Add / Edit Borrower**: Supports `%` interest rate or fixed `₹` interest per `Weekly` or `Monthly` cycle with live auto-calculation of recurring interest and next due date.
- **Search & Status Filters**: Instant search by name, phone, or note, plus `All`, `Due Today`, `Overdue`, and `Paid` filter tabs.
- **1-Tap Collection & History**: Record Interest, Principal, or combined payments with automatic remaining principal updates and `Next Due Date` advancement (`+7 days` or `+1 month`).
- **1-Click WhatsApp Reminder & Call**: Pre-filled polite payment reminder directly via `wa.me` and one-tap `tel:` call.
- **CSV / Excel Export**: Downloads a UTF-8 BOM `.csv` backup of all borrowers and payment history.

## 4-Step Setup (Supabase + Vercel)
1. **Create Supabase Project & Run SQL**: Create a free project on [supabase.com](https://supabase.com), open **SQL Editor**, and run [`supabase/schema.sql`](./supabase/schema.sql).
2. **Copy API Keys**: In Supabase **Project Settings → API**, copy your **Project URL** and **anon public key**.
3. **Configure Environment Variables**:
   - Local: Copy `.env.local.example` to `.env.local` and paste `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   - Vercel: Add the same two variables in **Vercel → Project Settings → Environment Variables**.
4. **Run / Deploy**:
   - Local preview: `npm install && npm run dev`
   - Deploy live: Push to GitHub and import into [vercel.com](https://vercel.com) for 1-click deployment.
