'use client';
import { useState, type ReactNode } from 'react';
import { Home, Wallet, Award, Target, ChartColumn, Activity, Clock, Bell, Layers, PanelLeft, ChevronDown, MessageSquare } from 'lucide-react';
import type { DashboardData } from '@/lib/types';
const links = [{ name: 'Dashboard', icon: Home }, { name: 'Incentives', icon: Wallet }, { name: 'Rewards & Badges', icon: Award }, { name: 'Challenges', icon: Target }, { name: 'Leaderboard', icon: ChartColumn }, { name: 'Analytics', icon: Activity }, { name: 'History', icon: Clock }];

export default function AppShell({data,activePage='Dashboard',navigate,open,children}:{data:DashboardData;activePage?:string;navigate:(name:string)=>void;open:(name:string)=>void;children:ReactNode}){
 const [collapsed,setCollapsed]=useState(false);const p=data.profile,initials=p.name.split(' ').map(n=>n[0]).join('');
  return <div className={`workspace ${collapsed ? 'sidebar-collapsed' : ''}`}>
    <aside className="sidebar"><div className="sidebar-brand"><div className="brand"><span className="brand-mark"><Layers /></span><span className="brand-name">Learningshala<span className="brand-dot">.</span></span></div><button className="collapse-button" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed(!collapsed)}><PanelLeft /></button></div>
      <nav className="nav" aria-label="Main navigation">{links.map(({ name, icon: Icon }) => <button key={name} className={name === activePage ? 'active' : ''} onClick={() => navigate(name)} title={name}><Icon /><span className="nav-label">{name}</span>{name === 'Incentives' && <span className="nav-amount">₹{(data.incentives.earned / 100000).toFixed(1)}k</span>}</button>)}</nav>
      <div className="help"><div className="support-label"><span className="status-dot" />AUDIT SUPPORT</div><strong>Need Help?</strong><p>Reach out to your team lead for incentive or audit queries.</p><button className="primary" onClick={() => open('Need a hand?')}><MessageSquare />Contact Team Lead</button></div>
    </aside>
    <header className="app-header"><div className="breadcrumb"><strong>{activePage === 'Incentives' ? 'My Incentives' : 'Dashboard'}</strong><span>/</span><span>Counsellor &amp; Auditor Gamification</span></div><div className="account-actions"><button className="icon-button" aria-label="Notifications" onClick={() => open('Notifications')}><Bell /></button><div className="header-divider" /><button className="account-button" onClick={() => open('Your account')} aria-label="Your account"><span className="avatar">{initials}</span><span className="account-copy"><strong>{p.name}</strong><small>{p.role[0].toUpperCase() + p.role.slice(1)} • {p.team}</small></span><ChevronDown /></button></div></header>

{children}</div>;
}
