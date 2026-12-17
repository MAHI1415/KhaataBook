import { addFrequencyToDate } from "@/lib/calculations";
import { getSupabaseClient } from "@/lib/supabase";
import {
  Borrower,
  BorrowerFormValues,
  RecordPaymentInput,
  Transaction,
} from "@/types/khaata";

// Clean zero-data local storage keys for real user records
const LS_BORROWERS_KEY = "khaata_book_borrowers_v2";
const LS_TRANSACTIONS_KEY = "khaata_book_transactions_v2";

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function normalizeBorrowerRow(row: Record<string, unknown>): Borrower {
  return {
    id: String(row.id),
    name: String(row.name || ""),
    phone: String(row.phone || ""),
    principal_amount: Number(row.principal_amount || 0),
    remaining_principal: Number(row.remaining_principal || 0),
    interest_type: row.interest_type === "fixed" ? "fixed" : "rate",
    interest_rate: Number(row.interest_rate || 0),
    fixed_interest_amount: Number(row.fixed_interest_amount || 0),
    daily_penalty_amount: Number(row.daily_penalty_amount || 0),
    frequency: row.frequency === "weekly" ? "weekly" : "monthly",
    start_date: String(row.start_date || ""),
    next_due_date: String(row.next_due_date || ""),
    last_payment_date: row.last_payment_date ? String(row.last_payment_date) : null,
    total_interest_collected: Number(row.total_interest_collected || 0),
    total_principal_collected: Number(row.total_principal_collected || 0),
    total_penalty_collected: Number(row.total_penalty_collected || 0),
    notes: String(row.notes || ""),
    created_at: String(row.created_at || new Date().toISOString()),
    updated_at: String(row.updated_at || new Date().toISOString()),
  };
}

function normalizeTransactionRow(row: Record<string, unknown>): Transaction {
  const rawType = String(row.type || "interest");
  const type =
    rawType === "principal" ||
    rawType === "both" ||
    rawType === "disbursement" ||
    rawType === "penalty"
      ? rawType
      : "interest";
  return {
    id: String(row.id),
    borrower_id: String(row.borrower_id),
    type,
    amount: Number(row.amount || 0),
    interest_amount: Number(row.interest_amount || 0),
    principal_amount: Number(row.principal_amount || 0),
    penalty_amount: Number(row.penalty_amount || 0),
    payment_date: String(row.payment_date || ""),
    advance_due_date: Boolean(row.advance_due_date),
    previous_due_date: row.previous_due_date ? String(row.previous_due_date) : null,
    notes: String(row.notes || ""),
    created_at: String(row.created_at || new Date().toISOString()),
  };
}

function readLocalStore(): { borrowers: Borrower[]; transactions: Transaction[] } {
  if (typeof window === "undefined") {
    return { borrowers: [], transactions: [] };
  }
  const rawBorrowers = window.localStorage.getItem(LS_BORROWERS_KEY);
  const rawTx = window.localStorage.getItem(LS_TRANSACTIONS_KEY);

  // Start clean with 0 records so real user data can be added right away
  if (!rawBorrowers) {
    window.localStorage.setItem(LS_BORROWERS_KEY, JSON.stringify([]));
    window.localStorage.setItem(LS_TRANSACTIONS_KEY, JSON.stringify([]));
    return { borrowers: [], transactions: [] };
  }

  try {
    const borrowers = (JSON.parse(rawBorrowers) as Record<string, unknown>[]).map(
      normalizeBorrowerRow
    );
    const transactions = rawTx
      ? (JSON.parse(rawTx) as Record<string, unknown>[]).map(
          normalizeTransactionRow
        )
      : [];
    return { borrowers, transactions };
  } catch {
    return { borrowers: [], transactions: [] };
  }
}

function writeLocalStore(
  borrowers: Borrower[],
  transactions: Transaction[]
): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(LS_BORROWERS_KEY, JSON.stringify(borrowers));
  window.localStorage.setItem(LS_TRANSACTIONS_KEY, JSON.stringify(transactions));
}

export async function fetchBorrowers(): Promise<Borrower[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("borrowers")
      .select("*")
      .order("next_due_date", { ascending: true });

    if (error) {
      throw new Error(`Supabase error loading borrowers: ${error.message}`);
    }
    return (data || []).map((row) =>
      normalizeBorrowerRow(row as Record<string, unknown>)
    );
  }
  return readLocalStore().borrowers;
}

export async function fetchBorrowerById(id: string): Promise<Borrower | null> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("borrowers")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      throw new Error(`Supabase error loading borrower: ${error.message}`);
    }
    return data ? normalizeBorrowerRow(data as Record<string, unknown>) : null;
  }
  const { borrowers } = readLocalStore();
  return borrowers.find((b) => b.id === id) || null;
}

export async function fetchAllTransactions(): Promise<Transaction[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("transactions")
      .select("*")
      .order("payment_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(`Supabase error loading transactions: ${error.message}`);
    }
    return (data || []).map((row) =>
      normalizeTransactionRow(row as Record<string, unknown>)
    );
  }
  return readLocalStore().transactions;
}

export async function fetchTransactionsForBorrower(
  borrowerId: string
): Promise<Transaction[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from("transactions")
      .select("*")
      .eq("borrower_id", borrowerId)
      .order("payment_date", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) {
      throw new Error(`Supabase error loading history: ${error.message}`);
    }
    return (data || []).map((row) =>
      normalizeTransactionRow(row as Record<string, unknown>)
    );
  }
  const { transactions } = readLocalStore();
  return transactions
    .filter((tx) => tx.borrower_id === borrowerId)
    .sort((a, b) => b.payment_date.localeCompare(a.payment_date));
}

export async function createBorrower(
  values: BorrowerFormValues
): Promise<Borrower> {
  const supabase = getSupabaseClient();
  const payload = {
    name: values.name.trim(),
    phone: values.phone.trim(),
    principal_amount: values.principal_amount,
    remaining_principal: values.principal_amount,
    interest_type: values.interest_type,
    interest_rate: values.interest_rate,
    fixed_interest_amount: values.fixed_interest_amount,
    daily_penalty_amount: Math.max(0, values.daily_penalty_amount || 0),
    frequency: values.frequency,
    start_date: values.start_date,
    next_due_date: values.next_due_date,
    last_payment_date: null,
    total_interest_collected: 0,
    total_principal_collected: 0,
    total_penalty_collected: 0,
    notes: values.notes.trim(),
  };

  if (supabase) {
    const { data, error } = await supabase
      .from("borrowers")
      .insert(payload)
      .select()
      .single();

    if (error) {
      throw new Error(`Could not save borrower: ${error.message}`);
    }
    const created = normalizeBorrowerRow(data as Record<string, unknown>);

    await supabase.from("transactions").insert({
      borrower_id: created.id,
      type: "disbursement",
      amount: created.principal_amount,
      interest_amount: 0,
      principal_amount: 0,
      penalty_amount: 0,
      payment_date: created.start_date,
      advance_due_date: false,
      previous_due_date: null,
      notes: created.notes
        ? `Loan disbursed — ${created.notes}`
        : "Initial loan disbursed",
    });

    return created;
  }

  const store = readLocalStore();
  const nowISO = new Date().toISOString();
  const created: Borrower = {
    ...payload,
    id: generateId(),
    created_at: nowISO,
    updated_at: nowISO,
  };
  const disbursementTx: Transaction = {
    id: generateId(),
    borrower_id: created.id,
    type: "disbursement",
    amount: created.principal_amount,
    interest_amount: 0,
    principal_amount: 0,
    penalty_amount: 0,
    payment_date: created.start_date,
    advance_due_date: false,
    previous_due_date: null,
    notes: created.notes
      ? `Loan disbursed — ${created.notes}`
      : "Initial loan disbursed",
    created_at: nowISO,
  };
  writeLocalStore(
    [created, ...store.borrowers],
    [disbursementTx, ...store.transactions]
  );
  return created;
}

export async function updateBorrower(
  id: string,
  values: BorrowerFormValues
): Promise<Borrower> {
  const supabase = getSupabaseClient();

  if (supabase) {
    const existing = await fetchBorrowerById(id);
    if (!existing) throw new Error("Borrower not found.");

    const nextRemaining = Math.max(
      0,
      values.principal_amount - existing.total_principal_collected
    );

    const { data, error } = await supabase
      .from("borrowers")
      .update({
        name: values.name.trim(),
        phone: values.phone.trim(),
        principal_amount: values.principal_amount,
        remaining_principal: nextRemaining,
        interest_type: values.interest_type,
        interest_rate: values.interest_rate,
        fixed_interest_amount: values.fixed_interest_amount,
        daily_penalty_amount: Math.max(0, values.daily_penalty_amount || 0),
        frequency: values.frequency,
        start_date: values.start_date,
        next_due_date: values.next_due_date,
        notes: values.notes.trim(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      throw new Error(`Could not update borrower: ${error.message}`);
    }
    return normalizeBorrowerRow(data as Record<string, unknown>);
  }

  const store = readLocalStore();
  const idx = store.borrowers.findIndex((b) => b.id === id);
  if (idx === -1) throw new Error("Borrower not found.");

  const existing = store.borrowers[idx];
  const nextRemaining = Math.max(
    0,
    values.principal_amount - existing.total_principal_collected
  );
  const updated: Borrower = {
    ...existing,
    name: values.name.trim(),
    phone: values.phone.trim(),
    principal_amount: values.principal_amount,
    remaining_principal: nextRemaining,
    interest_type: values.interest_type,
    interest_rate: values.interest_rate,
    fixed_interest_amount: values.fixed_interest_amount,
    daily_penalty_amount: Math.max(0, values.daily_penalty_amount || 0),
    frequency: values.frequency,
    start_date: values.start_date,
    next_due_date: values.next_due_date,
    notes: values.notes.trim(),
    updated_at: new Date().toISOString(),
  };
  const nextBorrowers = [...store.borrowers];
  nextBorrowers[idx] = updated;
  writeLocalStore(nextBorrowers, store.transactions);
  return updated;
}

export async function deleteBorrower(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { error } = await supabase.from("borrowers").delete().eq("id", id);
    if (error) {
      throw new Error(`Could not delete borrower: ${error.message}`);
    }
    return;
  }

  const store = readLocalStore();
  writeLocalStore(
    store.borrowers.filter((b) => b.id !== id),
    store.transactions.filter((tx) => tx.borrower_id !== id)
  );
}

export async function recordPayment(
  input: RecordPaymentInput
): Promise<{ borrower: Borrower; transaction: Transaction }> {
  const interestPart = Math.max(0, Number(input.interest_amount) || 0);
  const principalPart = Math.max(0, Number(input.principal_amount) || 0);
  const penaltyPart = Math.max(0, Number(input.penalty_amount) || 0);
  const totalInput =
    Math.round((interestPart + principalPart + penaltyPart) * 100) / 100;

  if (totalInput <= 0) {
    throw new Error("Payment amount must be greater than ₹0.");
  }

  const supabase = getSupabaseClient();
  if (supabase) {
    const existing = await fetchBorrowerById(input.borrower_id);
    if (!existing) throw new Error("Borrower not found.");

    const appliedPrincipal = Math.min(
      existing.remaining_principal,
      principalPart
    );
    const nextRemainingPrincipal = Math.max(
      0,
      Math.round((existing.remaining_principal - appliedPrincipal) * 100) / 100
    );
    const nextInterestCollected =
      Math.round((existing.total_interest_collected + interestPart) * 100) / 100;
    const nextPrincipalCollected =
      Math.round((existing.total_principal_collected + appliedPrincipal) * 100) /
      100;
    const nextPenaltyCollected =
      Math.round(
        ((existing.total_penalty_collected || 0) + penaltyPart) * 100
      ) / 100;

    const shouldAdvanceDue =
      input.advance_due_date && nextRemainingPrincipal > 0;
    const nextDueDate = shouldAdvanceDue
      ? addFrequencyToDate(existing.next_due_date, existing.frequency)
      : existing.next_due_date;

    const txPayload = {
      borrower_id: existing.id,
      type: input.type,
      amount:
        Math.round((interestPart + appliedPrincipal + penaltyPart) * 100) / 100,
      interest_amount: interestPart,
      principal_amount: appliedPrincipal,
      penalty_amount: penaltyPart,
      payment_date: input.payment_date,
      advance_due_date: shouldAdvanceDue,
      previous_due_date: existing.next_due_date,
      notes: input.notes.trim(),
    };

    const { data: txData, error: txError } = await supabase
      .from("transactions")
      .insert(txPayload)
      .select()
      .single();

    if (txError) {
      throw new Error(`Could not record transaction: ${txError.message}`);
    }

    const { data: bData, error: bError } = await supabase
      .from("borrowers")
      .update({
        remaining_principal: nextRemainingPrincipal,
        total_interest_collected: nextInterestCollected,
        total_principal_collected: nextPrincipalCollected,
        total_penalty_collected: nextPenaltyCollected,
        next_due_date: nextDueDate,
        last_payment_date: input.payment_date,
      })
      .eq("id", existing.id)
      .select()
      .single();

    if (bError) {
      throw new Error(`Could not update borrower balance: ${bError.message}`);
    }

    return {
      borrower: normalizeBorrowerRow(bData as Record<string, unknown>),
      transaction: normalizeTransactionRow(txData as Record<string, unknown>),
    };
  }

  const store = readLocalStore();
  const idx = store.borrowers.findIndex((b) => b.id === input.borrower_id);
  if (idx === -1) throw new Error("Borrower not found.");

  const existing = store.borrowers[idx];
  const appliedPrincipal = Math.min(existing.remaining_principal, principalPart);
  const nextRemainingPrincipal = Math.max(
    0,
    Math.round((existing.remaining_principal - appliedPrincipal) * 100) / 100
  );
  const nextInterestCollected =
    Math.round((existing.total_interest_collected + interestPart) * 100) / 100;
  const nextPrincipalCollected =
    Math.round((existing.total_principal_collected + appliedPrincipal) * 100) /
    100;
  const nextPenaltyCollected =
    Math.round(((existing.total_penalty_collected || 0) + penaltyPart) * 100) /
    100;

  const shouldAdvanceDue = input.advance_due_date && nextRemainingPrincipal > 0;
  const nextDueDate = shouldAdvanceDue
    ? addFrequencyToDate(existing.next_due_date, existing.frequency)
    : existing.next_due_date;

  const nowISO = new Date().toISOString();
  const transaction: Transaction = {
    id: generateId(),
    borrower_id: existing.id,
    type: input.type,
    amount:
      Math.round((interestPart + appliedPrincipal + penaltyPart) * 100) / 100,
    interest_amount: interestPart,
    principal_amount: appliedPrincipal,
    penalty_amount: penaltyPart,
    payment_date: input.payment_date,
    advance_due_date: shouldAdvanceDue,
    previous_due_date: existing.next_due_date,
    notes: input.notes.trim(),
    created_at: nowISO,
  };

  const updatedBorrower: Borrower = {
    ...existing,
    remaining_principal: nextRemainingPrincipal,
    total_interest_collected: nextInterestCollected,
    total_principal_collected: nextPrincipalCollected,
    total_penalty_collected: nextPenaltyCollected,
    next_due_date: nextDueDate,
    last_payment_date: input.payment_date,
    updated_at: nowISO,
  };

  const nextBorrowers = [...store.borrowers];
  nextBorrowers[idx] = updatedBorrower;
  writeLocalStore(nextBorrowers, [transaction, ...store.transactions]);

  return { borrower: updatedBorrower, transaction };
}

export async function deleteTransaction(
  transaction: Transaction
): Promise<Borrower> {
  const supabase = getSupabaseClient();

  if (supabase) {
    const existing = await fetchBorrowerById(transaction.borrower_id);
    if (!existing) throw new Error("Borrower not found.");

    const { error: delError } = await supabase
      .from("transactions")
      .delete()
      .eq("id", transaction.id);

    if (delError) {
      throw new Error(`Could not delete transaction: ${delError.message}`);
    }

    const remainingAfter = Math.min(
      existing.principal_amount,
      Math.round(
        (existing.remaining_principal + transaction.principal_amount) * 100
      ) / 100
    );
    const interestAfter = Math.max(
      0,
      Math.round(
        (existing.total_interest_collected - transaction.interest_amount) * 100
      ) / 100
    );
    const principalCollectedAfter = Math.max(
      0,
      Math.round(
        (existing.total_principal_collected - transaction.principal_amount) *
          100
      ) / 100
    );
    const penaltyAfter = Math.max(
      0,
      Math.round(
        ((existing.total_penalty_collected || 0) -
          (transaction.penalty_amount || 0)) *
          100
      ) / 100
    );

    const remainingTxs = await fetchTransactionsForBorrower(existing.id);
    const paymentTxs = remainingTxs.filter((t) => t.type !== "disbursement");
    const lastPaymentDate =
      paymentTxs.length > 0 ? paymentTxs[0].payment_date : null;

    const restoredDueDate =
      transaction.advance_due_date && transaction.previous_due_date
        ? transaction.previous_due_date
        : existing.next_due_date;

    const { data: bData, error: bError } = await supabase
      .from("borrowers")
      .update({
        remaining_principal: remainingAfter,
        total_interest_collected: interestAfter,
        total_principal_collected: principalCollectedAfter,
        total_penalty_collected: penaltyAfter,
        next_due_date: restoredDueDate,
        last_payment_date: lastPaymentDate,
      })
      .eq("id", existing.id)
      .select()
      .single();

    if (bError) {
      throw new Error(`Could not restore borrower balance: ${bError.message}`);
    }
    return normalizeBorrowerRow(bData as Record<string, unknown>);
  }

  const store = readLocalStore();
  const idx = store.borrowers.findIndex((b) => b.id === transaction.borrower_id);
  if (idx === -1) throw new Error("Borrower not found.");

  const existing = store.borrowers[idx];
  const nextTransactions = store.transactions.filter(
    (t) => t.id !== transaction.id
  );
  const borrowerPaymentTxs = nextTransactions
    .filter((t) => t.borrower_id === existing.id && t.type !== "disbursement")
    .sort((a, b) => b.payment_date.localeCompare(a.payment_date));

  const updatedBorrower: Borrower = {
    ...existing,
    remaining_principal: Math.min(
      existing.principal_amount,
      Math.round(
        (existing.remaining_principal + transaction.principal_amount) * 100
      ) / 100
    ),
    total_interest_collected: Math.max(
      0,
      Math.round(
        (existing.total_interest_collected - transaction.interest_amount) * 100
      ) / 100
    ),
    total_principal_collected: Math.max(
      0,
      Math.round(
        (existing.total_principal_collected - transaction.principal_amount) *
          100
      ) / 100
    ),
    total_penalty_collected: Math.max(
      0,
      Math.round(
        ((existing.total_penalty_collected || 0) -
          (transaction.penalty_amount || 0)) *
          100
      ) / 100
    ),
    next_due_date:
      transaction.advance_due_date && transaction.previous_due_date
        ? transaction.previous_due_date
        : existing.next_due_date,
    last_payment_date:
      borrowerPaymentTxs.length > 0 ? borrowerPaymentTxs[0].payment_date : null,
    updated_at: new Date().toISOString(),
  };

  const nextBorrowers = [...store.borrowers];
  nextBorrowers[idx] = updatedBorrower;
  writeLocalStore(nextBorrowers, nextTransactions);
  return updatedBorrower;
}

export interface UpdateTransactionInput {
  principal_amount: number;
  interest_amount: number;
  penalty_amount: number;
  payment_date: string;
  notes: string;
}

export async function updateTransaction(
  existingTx: Transaction,
  input: UpdateTransactionInput
): Promise<{ borrower: Borrower; transaction: Transaction }> {
  const pAmt = Math.max(0, Number(input.principal_amount) || 0);
  const iAmt = Math.max(0, Number(input.interest_amount) || 0);
  const penAmt = Math.max(0, Number(input.penalty_amount) || 0);
  const totalAmt = Math.round((pAmt + iAmt + penAmt) * 100) / 100;

  if (totalAmt <= 0) {
    throw new Error("Total amount must be greater than ₹0.");
  }

  const nextType: Transaction["type"] =
    pAmt > 0 && iAmt > 0 ? "both" : pAmt > 0 ? "principal" : "interest";

  const supabase = getSupabaseClient();
  if (supabase) {
    const existing = await fetchBorrowerById(existingTx.borrower_id);
    if (!existing) throw new Error("Borrower not found.");

    const { data: txData, error: txError } = await supabase
      .from("transactions")
      .update({
        type: nextType,
        amount: totalAmt,
        principal_amount: pAmt,
        interest_amount: iAmt,
        penalty_amount: penAmt,
        payment_date: input.payment_date,
        notes: input.notes.trim(),
      })
      .eq("id", existingTx.id)
      .select()
      .single();

    if (txError) {
      throw new Error(`Could not update payment: ${txError.message}`);
    }

    const allTxs = await fetchTransactionsForBorrower(existing.id);
    const paymentTxs = allTxs.filter((t) => t.type !== "disbursement");

    let sumPrin = 0;
    let sumInt = 0;
    let sumPen = 0;
    for (const t of paymentTxs) {
      sumPrin += t.principal_amount;
      sumInt += t.interest_amount;
      sumPen += t.penalty_amount || 0;
    }

    const totalPrinCollected = Math.min(
      existing.principal_amount,
      Math.round(sumPrin * 100) / 100
    );
    const remainingAfter = Math.max(
      0,
      Math.round((existing.principal_amount - totalPrinCollected) * 100) / 100
    );
    const totalIntCollected = Math.round(sumInt * 100) / 100;
    const totalPenCollected = Math.round(sumPen * 100) / 100;
    const lastPaymentDate =
      paymentTxs.length > 0 ? paymentTxs[0].payment_date : null;

    const { data: bData, error: bError } = await supabase
      .from("borrowers")
      .update({
        remaining_principal: remainingAfter,
        total_principal_collected: totalPrinCollected,
        total_interest_collected: totalIntCollected,
        total_penalty_collected: totalPenCollected,
        last_payment_date: lastPaymentDate,
      })
      .eq("id", existing.id)
      .select()
      .single();

    if (bError) {
      throw new Error(`Could not recalculate balance: ${bError.message}`);
    }

    return {
      borrower: normalizeBorrowerRow(bData as Record<string, unknown>),
      transaction: normalizeTransactionRow(txData as Record<string, unknown>),
    };
  }

  const store = readLocalStore();
  const bIdx = store.borrowers.findIndex((b) => b.id === existingTx.borrower_id);
  if (bIdx === -1) throw new Error("Borrower not found.");
  const existing = store.borrowers[bIdx];

  const updatedTx: Transaction = {
    ...existingTx,
    type: nextType,
    amount: totalAmt,
    principal_amount: pAmt,
    interest_amount: iAmt,
    penalty_amount: penAmt,
    payment_date: input.payment_date,
    notes: input.notes.trim(),
  };

  const nextTransactions = store.transactions.map((t) =>
    t.id === existingTx.id ? updatedTx : t
  );
  const paymentTxs = nextTransactions
    .filter((t) => t.borrower_id === existing.id && t.type !== "disbursement")
    .sort((a, b) => b.payment_date.localeCompare(a.payment_date));

  let sumPrin = 0;
  let sumInt = 0;
  let sumPen = 0;
  for (const t of paymentTxs) {
    sumPrin += t.principal_amount;
    sumInt += t.interest_amount;
    sumPen += t.penalty_amount || 0;
  }

  const totalPrinCollected = Math.min(
    existing.principal_amount,
    Math.round(sumPrin * 100) / 100
  );
  const updatedBorrower: Borrower = {
    ...existing,
    remaining_principal: Math.max(
      0,
      Math.round((existing.principal_amount - totalPrinCollected) * 100) / 100
    ),
    total_principal_collected: totalPrinCollected,
    total_interest_collected: Math.round(sumInt * 100) / 100,
    total_penalty_collected: Math.round(sumPen * 100) / 100,
    last_payment_date:
      paymentTxs.length > 0 ? paymentTxs[0].payment_date : null,
    updated_at: new Date().toISOString(),
  };

  const nextBorrowers = [...store.borrowers];
  nextBorrowers[bIdx] = updatedBorrower;
  writeLocalStore(nextBorrowers, nextTransactions);

  return { borrower: updatedBorrower, transaction: updatedTx };
}
