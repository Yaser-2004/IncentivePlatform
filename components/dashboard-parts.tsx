'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { Award, Headset, GraduationCap, Target, Phone, Users, Filter, CalendarCheck, FileText } from 'lucide-react';
import type { Badge, DashboardData, Kind } from '@/lib/types';
export const number = (n: number) => n.toLocaleString('en-IN');
export const money = (n: number) => '₹' + number(n / 100);
export const metricLabels: Record<Kind, string> = { call: 'Calls', connected: 'Connected', lead: 'Qualified Leads', followup: 'Follow-ups', application: 'Applications', admission: 'Admissions' };
export const metricIcons = { call: Phone, connected: Users, lead: Filter, followup: CalendarCheck, application: FileText, admission: GraduationCap };
const badgeArt: Record<string, { icon: typeof Award; color: string; caption: string }> = {
  'call-master': { icon: Phone, color: '', caption: '1k+ Calls' },
  'first-admission': { icon: GraduationCap, color: 'emerald', caption: 'Milestone' },
  consistency: { icon: Target, color: 'amber', caption: '6 Days' },
};
export function Achievement({ badge, onClick }: { badge: Badge; onClick: () => void }) {
  const { icon: Icon, color, caption } = badgeArt[badge.id] || { icon: Award, color: '', caption: 'Achievement' };
  return <button className={`badge ${badge.unlocked_at ? '' : 'locked'}`} onClick={onClick} aria-label={`${badge.name}: ${badge.unlocked_at ? 'unlocked' : 'locked'}`}><span className={`badge-art ${color}`}><Icon /></span><strong>{badge.name}</strong><small>{badge.unlocked_at ? caption : 'Not unlocked yet'}</small></button>;
}
export function Progress({ value, label }: { value: number; label: string }) {
  const percentage = Math.max(0, Math.min(100, value));
  return <div className="progress" role="progressbar" aria-label={label} aria-valuenow={percentage} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${percentage}%` }} /></div>;
}
export function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => dialog?.close(); }, []);
  return <dialog ref={ref} aria-labelledby="modal-title" onCancel={onClose}><button id="close-dialog" aria-label="Close dialog" onClick={onClose}>×</button><h2 id="modal-title">{title}</h2>{children}</dialog>;
}
export function Leaderboard({ data, all = false }: { data: DashboardData; all?: boolean }) {
  return <div className="leaderboard">{data.leaderboard.slice(0, all ? undefined : 4).map((r, i) => <div key={r.id} className={`rank ${r.id === data.profile.id ? 'you' : ''}`}><b>{i + 1}</b><span className="rank-avatar">{r.name.split(' ').map(n => n[0]).join('')}</span><span>{r.name.split(' ')[0]}{r.id === data.profile.id && ' (You)'}</span><span className="score">{r.admissions} admissions</span></div>)}{!data.leaderboard.length && <p className="muted">No rankings for this period.</p>}</div>;
}
export function ActivityList({ data, all = false }: { data: DashboardData; all?: boolean }) {
  return <div className="activity-list">{data.activities.slice(0, all ? 30 : 4).map(a => { const Icon = metricIcons[a.kind]; return <div className="activity" key={a.id}><span className={`activity-icon ${a.status}`}><Icon /></span><div className="activity-main">{a.description}<div className="activity-time">{new Date(a.occurred_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · {a.status}</div></div>{a.xp > 0 ? <span className="activity-xp">+{a.xp} XP</span> : a.status === 'pending' ? <span className="pill amber">Audit</span> : null}</div>; })}{!data.activities.length && <p className="muted">No activity in this period.</p>}</div>;
}
export function TrendChart({ values, label }: { values: number[]; label: string }) {
  const ceiling = Math.ceil(Math.max(1, ...values) / 5) * 5;
  const points = values.map((v, i) => [55 + i * 170, 180 - v / ceiling * 150]);
  return <svg className="chart" viewBox="0 0 610 220" role="img" aria-label={`${label} cumulative totals: ${values.join(', ')}`}><title>Cumulative {label} in four equal reporting intervals</title>{[0, 1, 2, 3, 4].map(i => <g key={i}><line x1="45" x2="590" y1={180 - i * 37.5} y2={180 - i * 37.5} /><text x="0" y={184 - i * 37.5}>{Math.round(ceiling * i / 4)}</text></g>)}<path className="area" d={`M55 180 L${points.map(p => p.join(' ')).join(' L')} L565 180Z`} /><path className="line" d={`M${points.map(p => p.join(' ')).join(' L')}`} />{points.map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="5" tabIndex={0}><title>Period {i + 1}: {number(values[i])} {label}</title></circle><text x={x - 20} y="205">P{i + 1}</text></g>)}</svg>;
}
