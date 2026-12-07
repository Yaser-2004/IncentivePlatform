export type Kind = 'call' | 'connected' | 'lead' | 'followup' | 'application' | 'admission';
export type Badge = { id: string; name: string; description: string; unlocked_at: string | null };
export type DashboardData = {
  demo: boolean;
  insights: { pendingAdmissions: number; bestStreak: number; verificationRate: number | null; earnedTrend: number[] };
  profile: { id: number; name: string; team: string; role: string; xp: number; level: string; nextLevel: string | null; nextXP: number; progress: number };
  incentives: { earned: number; pending: number; potential: number; approvedPayout: number | null };
  metrics: { kind: Kind; actual: number; target: number | null; percent: number | null }[];
  milestone: { admissions: number; name: string; bonus_paise: number } | null;
  leaderboard: { id: number; name: string; admissions: number }[];
  activities: { id: number; kind: Kind; description: string; status: string; occurred_at: string; xp: number }[];
  badges: Badge[];
  trends: Record<'call' | 'lead' | 'admission', number[]>;
};
