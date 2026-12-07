'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Home, Wallet, Award, Target, ChartColumn, TrendingUp, Clock, CircleHelp, CalendarDays, Bell, Flag } from 'lucide-react';
import DashboardView from './dashboard-view';
import Incentives from './incentives';
import AppShell from './app-shell';
import { usePathname, useRouter } from 'next/navigation';
import { api, ApiError } from '@/lib/client';
import type { Badge, DashboardData } from '@/lib/types';
import { Achievement, ActivityList, Leaderboard, Modal, Progress, TrendChart, metricLabels, metricIcons, number, money } from './dashboard-parts';
const nav = [{ name: 'Dashboard', icon: Home }, { name: 'Incentives', icon: Wallet }, { name: 'Rewards & Badges', icon: Award }, { name: 'Challenges', icon: Target }, { name: 'Leaderboard', icon: ChartColumn }, { name: 'Analytics', icon: TrendingUp }, { name: 'History', icon: Clock }];
type Session = { name?: string; role?: string; csrf: string };
type Range = { start: string; end: string };
export default function Dashboard() {
  const router=useRouter(), pathname=usePathname();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<DashboardData | null>(null);
  const [range, setRange] = useState<Range>({ start: '2026-12-01', end: '2026-12-31' });
  const [metric, setMetric] = useState<'call' | 'lead' | 'admission'>('call');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [modal, setModal] = useState<string | null>(null);
  const [badge, setBadge] = useState<Badge | null>(null);
  const [refresh, setRefresh] = useState(0);
  const chart = useRef<HTMLElement>(null);
  useEffect(() => { let active = true; api<Session>('/api/session').then(s => { if (active) setSession(s); }).catch(e => { if (active && !(e instanceof ApiError && e.status === 401)) setError(e.message); }).finally(() => { if (active) setReady(true); }); return () => { active = false; }; }, []);
  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    setBusy(true); setError('');
    api<DashboardData>(`/api/dashboard/overview?start=${range.start}&end=${range.end}`, { signal: controller.signal }).then(setData).catch(e => { if (e.name === 'AbortError') return; if (e instanceof ApiError && e.status === 401) { setSession(null); setData(null); } setError(e.message); }).finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [session, range, refresh]);
  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    const form = new FormData(event.currentTarget);
    try { setSession(await api<Session>('/api/login', { method: 'POST', body: JSON.stringify(Object.fromEntries(form)) })); } catch (e) { setError(e instanceof Error ? e.message : 'Sign-in failed'); } finally { setBusy(false); }
  }
  async function logout() {
    try { await api('/api/logout', { method: 'POST', body: '{}' }, session?.csrf); setSession(null); setData(null); setModal(null); } catch (e) { setError(e instanceof Error ? e.message : 'Sign-out failed'); }
  }
  function navigate(name: string) { if (name === 'Incentives') { router.push('/incentives'); return; } if (name === 'Dashboard') { router.push('/'); return; } if (name === 'Analytics') { chart.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; } setModal(name); }
  function openBadge(value: Badge) { setBadge(value); setModal('Badge'); }
  const brand = <div className="brand"><span className="brand-mark" />Learningshala</div>;
  if (!ready) return <p className="loading" role="status">Loading Learningshala…</p>;
  if (!session) return <main className="login-shell"><form className="card login" onSubmit={login}>{brand}<h1>Your growth, rewarded.</h1><p className="muted">Sign in to see your performance, achievements and incentives.</p><label className="field">Email<input name="email" type="email" autoComplete="username" defaultValue="rahul@learningshala.test" required /></label><label className="field">Password<input name="password" type="password" autoComplete="current-password" required /></label>{error && <div className="error" role="alert">{error}</div>}<button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button><p className="muted">Use the account provided by your team administrator.</p></form></main>;
  if (!data) return <main className="loading">{error ? <><p role="alert">{error}</p><button className="primary" onClick={() => setRefresh(x => x + 1)}>Try again</button><button onClick={logout}>Sign out</button></> : <p role="status">Loading your dashboard…</p>}</main>;
  const p = data.profile, m = data.milestone, admissions = data.metrics.find(k => k.kind === 'admission')?.actual || 0;
  const remaining = m ? m.admissions - admissions : 0, initials = p.name.split(' ').map(n => n[0]).join('');
  const dateLabel = (date: string) => new Date(date + 'T00:00:00').toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' });
  return <>{pathname === '/incentives' ? <AppShell data={data} activePage="Incentives" navigate={navigate} open={setModal}><Incentives range={range} openDate={() => setModal('Reporting period')} onUnauthorized={() => {setSession(null);setData(null);}} /></AppShell> : <DashboardView data={data} range={range} metric={metric} setMetric={setMetric} navigate={navigate} open={setModal} openBadge={openBadge} chart={chart} busy={busy} error={error} retry={() => setRefresh(x => x + 1)} />}
    {modal && <Modal title={modal === 'Badge' ? badge?.name || 'Achievement' : modal} onClose={() => setModal(null)}>
      {modal === 'Reporting period' && <DateForm range={range} onApply={r => { setRange(r); setModal(null); }} />}
      {modal === 'Leaderboard' && <><p>{p.team} · Verified admissions in the selected period.</p><Leaderboard data={data} all /></>}
      {(modal === 'History' || modal === 'Notifications') && <ActivityList data={data} all />}
      {modal === 'Rewards & Badges' && <><p>Recognising the work behind every milestone.</p><div className="badges">{data.badges.map(b => <Achievement key={b.id} badge={b} onClick={() => openBadge(b)} />)}</div></>}
      {modal === 'Badge' && badge && <><div className="badges"><Achievement badge={badge} onClick={() => {}} /></div><p>{badge.description}.</p><p>{badge.unlocked_at ? 'Unlocked from verified activities.' : 'Keep going — this achievement is waiting for you.'}</p></>}
      {modal === 'Incentives' && <><p>Earned: <strong>{money(data.incentives.earned)}</strong><br />Pending verification: {money(data.incentives.pending)}<br />Potential: {money(data.incentives.potential)}</p><div className="notice">Payout approval is not configured. Potential amounts are projections, not earned or approved payouts.</div></>}
      {modal === 'Next milestone' && <p>{m ? `${remaining} more verified admissions to reach ${m.name}. The ${money(m.bonus_paise)} bonus is potential, not earned money. Payout eligibility needs to be configured.` : 'All configured milestones have been reached.'}</p>}
      {modal === 'Challenges' && <p>This module is planned for a future release. Your dashboard milestones are available now.</p>}
      {modal === 'Need a hand?' && <p>Contact your team lead for activity corrections and incentive verification. A support contact has not been configured yet.</p>}
      {modal === 'Your account' && <><p>{p.name}<br />{p.team} · {p.role}</p><button className="primary" onClick={logout}>Sign out</button></>}
    </Modal>}
  </>;
}
function DateForm({ range, onApply }: { range: Range; onApply: (range: Range) => void }) {
  const [error, setError] = useState('');
  function submit(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const f = new FormData(e.currentTarget); const start = String(f.get('start')), end = String(f.get('end')); if (start > end || Date.parse(end) - Date.parse(start) > 366 * 86400000) { setError('Choose a valid range of up to one year.'); return; } onApply({ start, end }); }
  return <form onSubmit={submit}><label className="field">From<input type="date" name="start" defaultValue={range.start} required /></label><label className="field">To<input type="date" name="end" defaultValue={range.end} required /></label><p>Targets cover the calendar months touched by this range.</p>{error && <div className="error" role="alert">{error}</div>}<button className="primary">Apply range</button></form>;
}
