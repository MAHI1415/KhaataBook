import {
  Borrower,
  BorrowerCycleBreakdown,
  BorrowerStatus,
  CollectionFrequency,
  DashboardSummary,
  DayForecast,
  InterestType,
  KistPlan,
  Transaction,
  WeekdayKey,
} from "@/types/khaata";

export interface WeekdayOption {
  key: WeekdayKey;
  short: string;
  full: string;
  dayIndex: number; // 0 = Sun, 1 = Mon ... 6 = Sat
}

export const WEEKDAYS: WeekdayOption[] = [
  { key: "mon", short: "Mon", full: "Monday", dayIndex: 1 },
  { key: "tue", short: "Tue", full: "Tuesday", dayIndex: 2 },
  { key: "wed", short: "Wed", full: "Wednesday", dayIndex: 3 },
  { key: "thu", short: "Thu", full: "Thursday", dayIndex: 4 },
  { key: "fri", short: "Fri", full: "Friday", dayIndex: 5 },
  { key: "sat", short: "Sat", full: "Saturday", dayIndex: 6 },
  { key: "sun", short: "Sun", full: "Sunday", dayIndex: 0 },
];

const KIST_TAG_REGEX = /\[KIST:(\d+):([\d.]+)\]\s*/i;

export function encodeKistNotes(
  userNotes: string,
  kist?: { totalInstallments: number; installmentAmount: number } | null
): string {
  const clean = stripKistTag(userNotes);
  if (
    !kist ||
    kist.totalInstallments <= 0 ||
    kist.installmentAmount <= 0
  ) {
    return clean;
  }
  const tag = `[KIST:${Math.round(kist.totalInstallments)}:${
    Math.round(kist.installmentAmount * 100) / 100
  }]`;
  return clean ? `${tag} ${clean}` : tag;
}

export function stripKistTag(notes: string | null | undefined): string {
  if (!notes) return "";
  return notes.replace(KIST_TAG_REGEX, "").trim();
}

export function calculateKistFromInputs(params: {
  principal: number;
  totalInstallments: number;
  installmentAmount: number;
}): {
  principalPerKist: number;
  interestPerKist: number;
  totalExpectedReturn: number;
  totalExpectedInterest: number;
} {
  const principal = Math.max(0, Number(params.principal) || 0);
  const count = Math.max(1, Math.round(Number(params.totalInstallments) || 1));
  const perKist = Math.max(0, Number(params.installmentAmount) || 0);

  const totalExpectedReturn = Math.round(count * perKist * 100) / 100;
  const totalExpectedInterest =
    Math.max(0, Math.round((totalExpectedReturn - principal) * 100) / 100);
  const principalPerKist = Math.round((principal / count) * 100) / 100;
  const interestPerKist =
    Math.max(0, Math.round((perKist - principalPerKist) * 100) / 100);

  return {
    principalPerKist,
    interestPerKist,
    totalExpectedReturn,
    totalExpectedInterest,
  };
}

export function parseKistPlan(borrower: Borrower): KistPlan | null {
  if (!borrower.notes) return null;
  const match = borrower.notes.match(KIST_TAG_REGEX);
  if (!match) return null;

  const totalInstallments = Math.max(1, parseInt(match[1], 10) || 1);
  const installmentAmount = Math.max(0, parseFloat(match[2]) || 0);
  if (installmentAmount <= 0) return null;

  const {
    principalPerKist,
    interestPerKist,
    totalExpectedReturn,
    totalExpectedInterest,
  } = calculateKistFromInputs({
    principal: borrower.principal_amount,
    totalInstallments,
    installmentAmount,
  });

  const remainingInstallments =
    borrower.remaining_principal <= 0
      ? 0
      : principalPerKist > 0
        ? Math.min(
            totalInstallments,
            Math.max(
              1,
              Math.ceil((borrower.remaining_principal - 0.5) / principalPerKist)
            )
          )
        : totalInstallments;

  const paidInstallments = Math.max(
    0,
    totalInstallments - remainingInstallments
  );
  const remainingInterestExpected =
    Math.round(remainingInstallments * interestPerKist * 100) / 100;
  const totalRemainingPayable =
    borrower.remaining_principal <= 0
      ? 0
      : Math.round(
          (borrower.remaining_principal + remainingInterestExpected) * 100
        ) / 100;

  return {
    isKist: true,
    totalInstallments,
    installmentAmount,
    principalPerKist,
    interestPerKist,
    paidInstallments,
    remainingInstallments,
    totalExpectedReturn,
    totalExpectedInterest,
    remainingInterestExpected,
    totalRemainingPayable,
  };
}

export function getTodayISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseISODate(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysToISO(dateStr: string, days: number): string {
  const d = parseISODate(dateStr);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function addFrequencyToDate(
  dateStr: string,
  frequency: CollectionFrequency
): string {
  if (!dateStr) return getTodayISO();
  const d = parseISODate(dateStr);
  if (frequency === "weekly") {
    d.setDate(d.getDate() + 7);
    return toISODate(d);
  }
  const originalDay = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + 1);
  const daysInTargetMonth = new Date(
    d.getFullYear(),
    d.getMonth() + 1,
    0
  ).getDate();
  d.setDate(Math.min(originalDay, daysInTargetMonth));
  return toISODate(d);
}

export function getWeekdayInfo(dateStr: string | null | undefined): WeekdayOption {
  if (!dateStr) return WEEKDAYS[0];
  const idx = parseISODate(dateStr).getDay();
  return WEEKDAYS.find((w) => w.dayIndex === idx) || WEEKDAYS[0];
}

export function getWeekdayKey(dateStr: string | null | undefined): WeekdayKey {
  return getWeekdayInfo(dateStr).key;
}

export function getNextDateForWeekday(
  targetDayIndex: number,
  fromISO: string = getTodayISO()
): string {
  const base = parseISODate(fromISO);
  const currentDay = base.getDay();
  let diff = (targetDayIndex - currentDay + 7) % 7;
  if (diff === 0) diff = 7;
  base.setDate(base.getDate() + diff);
  return toISODate(base);
}

export function daysBetween(fromISO: string, toISO: string): number {
  const a = parseISODate(fromISO);
  const b = parseISODate(toISO);
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.round((b.getTime() - a.getTime()) / msPerDay);
}

export function calculateRecurringInterestFromValues(params: {
  principal: number;
  interestType: InterestType;
  interestRate: number;
  fixedInterestAmount: number;
}): number {
  const { principal, interestType, interestRate, fixedInterestAmount } = params;
  if (principal <= 0) return 0;
  if (interestType === "fixed") {
    return Math.max(0, Math.round(fixedInterestAmount * 100) / 100);
  }
  const raw = (principal * Math.max(0, interestRate)) / 100;
  return Math.round(raw * 100) / 100;
}

export function calculateBorrowerRecurringInterest(borrower: Borrower): number {
  const kist = parseKistPlan(borrower);
  if (kist) {
    return borrower.remaining_principal <= 0 ? 0 : kist.interestPerKist;
  }
  return calculateRecurringInterestFromValues({
    principal: borrower.remaining_principal,
    interestType: borrower.interest_type,
    interestRate: borrower.interest_rate,
    fixedInterestAmount: borrower.fixed_interest_amount,
  });
}

export function getOverdueDays(
  borrower: Borrower,
  todayISO: string = getTodayISO()
): number {
  if (borrower.remaining_principal <= 0) return 0;
  if (borrower.next_due_date >= todayISO) return 0;
  return Math.max(0, daysBetween(borrower.next_due_date, todayISO));
}

export function calculateAccruedPenalty(
  borrower: Borrower,
  todayISO: string = getTodayISO()
): number {
  const lateDays = getOverdueDays(borrower, todayISO);
  if (lateDays <= 0) return 0;
  const perDay = Math.max(0, Number(borrower.daily_penalty_amount) || 0);
  return Math.round(lateDays * perDay * 100) / 100;
}

export function getBorrowerCycleBreakdown(
  borrower: Borrower,
  todayISO: string = getTodayISO()
): BorrowerCycleBreakdown {
  if (borrower.remaining_principal <= 0) {
    return {
      cyclePrincipalDue: 0,
      cycleInterestDue: 0,
      cycleTotalDue: 0,
      accruedPenalty: 0,
      totalDueWithPenalty: 0,
    };
  }

  const kist = parseKistPlan(borrower);
  const accruedPenalty = calculateAccruedPenalty(borrower, todayISO);

  if (kist) {
    const isLastKist =
      borrower.remaining_principal <= kist.principalPerKist + 1;
    const cyclePrincipalDue = isLastKist
      ? borrower.remaining_principal
      : Math.min(borrower.remaining_principal, kist.principalPerKist);
    const cycleInterestDue = kist.interestPerKist;
    const cycleTotalDue =
      Math.round((cyclePrincipalDue + cycleInterestDue) * 100) / 100;
    return {
      cyclePrincipalDue,
      cycleInterestDue,
      cycleTotalDue,
      accruedPenalty,
      totalDueWithPenalty:
        Math.round((cycleTotalDue + accruedPenalty) * 100) / 100,
    };
  }

  const cycleInterestDue = calculateBorrowerRecurringInterest(borrower);
  return {
    cyclePrincipalDue: 0,
    cycleInterestDue,
    cycleTotalDue: cycleInterestDue,
    accruedPenalty,
    totalDueWithPenalty:
      Math.round((cycleInterestDue + accruedPenalty) * 100) / 100,
  };
}

export function getBorrowerStatus(
  borrower: Borrower,
  todayISO: string = getTodayISO()
): BorrowerStatus {
  if (borrower.remaining_principal <= 0) {
    return "settled";
  }
  if (borrower.next_due_date < todayISO) {
    return "overdue";
  }
  if (borrower.next_due_date === todayISO) {
    return "due_today";
  }
  if (borrower.last_payment_date) {
    return "paid";
  }
  return "upcoming";
}

export interface StatusBadgeInfo {
  label: string;
  detail: string;
  tone: "emerald" | "amber" | "red" | "slate";
}

export function getBorrowerBadgeInfo(
  borrower: Borrower,
  todayISO: string = getTodayISO()
): StatusBadgeInfo {
  if (borrower.remaining_principal <= 0) {
    return {
      label: "✓ Closed",
      detail: "Hisaab Chukta",
      tone: "slate",
    };
  }
  const status = getBorrowerStatus(borrower, todayISO);
  const diff = daysBetween(todayISO, borrower.next_due_date);

  if (status === "overdue") {
    const lateDays = Math.abs(diff);
    return {
      label: "Overdue",
      detail: `${lateDays}d late`,
      tone: "red",
    };
  }
  if (status === "due_today") {
    return {
      label: "Due Today",
      detail: "Aaj lena hai",
      tone: "amber",
    };
  }
  if (status === "paid") {
    return {
      label: "✓ Paid",
      detail: `Next in ${diff}d`,
      tone: "emerald",
    };
  }
  return {
    label: "Pending",
    detail: `Due in ${diff}d`,
    tone: "amber",
  };
}

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const hasDecimals = Math.abs(safe % 1) > 0.001;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function formatShortDate(dateStr: string | null | undefined): string {
  if (!dateStr) return "—";
  const d = parseISODate(dateStr);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export const DEFAULT_COLLECTOR_NAME = "कमलेश मोरे";

export function normalizePhoneForTel(phone: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  return digits ? `+${digits}` : "";
}

export function normalizePhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

export function buildWhatsAppReminderUrl(
  borrower: Borrower,
  todayISO: string = getTodayISO(),
  collectorName: string = DEFAULT_COLLECTOR_NAME
): string {
  const phone = normalizePhoneForWhatsApp(borrower.phone);
  const breakdown = getBorrowerCycleBreakdown(borrower, todayISO);
  const kist = parseKistPlan(borrower);
  const lateDays = getOverdueDays(borrower, todayISO);
  const freqHindi = borrower.frequency === "weekly" ? "साप्ताहिक" : "मासिक";
  const collector = collectorName.trim() || DEFAULT_COLLECTOR_NAME;

  let message: string;
  if (borrower.remaining_principal <= 0) {
    const totalPaid =
      borrower.total_principal_collected +
      borrower.total_interest_collected +
      (borrower.total_penalty_collected || 0);
    message = [
      `🙏 *नमस्ते ${borrower.name} जी,*`,
      "",
      "आपका पूरा हिसाब चुकता हो चुका है।",
      `✅ *कुल जमा:* ${formatINR(totalPaid)}`,
      "🟢 *स्थिति:* खाता बंद (Closed)",
      "",
      "समय पर पेमेंट करने के लिए धन्यवाद! 🙏",
      `— *${collector}*`,
    ].join("\n");
  } else {
    const splitLine = kist
      ? ` (मूल: ${formatINR(breakdown.cyclePrincipalDue)} + ब्याज: ${formatINR(
          breakdown.cycleInterestDue
        )})`
      : "";
    const kistProgress = kist
      ? `\n📌 *किस्त:* ${kist.paidInstallments + 1} / ${kist.totalInstallments}`
      : "";

    if (breakdown.accruedPenalty > 0 || lateDays > 0) {
      const penaltyLine =
        breakdown.accruedPenalty > 0
          ? `\n⚠️ *लेट पेनल्टी (${lateDays} दिन):* ${formatINR(
              breakdown.accruedPenalty
            )}`
          : "";
      message = [
        `🙏 *नमस्ते ${borrower.name} जी,*`,
        "",
        `आपकी ${freqHindi} किस्त की तारीख *${formatShortDate(
          borrower.next_due_date
        )}* निकल चुकी है (${lateDays} दिन लेट):`,
        `💰 *किस्त राशि:* ${formatINR(breakdown.cycleTotalDue)}${splitLine}${penaltyLine}`,
        `🧾 *कुल देय राशि:* ${formatINR(breakdown.totalDueWithPenalty)}`,
        `📊 *बाकी मूलधन:* ${formatINR(borrower.remaining_principal)}${kistProgress}`,
        "",
        `कलेक्शन के लिए *${collector}* आपके पास आ रहे हैं — कृपया आज पेमेंट तैयार रखें (या UPI से भेजकर स्क्रीनशॉट शेयर करें)।`,
        "",
        "धन्यवाद! 🙏",
      ].join("\n");
    } else {
      message = [
        `🙏 *नमस्ते ${borrower.name} जी,*`,
        "",
        `आपकी ${freqHindi} किस्त की जानकारी:`,
        `💰 *देय किस्त:* ${formatINR(breakdown.cycleTotalDue)}${splitLine}`,
        `📅 *देय तारीख:* ${formatShortDate(borrower.next_due_date)}`,
        `📊 *बाकी मूलधन:* ${formatINR(borrower.remaining_principal)}${kistProgress}`,
        "",
        `कृपया समय पर पेमेंट कर दें। कलेक्शन के लिए *${collector}* आएंगे (या UPI से भेजकर रसीद भेज दें)।`,
        "",
        "धन्यवाद! 🙏",
      ].join("\n");
    }
  }

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function calculateDailyForecasts(
  borrowers: Borrower[],
  todayISO: string = getTodayISO()
): DayForecast[] {
  const map = new Map<WeekdayKey, DayForecast>();
  for (const w of WEEKDAYS) {
    map.set(w.key, {
      key: w.key,
      short: w.short,
      full: w.full,
      dayIndex: w.dayIndex,
      borrowerCount: 0,
      expectedPrincipal: 0,
      expectedInterest: 0,
      expectedPenalty: 0,
      expectedTotal: 0,
    });
  }

  for (const b of borrowers) {
    if (b.remaining_principal <= 0) continue;
    const key = getWeekdayKey(b.next_due_date);
    const entry = map.get(key);
    if (!entry) continue;
    const bd = getBorrowerCycleBreakdown(b, todayISO);
    entry.borrowerCount += 1;
    entry.expectedPrincipal += bd.cyclePrincipalDue;
    entry.expectedInterest += bd.cycleInterestDue;
    entry.expectedPenalty += bd.accruedPenalty;
    entry.expectedTotal += bd.totalDueWithPenalty;
  }

  return WEEKDAYS.map((w) => map.get(w.key)!);
}

export function calculateDashboardSummary(
  borrowers: Borrower[],
  todayISO: string = getTodayISO()
): DashboardSummary {
  let totalPrincipalLent = 0;
  let totalRemainingPrincipal = 0;
  let expectedCyclePrincipal = 0;
  let expectedCycleInterest = 0;
  let expectedMonthlyInterest = 0;
  let expectedWeeklyInterest = 0;
  let totalInterestCollected = 0;
  let totalPrincipalCollected = 0;
  let totalPenaltyCollected = 0;
  let pendingDuesAmount = 0;
  let pendingPrincipalDues = 0;
  let pendingInterestDues = 0;
  let pendingPenaltyAmount = 0;
  let pendingDuesCount = 0;
  let overdueCount = 0;
  let dueTodayCount = 0;
  let activeCount = 0;
  let settledCount = 0;

  for (const b of borrowers) {
    totalPrincipalLent += b.principal_amount;
    totalRemainingPrincipal += b.remaining_principal;
    totalInterestCollected += b.total_interest_collected;
    totalPrincipalCollected += b.total_principal_collected;
    totalPenaltyCollected += b.total_penalty_collected || 0;

    if (b.remaining_principal > 0) {
      activeCount += 1;
      const bd = getBorrowerCycleBreakdown(b, todayISO);
      expectedCyclePrincipal += bd.cyclePrincipalDue;
      expectedCycleInterest += bd.cycleInterestDue;

      if (b.frequency === "monthly") {
        expectedMonthlyInterest += bd.cycleInterestDue;
      } else {
        expectedWeeklyInterest += bd.cycleInterestDue;
      }

      const status = getBorrowerStatus(b, todayISO);
      if (status === "overdue") {
        overdueCount += 1;
        pendingDuesCount += 1;
        pendingPrincipalDues += bd.cyclePrincipalDue;
        pendingInterestDues += bd.cycleInterestDue;
        pendingPenaltyAmount += bd.accruedPenalty;
        pendingDuesAmount += bd.totalDueWithPenalty;
      } else if (status === "due_today") {
        dueTodayCount += 1;
        pendingDuesCount += 1;
        pendingPrincipalDues += bd.cyclePrincipalDue;
        pendingInterestDues += bd.cycleInterestDue;
        pendingDuesAmount += bd.cycleTotalDue;
      }
    } else {
      settledCount += 1;
    }
  }

  return {
    totalPrincipalLent,
    totalRemainingPrincipal,
    expectedCycleTotal: expectedCyclePrincipal + expectedCycleInterest,
    expectedCyclePrincipal,
    expectedCycleInterest,
    expectedMonthlyInterest,
    expectedWeeklyInterest,
    totalExpectedInterestNormalizedMonthly:
      expectedMonthlyInterest + expectedWeeklyInterest * 4,
    totalCollectedSoFar:
      totalInterestCollected + totalPrincipalCollected + totalPenaltyCollected,
    totalInterestCollected,
    totalPrincipalCollected,
    totalPenaltyCollected,
    pendingDuesAmount,
    pendingPrincipalDues,
    pendingInterestDues,
    pendingPenaltyAmount,
    pendingDuesCount,
    overdueCount,
    dueTodayCount,
    activeCount,
    settledCount,
  };
}

function csvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function exportKhaataToCSV(
  borrowers: Borrower[],
  transactions: Transaction[]
): void {
  const todayISO = getTodayISO();
  const lines: string[] = [];

  lines.push("BORROWERS SUMMARY");
  lines.push(
    [
      "Name",
      "Phone",
      "Status",
      "Plan Type",
      "Frequency",
      "Collection Day",
      "Original Principal (INR)",
      "Remaining Principal (INR)",
      "Principal Per Cycle (INR)",
      "Interest Per Cycle (INR)",
      "Total Kist Per Cycle (INR)",
      "Daily Late Penalty (INR/day)",
      "Current Accrued Penalty (INR)",
      "Total Interest Collected (INR)",
      "Total Principal Collected (INR)",
      "Total Penalty Collected (INR)",
      "Start Date",
      "Next Due Date",
      "Last Payment Date",
      "Notes",
    ]
      .map(csvCell)
      .join(",")
  );

  for (const b of borrowers) {
    const badge = getBorrowerBadgeInfo(b, todayISO);
    const bd = getBorrowerCycleBreakdown(b, todayISO);
    const kist = parseKistPlan(b);
    const dueDay = getWeekdayInfo(b.next_due_date);
    lines.push(
      [
        b.name,
        b.phone,
        `${badge.label} (${badge.detail})`,
        kist
          ? `Kist (${kist.paidInstallments}/${kist.totalInstallments})`
          : b.interest_type === "fixed"
            ? "Fixed Extra"
            : `${b.interest_rate}% Rate`,
        b.frequency,
        dueDay.full,
        b.principal_amount,
        b.remaining_principal,
        bd.cyclePrincipalDue,
        bd.cycleInterestDue,
        bd.cycleTotalDue,
        b.daily_penalty_amount || 0,
        bd.accruedPenalty,
        b.total_interest_collected,
        b.total_principal_collected,
        b.total_penalty_collected || 0,
        b.start_date,
        b.next_due_date,
        b.last_payment_date || "",
        stripKistTag(b.notes),
      ]
        .map(csvCell)
        .join(",")
    );
  }

  lines.push("");
  lines.push("PAYMENT & TRANSACTION HISTORY");
  lines.push(
    [
      "Payment Date",
      "Borrower Name",
      "Type",
      "Total Amount (INR)",
      "Interest Portion (INR)",
      "Principal Portion (INR)",
      "Penalty Portion (INR)",
      "Notes",
    ]
      .map(csvCell)
      .join(",")
  );

  const borrowerMap = new Map(borrowers.map((b) => [b.id, b.name]));
  const sortedTx = [...transactions].sort((a, b) =>
    b.payment_date.localeCompare(a.payment_date)
  );
  for (const tx of sortedTx) {
    lines.push(
      [
        tx.payment_date,
        borrowerMap.get(tx.borrower_id) || tx.borrower_id,
        tx.type,
        tx.amount,
        tx.interest_amount,
        tx.principal_amount,
        tx.penalty_amount || 0,
        tx.notes,
      ]
        .map(csvCell)
        .join(",")
    );
  }

  const csvContent = "\uFEFF" + lines.join("\r\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `khaata-book-${todayISO}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
