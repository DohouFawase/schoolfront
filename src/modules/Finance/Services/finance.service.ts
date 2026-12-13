import { apiDownload } from "@/src/core/API/interceptors";
import { schoolApi, schoolPath } from "@/src/core/API/school-api";
import type { AccountingAccount, AccountingEntry, AccountingEntryInput, AccountingJournal, AccountingPeriod, AccountingTrialBalance, FinanceBalance, FinanceEnrollment, FinanceFee, FinancePayment, FinancePaymentInput, FinanceReport, FinancialOverview, Paginated } from "../Types/finance.types";

export function getAccountingPeriods(schoolId: string | number): Promise<AccountingPeriod[]> {
  return schoolApi.get<AccountingPeriod[]>(schoolId, "accounting/periods");
}

export function createAccountingPeriod(schoolId: string | number, year: number): Promise<AccountingPeriod> {
  return schoolApi.post<AccountingPeriod>(schoolId, "accounting/periods", { year });
}

export function getAccountingAccounts(schoolId: string | number): Promise<AccountingAccount[]> {
  return schoolApi.get<AccountingAccount[]>(schoolId, "accounting/accounts");
}

export function createAccountingAccount(schoolId: string | number, input: Pick<AccountingAccount, "code" | "name" | "class" | "is_postable">): Promise<AccountingAccount> {
  return schoolApi.post<AccountingAccount>(schoolId, "accounting/accounts", input);
}

export function getAccountingJournals(schoolId: string | number): Promise<AccountingJournal[]> {
  return schoolApi.get<AccountingJournal[]>(schoolId, "accounting/journals");
}

export function createAccountingJournal(schoolId: string | number, input: Pick<AccountingJournal, "code" | "name" | "type">): Promise<AccountingJournal> {
  return schoolApi.post<AccountingJournal>(schoolId, "accounting/journals", input);
}

export function getAccountingEntries(schoolId: string | number, periodId: string): Promise<Paginated<AccountingEntry>> {
  return schoolApi.get<Paginated<AccountingEntry>>(schoolId, "accounting/entries", { period_id: periodId, per_page: 100 });
}

export function createAccountingEntry(schoolId: string | number, input: AccountingEntryInput): Promise<AccountingEntry> {
  return schoolApi.post<AccountingEntry>(schoolId, "accounting/entries", input);
}

export function postAccountingEntry(schoolId: string | number, entryId: string): Promise<AccountingEntry> {
  return schoolApi.post<AccountingEntry>(schoolId, `accounting/entries/${encodeURIComponent(entryId)}/post`, {});
}

export function reverseAccountingEntry(schoolId: string | number, entryId: string): Promise<AccountingEntry> {
  return schoolApi.post<AccountingEntry>(schoolId, `accounting/entries/${encodeURIComponent(entryId)}/reverse`, {});
}

export function discardAccountingDraft(schoolId: string | number, entryId: string): Promise<{ message: string }> {
  return schoolApi.delete<{ message: string }>(schoolId, `accounting/entries/${encodeURIComponent(entryId)}`);
}

export function closeAccountingPeriod(schoolId: string | number, periodId: string): Promise<AccountingPeriod> {
  return schoolApi.post<AccountingPeriod>(schoolId, `accounting/periods/${encodeURIComponent(periodId)}/close`, {});
}

export function getAccountingTrialBalance(schoolId: string | number, periodId: string): Promise<AccountingTrialBalance> {
  return schoolApi.get<AccountingTrialBalance>(schoolId, "accounting/trial-balance", { period_id: periodId });
}

export async function getFinancePayments(schoolId: string | number, from?: string, to?: string): Promise<FinancePayment[]> {
  const response = await schoolApi.get<Paginated<FinancePayment> | FinancePayment[]>(schoolId, "payments", { per_page: 100, from, to });
  return Array.isArray(response) ? response : response.data ?? [];
}

export async function getFinanceFees(schoolId: string | number): Promise<FinanceFee[]> {
  const response = await schoolApi.get<Paginated<FinanceFee> | FinanceFee[]>(schoolId, "fees", { per_page: 100 });
  return Array.isArray(response) ? response : response.data ?? [];
}

export async function getFinanceEnrollments(schoolId: string | number): Promise<FinanceEnrollment[]> {
  const response = await schoolApi.get<Paginated<FinanceEnrollment> | FinanceEnrollment[]>(schoolId, "payment-enrollments");
  return Array.isArray(response) ? response : response.data ?? [];
}

export function getFinanceReport(schoolId: string | number, from?: string, to?: string): Promise<FinanceReport> {
  return schoolApi.get<FinanceReport>(schoolId, "finance-report", { from, to });
}

export function getFinancialOverview(schoolId: string | number): Promise<FinancialOverview> {
  return schoolApi.get<FinancialOverview>(schoolId, "reports/financial");
}

export function getEnrollmentFinanceBalance(schoolId: string | number, enrollmentId: string): Promise<FinanceBalance> {
  return schoolApi.get<FinanceBalance>(schoolId, `enrollments/${encodeURIComponent(enrollmentId)}/finance-balance`);
}

export function recordFinancePayment(schoolId: string | number, input: FinancePaymentInput): Promise<FinancePayment> {
  return schoolApi.post<FinancePayment>(schoolId, "payments", input);
}

export function cancelFinancePayment(schoolId: string | number, paymentId: string, reason: string): Promise<FinancePayment> {
  return schoolApi.post<FinancePayment>(schoolId, `payments/${encodeURIComponent(paymentId)}/cancel`, { reason });
}

export function downloadFinanceReceipt(schoolId: string | number, paymentId: string): Promise<Blob> {
  return apiDownload(`${schoolPath(schoolId, `payments/${encodeURIComponent(paymentId)}/receipt`)}`);
}

export function downloadFinancialReport(schoolId: string | number, format: "pdf" | "xlsx"): Promise<Blob> {
  return apiDownload(`${schoolPath(schoolId, `reports/financial/export?format=${format}`)}`);
}

export type CashSession = { id: string; business_date: string; opening_balance: number; expected_amount: number; counted_amount?: number | null; difference?: number | null; status: "open" | "closed"; supported_denominations: number[]; denominations?: Record<string, number> | null };
export function getCashSession(schoolId: string | number): Promise<CashSession> { return schoolApi.get<CashSession>(schoolId, "cash-session"); }
export function closeCashSession(schoolId: string | number, denominations: Record<string, number>, note?: string): Promise<CashSession> { return schoolApi.post<CashSession>(schoolId, "cash-session/close", { denominations, note }); }
