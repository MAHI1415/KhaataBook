import { addDaysToISO, getTodayISO } from "@/lib/calculations";
import { Borrower, Transaction } from "@/types/khaata";

export function createDemoSeedData(): {
  borrowers: Borrower[];
  transactions: Transaction[];
} {
  const today = getTodayISO();
  const nowISO = new Date().toISOString();

  const b1Id = "11111111-1111-4111-8111-111111111101";
  const b2Id = "11111111-1111-4111-8111-111111111102";

  const borrowers: Borrower[] = [
    {
      id: b1Id,
      name: "Mahendra Kumar",
      phone: "9876543210",
      principal_amount: 5000,
      remaining_principal: 5000,
      interest_type: "fixed",
      interest_rate: 10,
      fixed_interest_amount: 500,
      daily_penalty_amount: 50,
      frequency: "weekly",
      start_date: addDaysToISO(today, -9),
      next_due_date: addDaysToISO(today, -2), // 2 days late -> ₹100 penalty
      last_payment_date: null,
      total_interest_collected: 0,
      total_principal_collected: 0,
      total_penalty_collected: 0,
      notes: "1 week extra ₹500 + ₹50/day late fee",
      created_at: nowISO,
      updated_at: nowISO,
    },
    {
      id: b2Id,
      name: "Rajesh Sharma",
      phone: "9811223344",
      principal_amount: 20000,
      remaining_principal: 20000,
      interest_type: "rate",
      interest_rate: 3,
      fixed_interest_amount: 600,
      daily_penalty_amount: 100,
      frequency: "monthly",
      start_date: addDaysToISO(today, -30),
      next_due_date: today,
      last_payment_date: null,
      total_interest_collected: 0,
      total_principal_collected: 0,
      total_penalty_collected: 0,
      notes: "Monthly 3% + ₹100/day late fee",
      created_at: nowISO,
      updated_at: nowISO,
    },
  ];

  const transactions: Transaction[] = [
    {
      id: "22222222-2222-4222-8222-222222222201",
      borrower_id: b1Id,
      type: "disbursement",
      amount: 5000,
      interest_amount: 0,
      principal_amount: 0,
      penalty_amount: 0,
      payment_date: addDaysToISO(today, -9),
      advance_due_date: false,
      previous_due_date: null,
      notes: "Initial loan disbursed",
      created_at: nowISO,
    },
    {
      id: "22222222-2222-4222-8222-222222222202",
      borrower_id: b2Id,
      type: "disbursement",
      amount: 20000,
      interest_amount: 0,
      principal_amount: 0,
      penalty_amount: 0,
      payment_date: addDaysToISO(today, -30),
      advance_due_date: false,
      previous_due_date: null,
      notes: "Initial loan disbursed",
      created_at: nowISO,
    },
  ];

  return { borrowers, transactions };
}
