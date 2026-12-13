import { useQuery } from "@tanstack/react-query";
import {
  getEnrollmentFinanceBalance,
  getFinanceEnrollments,
  getFinanceFees,
  getFinancePayments,
  getFinanceReport,
  getFinancialOverview,
} from "../Services/finance.service";

export function useFinanceDashboard(
  schoolId?: string | number,
  from?: string,
  to?: string,
) {
  const enabled = Boolean(schoolId);
  const payments = useQuery({
    queryKey: ["finance", schoolId, "payments", from, to],
    queryFn: () => getFinancePayments(schoolId!, from, to),
    enabled,
  });
  const fees = useQuery({
    queryKey: ["finance", schoolId, "fees"],
    queryFn: () => getFinanceFees(schoolId!),
    enabled,
  });
  const enrollments = useQuery({
    queryKey: ["finance", schoolId, "enrollments"],
    queryFn: () => getFinanceEnrollments(schoolId!),
    enabled,
  });
  const report = useQuery({
    queryKey: ["finance", schoolId, "report", from, to],
    queryFn: () => getFinanceReport(schoolId!, from, to),
    enabled,
  });
  const overview = useQuery({
    queryKey: ["finance", schoolId, "overview"],
    queryFn: () => getFinancialOverview(schoolId!),
    enabled,
  });
  return { payments, fees, enrollments, report, overview };
}

export function useEnrollmentBalance(
  schoolId: string | number | undefined,
  enrollmentId: string,
) {
  return useQuery({
    queryKey: ["finance", schoolId, "balance", enrollmentId],
    queryFn: () => getEnrollmentFinanceBalance(schoolId!, enrollmentId),
    enabled: Boolean(schoolId && enrollmentId),
  });
}
