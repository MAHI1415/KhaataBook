export type CollectionFrequency = "weekly" | "monthly";
export type InterestType = "rate" | "fixed";
export type LoanMode = "kist" | "fixed" | "rate";
export type TransactionType =
  | "interest"
  | "principal"
  | "both"
  | "disbursement"
  | "penalty";
export type BorrowerStatus =
  | "settled"
  | "paid"
  | "due_today"
  | "upcoming"
  | "overdue";
export type FilterTab = "all" | "due_today" | "overdue" | "paid" | "settled";
export type WeekdayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export type DayFilter = "all" | WeekdayKey;

export interface KistPlan {
  isKist: boolean;
  totalInstallments: number;
  installmentAmount: number;
  principalPerKist: number;
  interestPerKist: number;
  paidInstallments: number;
  remainingInstallments: number;
  totalExpectedReturn: number;
  totalExpectedInterest: number;
  remainingInterestExpected: number;
  totalRemainingPayable: number;
}

export interface BorrowerCycleBreakdown {
  cyclePrincipalDue: number;
  cycleInterestDue: number;
  cycleTotalDue: number;
  accruedPenalty: number;
  totalDueWithPenalty: number;
}

export interface DayForecast {
  key: WeekdayKey;
  short: string;
  full: string;
  dayIndex: number;
  borrowerCount: number;
  expectedPrincipal: number;
  expectedInterest: number;
  expectedPenalty: number;
  expectedTotal: number;
}

export interface Borrower {
  id: string;
  name: string;
  phone: string;
  principal_amount: number;
  remaining_principal: number;
  interest_type: InterestType;
  interest_rate: number; // % per cycle (weekly or monthly)
  fixed_interest_amount: number; // ₹ fixed per cycle
  daily_penalty_amount: number; // ₹ fixed penalty per late day
  frequency: CollectionFrequency;
  start_date: string; // YYYY-MM-DD
  next_due_date: string; // YYYY-MM-DD
  last_payment_date: string | null; // YYYY-MM-DD
  total_interest_collected: number;
  total_principal_collected: number;
  total_penalty_collected: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: string;
  borrower_id: string;
  type: TransactionType;
  amount: number;
  interest_amount: number;
  principal_amount: number;
  penalty_amount: number;
  payment_date: string; // YYYY-MM-DD
  advance_due_date: boolean;
  previous_due_date: string | null;
  notes: string;
  created_at: string;
}

export interface BorrowerFormValues {
  name: string;
  phone: string;
  principal_amount: number;
  interest_type: InterestType;
  interest_rate: number;
  fixed_interest_amount: number;
  daily_penalty_amount: number;
  frequency: CollectionFrequency;
  start_date: string;
  next_due_date: string;
  notes: string;
}

export interface RecordPaymentInput {
  borrower_id: string;
  type: "interest" | "principal" | "both";
  interest_amount: number;
  principal_amount: number;
  penalty_amount: number;
  payment_date: string;
  advance_due_date: boolean;
  notes: string;
}

export interface DashboardSummary {
  totalPrincipalLent: number;
  totalRemainingPrincipal: number;
  expectedCycleTotal: number;
  expectedCyclePrincipal: number;
  expectedCycleInterest: number;
  expectedMonthlyInterest: number;
  expectedWeeklyInterest: number;
  totalExpectedInterestNormalizedMonthly: number;
  totalCollectedSoFar: number;
  totalInterestCollected: number;
  totalPrincipalCollected: number;
  totalPenaltyCollected: number;
  pendingDuesAmount: number;
  pendingPrincipalDues: number;
  pendingInterestDues: number;
  pendingPenaltyAmount: number;
  pendingDuesCount: number;
  overdueCount: number;
  dueTodayCount: number;
  activeCount: number;
  settledCount: number;
}
