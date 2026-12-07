
import { transaction } from './db.js';

export const kinds = [
    'call',
    'connected',
    'lead',
    'followup',
    'application',
    'admission'
];

export async function awardBadges(db, userId) {
    const rows = await db.prepare(
        "SELECT kind, COUNT(*) n FROM activities WHERE user_id=? AND status='verified' GROUP BY kind"
    ).all(userId);

    const counts = Object.fromEntries(rows.map(r => [r.kind, Number(r.n)]));

    const dates = await db.prepare(
        "SELECT DISTINCT substr(occurred_at,1,10) d FROM activities WHERE user_id=? AND status='verified' ORDER BY d"
    ).all(userId);

    let streak = 0;
    let best = 0;
    let last = 0;

    for (const { d } of dates) {
        const t = Date.parse(d);
        streak = t - last === 86400000 ? streak + 1 : 1;
        best = Math.max(best, streak);
        last = t;
    }

    const badges = await db.prepare('SELECT * FROM badges').all();

    for (const b of badges) {
        if ((b.kind === 'streak' ? best : counts[b.kind] || 0) >= b.threshold) {
            await db.prepare(
                'INSERT INTO user_badges VALUES(?,?,?) ON CONFLICT DO NOTHING'
            ).run(userId, b.id, new Date().toISOString());
        }
    }
}

export async function verifyActivity(db, id, actorId, status) {
    if (!['verified', 'rejected'].includes(status)) {
        throw new Error('Invalid verification status');
    }

    return transaction(db, async (tx) => {
        const a = await tx.prepare(
            'SELECT * FROM activities WHERE id=?'
        ).get(id);

        if (!a) throw new Error('Activity not found');

        if (a.status === status) return { id, status };

        if (a.status !== 'pending') {
            throw new Error('Finalized activities cannot be changed');
        }

        await tx.prepare(
            'UPDATE activities SET status=? WHERE id=?'
        ).run(status, id);

        if (status === 'verified') {
            const rule = await tx.prepare(
                'SELECT * FROM rules WHERE kind=?'
            ).get(a.kind);

            await tx.prepare(
                'INSERT INTO ledger VALUES(?,?,?,?,?)'
            ).run(id, a.user_id, rule.xp, rule.paise, new Date().toISOString());

            await awardBadges(tx, a.user_id);
        }

        await tx.prepare(
            'INSERT INTO audit(actor_id,activity_id,action,created_at) VALUES(?,?,?,?)'
        ).run(actorId, id, status, new Date().toISOString());

        return { id, status };
    });
}

export async function overview(db, user, start, end) {
    const bounds = [user.id, start, end + 'T23:59:59.999Z'];

    const countRows = await db.prepare(
        "SELECT kind,COUNT(*) n FROM activities WHERE user_id=? AND occurred_at BETWEEN ? AND ? AND status='verified' GROUP BY kind"
    ).all(...bounds);

    const counts = Object.fromEntries(
        countRows.map(x => [x.kind, Number(x.n)])
    );

    const totals = await db.prepare(
        'SELECT COALESCE(SUM(l.paise),0) earned,COALESCE(SUM(l.xp),0) periodXP FROM ledger l JOIN activities a ON a.id=l.activity_id WHERE a.user_id=? AND a.occurred_at BETWEEN ? AND ?'
    ).get(...bounds);

    const xpRow = await db.prepare(
        'SELECT COALESCE(SUM(xp),0) n FROM ledger WHERE user_id=?'
    ).get(user.id);

    const xp = Number(xpRow.n);

    const levels = await db.prepare(
        'SELECT * FROM levels ORDER BY min_xp'
    ).all();

    const level = levels.filter(l => l.min_xp <= xp).at(-1) || {
        name: 'Starter',
        min_xp: 0
    };

    const next = levels.find(l => l.min_xp > xp);

    const targetRows = await db.prepare(
        'SELECT kind,SUM(amount) amount FROM targets WHERE user_id=? AND month BETWEEN ? AND ? GROUP BY kind'
    ).all(user.id, start.slice(0, 7), end.slice(0, 7));

    const targets = Object.fromEntries(
        targetRows.map(t => [t.kind, Number(t.amount)])
    );

    const metrics = kinds.map(kind => ({
        kind,
        actual: counts[kind] || 0,
        target: targets[kind] || null,
        percent: targets[kind]
            ? Math.round((counts[kind] || 0) / targets[kind] * 100)
            : null
    }));

    const pendingRow = await db.prepare(
        "SELECT COALESCE(SUM(r.paise),0) n FROM activities a JOIN rules r ON a.kind=r.kind WHERE a.user_id=? AND a.occurred_at BETWEEN ? AND ? AND a.status='pending'"
    ).get(...bounds);

    const pending = Number(pendingRow.n);

    const milestone = await db.prepare(
        'SELECT * FROM milestones WHERE admissions>? ORDER BY admissions LIMIT 1'
    ).get(counts.admission || 0) || null;

    const rules = await db.prepare('SELECT * FROM rules').all();

    const potential = rules.reduce(
        (sum, r) => sum + Math.max(counts[r.kind] || 0, targets[r.kind] || 0) * r.paise,
        0
    ) + (milestone?.bonus_paise || 0);

    const leaderboard = await db.prepare(
        "SELECT u.id,u.name,COUNT(a.id) admissions FROM users u LEFT JOIN activities a ON a.user_id=u.id AND a.kind='admission' AND a.status='verified' AND a.occurred_at BETWEEN ? AND ? WHERE u.team=? AND u.role='counsellor' GROUP BY u.id ORDER BY admissions DESC,u.name,u.id"
    ).all(start, end + 'T23:59:59.999Z', user.team);

    const activities = await db.prepare(
        'SELECT a.*,COALESCE(l.xp,0) xp FROM activities a LEFT JOIN ledger l ON l.activity_id=a.id WHERE a.user_id=? AND a.occurred_at BETWEEN ? AND ? ORDER BY a.occurred_at DESC,a.id DESC LIMIT 30'
    ).all(...bounds);

    const badges = await db.prepare(
        'SELECT b.*,ub.unlocked_at FROM badges b LEFT JOIN user_badges ub ON ub.badge_id=b.id AND ub.user_id=?'
    ).all(user.id);

    const rows = await db.prepare(
        "SELECT kind,occurred_at FROM activities WHERE user_id=? AND occurred_at BETWEEN ? AND ? AND status='verified'"
    ).all(...bounds);

    const duration = Date.parse(end + 'T23:59:59.999Z') - Date.parse(start);
    const trends = {};

    for (const kind of ['call', 'lead', 'admission']) {
        let sum = 0;
        const buckets = [0, 0, 0, 0];

        for (const r of rows.filter(r => r.kind === kind)) {
            buckets[
                Math.min(
                    3,
                    Math.floor(
                        (Date.parse(r.occurred_at) - Date.parse(start)) / (duration + 1) * 4
                    )
                )
            ]++;
        }

        trends[kind] = buckets.map(n => sum += n);
    }

    const statusCounts = await db.prepare(
        'SELECT status,COUNT(*) n FROM activities WHERE user_id=? AND occurred_at BETWEEN ? AND ? GROUP BY status'
    ).all(...bounds);

    const verified = Number(
        statusCounts.find(s => s.status === 'verified')?.n || 0
    );

    const total = statusCounts.reduce((sum, s) => sum + Number(s.n), 0);

    const pendingAdmissionsRow = await db.prepare(
        "SELECT COUNT(*) n FROM activities WHERE user_id=? AND occurred_at BETWEEN ? AND ? AND kind='admission' AND status='pending'"
    ).get(...bounds);

    const pendingAdmissions = Number(pendingAdmissionsRow.n);

    const dates = await db.prepare(
        "SELECT DISTINCT substr(occurred_at,1,10) d FROM activities WHERE user_id=? AND status='verified' ORDER BY d"
    ).all(user.id);

    let bestStreak = 0;
    let streak = 0;
    let last = 0;

    for (const { d } of dates) {
        const t = Date.parse(d);
        streak = t - last === 86400000 ? streak + 1 : 1;
        bestStreak = Math.max(bestStreak, streak);
        last = t;
    }

    const earnedRows = await db.prepare(
        'SELECT l.paise,a.occurred_at FROM ledger l JOIN activities a ON a.id=l.activity_id WHERE a.user_id=? AND a.occurred_at BETWEEN ? AND ?'
    ).all(...bounds);

    const earnedBuckets = [0, 0, 0, 0];

    for (const r of earnedRows) {
        const bucket = Math.min(
            3,
            Math.floor(
                (Date.parse(r.occurred_at) - Date.parse(start)) / (duration + 1) * 4
            )
        );

        earnedBuckets[bucket] += Number(r.paise);
    }

    let cumulative = 0;

    const insights = {
        pendingAdmissions,
        bestStreak,
        verificationRate: total ? Math.round(verified / total * 1000) / 10 : null,
        earnedTrend: earnedBuckets.map(n => cumulative += n)
    };

    return {
        demo: process.env.DEMO_MODE === '1',
        period: { start, end },
        profile: {
            id: user.id,
            name: user.name,
            team: user.team,
            role: user.role,
            xp,
            level: level.name,
            nextLevel: next?.name || null,
            nextXP: next?.min_xp || xp,
            progress: next
                ? Math.round((xp - level.min_xp) / (next.min_xp - level.min_xp) * 100)
                : 100
        },
        incentives: {
            earned: Number(totals.earned),
            pending,
            potential,
            approvedPayout: null
        },
        metrics,
        milestone,
        leaderboard,
        activities,
        badges,
        trends,
        insights
    };
}
