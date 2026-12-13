export type FinanceEnrollment = {
  id: string;
  enrollment_number: string;
  academic_year_id?: string | null;
  school_class_id?: string | null;
  student?: { first_name?: string; last_name?: string } | null;
  academic_year?: string | null;
  school_class?: string | null;
};

export type FinanceFee = {
  id: string;
  name: string;
  type: string;
  amount: number;
  currency: string;
  due_at?: string | null;
  category?: { name?: string } | null;
  is_active: boolean;
};

export type FinanceAllocation = {
  enrollment_id: string;
  fee_id: string;
  amount: number;
};

export type FinancePaymentInput = {
  method: "cash" | "bank_transfer" | "cheque" | "mobile_money" | "other";
  paid_at?: string;
  allocations: FinanceAllocation[];
};

export type FinancePayment = {
  id: string;
  reference: string;
  receipt_number: string;
  amount: number;
  currency: string;
  method: string;
  status: string;
  provider_status?: string | null;
  paid_at: string;
  allocations?: Array<{
    amount: number;
    fee?: FinanceFee | null;
    enrollment_id?: string;
    enrollment?: {
      enrollment_number?: string;
      academic_year?: string | null;
      academic_year_id?: string | null;
      school_class?: string | null;
      school_class_id?: string | null;
      student?: { first_name?: string; last_name?: string } | null;
    } | null;
  }>;
};

export type FinanceReport = {
  from?: string | null;
  to?: string | null;
  currency: string;
  received_amount: number;
  validated_payment_count: number;
  cancelled_amount: number;
  cancelled_payment_count: number;
  by_method: Array<{ method: string; payment_count: number; amount: number }>;
};

export type FinanceBalance = {
  total_due: number;
  total_paid: number;
  balance: number;
  currency: string;
  fees: Array<{ fee_id: string; name: string; type: string; amount: number; paid: number; balance: number; currency: string; due_at?: string | null }>;
};

export type FinancialOverview = {
  academic_year_id?: string | null;
  currency: string;
  expected_total: number;
  received_total: number;
  unpaid_total: number;
  by_class: Array<{ class_name: string; expected: number; received: number; unpaid: number }>;
  payments_by_month: Array<{ month: string; amount: number }>;
};

export type Paginated<T> = { data: T[] };

export type AccountingPeriod = { id: string; year: number; starts_on: string; ends_on: string; status: "open" | "closed" };
export type AccountingAccount = { id: string; code: string; name: string; class: number; parent_id?: string | null; is_postable: boolean; is_active: boolean };
export type AccountingJournal = { id: string; code: string; name: string; type: string; is_active: boolean };
export type AccountingEntryLineInput = { accounting_account_id: string; description?: string; debit: number; credit: number };
export type AccountingEntryInput = {
  accounting_period_id: string; accounting_journal_id: string; reference: string; entry_date: string;
  description: string; source_reference: string; lines: AccountingEntryLineInput[];
};
export type AccountingEntry = {
  id: string; reference: string; entry_date: string; description: string; source_reference: string;
  status: "draft" | "posted" | "reversed"; reversal_of_id?: string | null; period: AccountingPeriod; journal: AccountingJournal;
  lines: Array<AccountingEntryLineInput & { id: string; account: AccountingAccount }>;
};
export type AccountingTrialBalance = {
  period_id: string;
  accounts: Array<{ account_id: string; code: string; name: string; debit: string; credit: string }>;
  total_debit: string; total_credit: string;
};
