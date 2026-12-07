import type { DashboardData } from './types';
export type IncentiveStatus = 'pending' | 'earned' | 'approved' | 'paid' | 'rejected' | 'adjusted';
export type IncentiveTransaction = { id: number; transaction_id: string; source_id: string; kind: string; type: string; description: string; occurred_at: string; student_name: string | null; student_ref: string | null; university: string | null; status: IncentiveStatus; verification_status: string; amount: number; current_rate: number; earned_paise: number | null; credited_at: string | null; payout_reference: string | null; approved_at: string | null; paid_at: string | null };
export type TransactionPage = { rows: IncentiveTransaction[]; total: number; page: number; pages: number; pageSize: number };
export type IncentiveAudit = { transaction: IncentiveTransaction; events: { action: string; created_at: string; actor: string | null; note?: string }[] };
export type IncentiveOverview = {
 period: { start: string; end: string };
 summary: { earned: number; pending: number; approved: number; paid: number; potential: number; pendingCount: number };
 profile: DashboardData['profile'];
 breakdown: { kind: string; name: string; rate: number; count: number; earned: number; pending: number; approved: number; paid: number; rates: number[]; criteria: string }[];
 universities: { id: number; name: string; programs: string; bonus_paise: number; audit_criteria: string; verified: number; pending: number }[];
 slabs: { id: number; admissions: number; name: string; bonus_paise: number }[];
 admissions: number;
 nextMilestone: DashboardData['milestone'];
 transactionCount: number;
};
