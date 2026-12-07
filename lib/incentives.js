import { overview } from '../services.js';

const labels = { call: 'Per Call', connected: 'Connected Calls', lead: 'Qualified Lead', followup: 'Follow-ups', application: 'Application', admission: 'Admission' };
export function validatePeriod(params) {
    const start = params.get('start') || '2026-12-01', end = params.get('end') || '2026-12-31';
    const valid = d => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
    if (!valid(start) || !valid(end) || start > end || Date.parse(end) - Date.parse(start) > 366 * 86400000) throw new Error('Choose a valid date range of up to one year');
    if (params.has('userId')) throw new Error('User scope is determined by your session');
    return { start, end };
}
const select = `SELECT a.id,a.source_id,a.kind,a.status AS verification_status,a.occurred_at,a.description,
 l.paise AS earned_paise,l.created_at AS credited_at,r.paise AS current_rate,
 COALESCE(p.status,CASE WHEN a.status='verified' THEN 'earned' ELSE a.status END) AS status,
 p.reference AS payout_reference,p.approved_at,p.paid_at,
 d.student_name,d.student_ref,u.name AS university,u.id AS university_id
 FROM activities a JOIN rules r ON r.kind=a.kind
 LEFT JOIN ledger l ON l.activity_id=a.id
 LEFT JOIN incentive_payouts p ON p.activity_id=a.id
 LEFT JOIN activity_details d ON d.activity_id=a.id
 LEFT JOIN universities u ON u.id=d.university_id`;
function toTransaction(row) { return { ...row, transaction_id: `INC-${String(row.id).padStart(6, '0')}`, amount: row.earned_paise ?? row.current_rate, type: labels[row.kind] || row.kind }; }
export async function incentiveRows(db, user, start, end) {
    const rows = await db.prepare(
        select + ` WHERE a.user_id=? AND a.occurred_at BETWEEN ? AND ? AND (COALESCE(l.paise,0)>0 OR (a.status!='verified' AND r.paise>0)) ORDER BY a.occurred_at DESC,a.id DESC`
    ).all(user.id, start, end + 'T23:59:59.999Z');

    return rows.map(toTransaction);
}

export async function incentivesOverview(db, user, start, end) {
    const dashboard = await overview(db, user, start, end);
    const rows = await incentiveRows(db, user, start, end);

    const approved = rows
        .filter(r => r.status === 'approved')
        .reduce((n, r) => n + Number(r.amount), 0);

    const paid = rows
        .filter(r => r.status === 'paid')
        .reduce((n, r) => n + Number(r.amount), 0);

    const rules = await db.prepare(
        'SELECT * FROM rules ORDER BY kind'
    ).all();

    const breakdown = rules.map(rule => {
        const transactions = rows.filter(r => r.kind === rule.kind);

        const verified = transactions.filter(
            r => r.verification_status === 'verified'
        );

        return {
            kind: rule.kind,
            name: labels[rule.kind] || rule.kind,
            rate: rule.paise,
            count: verified.length,
            earned: verified.reduce((n, r) => n + Number(r.amount), 0),
            pending: transactions
                .filter(r => r.verification_status === 'pending')
                .reduce((n, r) => n + Number(r.amount), 0),
            approved: transactions
                .filter(r => r.status === 'approved')
                .reduce((n, r) => n + Number(r.amount), 0),
            paid: transactions
                .filter(r => r.status === 'paid')
                .reduce((n, r) => n + Number(r.amount), 0),
            rates: [...new Set(verified.map(r => r.amount))],
            criteria: 'Only verified, eligible activities are credited. Pending and rejected activities do not contribute to earned incentives.'
        };
    }).filter(row =>
        row.rate > 0 ||
        row.earned > 0 ||
        row.pending > 0
    );

    const universityRows = await db.prepare(
        'SELECT * FROM universities WHERE active=1 ORDER BY name'
    ).all();

    const universities = await Promise.all(
        universityRows.map(async u => {
            const admissions = await db.prepare(
                "SELECT a.status,COUNT(*) n FROM activities a JOIN activity_details d ON d.activity_id=a.id WHERE a.user_id=? AND d.university_id=? AND a.kind='admission' AND a.occurred_at BETWEEN ? AND ? GROUP BY a.status"
            ).all(
                user.id,
                u.id,
                start,
                end + 'T23:59:59.999Z'
            );

            return {
                ...u,
                verified: Number(
                    admissions.find(a => a.status === 'verified')?.n || 0
                ),
                pending: Number(
                    admissions.find(a => a.status === 'pending')?.n || 0
                )
            };
        })
    );

    const slabs = await db.prepare(
        'SELECT * FROM milestones ORDER BY admissions'
    ).all();

    return {
        period: { start, end },

        summary: {
            earned: dashboard.incentives.earned,
            pending: dashboard.incentives.pending,
            approved,
            paid,
            potential: dashboard.incentives.potential,
            pendingCount: rows.filter(r => r.status === 'pending').length
        },

        profile: dashboard.profile,
        breakdown,
        universities,
        slabs,
        admissions: dashboard.metrics.find(
            m => m.kind === 'admission'
        )?.actual || 0,
        nextMilestone: dashboard.milestone,
        transactionCount: rows.length
    };
}

export async function transactionsPage(db, user, params) {
    const { start, end } = validatePeriod(params);
    const status = params.get('status') || 'all';
    const q = (params.get('q') || '').trim().toLowerCase();

    const page = Number(params.get('page') || 1);

    if (!Number.isSafeInteger(page) || page < 1 || page > 100000 ||
        q.length > 200 ||
        !['all', 'pending', 'earned', 'approved', 'paid', 'rejected', 'adjusted'].includes(status)) {
        throw new Error('Invalid transaction filter');
    }

    const rows = (await incentiveRows(db, user, start, end)).filter(r =>
        (status === 'all' || r.status === status) &&
        (!q || [r.description, r.student_name, r.student_ref, r.university, r.source_id, r.transaction_id]
            .some(s => String(s || '').toLowerCase().includes(q)))
    );

    const pageSize = 6;
    const total = rows.length;
    const pages = Math.max(1, Math.ceil(total / pageSize));
    const currentPage = Math.min(page, pages);

    return {
        rows: rows.slice((currentPage - 1) * pageSize, currentPage * pageSize),
        total,
        page: currentPage,
        pageSize,
        pages
    };
}
export async function incentiveAudit(db, user, id) {
    const row = await db.prepare(select + ' WHERE a.user_id=? AND a.id=?').get(user.id, id);
    if (!row) return null;

    const events = await db.prepare(
        'SELECT a.action,a.created_at,u.name AS actor FROM audit a LEFT JOIN users u ON u.id=a.actor_id WHERE a.activity_id=? ORDER BY a.created_at,a.id'
    ).all(id);

    const payoutEvents = await db.prepare(
        'SELECT a.action,a.note,a.created_at,u.name AS actor FROM incentive_payout_audit a LEFT JOIN users u ON u.id=a.actor_id WHERE a.activity_id=? ORDER BY a.created_at,a.id'
    ).all(id);

    return {
        transaction: toTransaction(row),
        events: [
            { action: 'Activity recorded', created_at: row.occurred_at, actor: 'Source integration' },
            ...events,
            ...payoutEvents
        ].sort((a, b) => a.created_at.localeCompare(b.created_at))
    };
}

export async function statementCsv(db, user, start, end) {
    const quote = value => '"' + String(value ?? '').replaceAll('"', '""').replace(/^[=+@\-\t\r]/, "'$&") + '"';
    const rows = await incentiveRows(db, user, start, end);
    return '\uFEFF' + [['Transaction ID', 'Date', 'Description', 'Student', 'University', 'Type', 'Amount INR', 'Status'], ...rows.map(r => [r.transaction_id, r.occurred_at, r.description, r.student_name, r.university, r.type, (r.amount / 100).toFixed(2), r.status])].map(r => r.map(quote).join(',')).join('\r\n');
}
