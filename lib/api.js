
import { randomBytes, createHash } from 'node:crypto';
import { checkPassword } from '../db.js';
import { overview, verifyActivity, kinds } from '../services.js';
import {
    validatePeriod,
    incentivesOverview,
    transactionsPage,
    incentiveAudit,
    statementCsv
} from './incentives.js';

export function createApi(db) {
    const attempts = new Map();
    const sha = x => createHash('sha256').update(x).digest('hex');

    return async function handle(req) {
        const responseHeaders = new Headers({
            'Cache-Control': 'no-store'
        });

        const json = (status, data) =>
            Response.json(data, {
                status,
                headers: responseHeaders
            });

        try {
            const url = new URL(req.url);
            let body = {};

            if (req.method === 'POST') {
                const origin = req.headers.get('origin');

                if (
                    origin &&
                    origin !== `${process.env.COOKIE_SECURE === '1' ? 'https' : 'http'}://${req.headers.get('host')}`
                ) {
                    return json(403, { error: 'Invalid origin' });
                }

                let raw = '';
                let size = 0;

                const reader = req.body?.getReader();
                const decoder = new TextDecoder();

                if (reader) {
                    while (true) {
                        const { done, value } = await reader.read();

                        if (done) break;

                        size += value.length;

                        if (size > 16384) {
                            await reader.cancel();
                            return json(413, { error: 'Request too large' });
                        }

                        raw += decoder.decode(value, { stream: true });
                    }

                    raw += decoder.decode();
                }

                try {
                    body = JSON.parse(raw || '{}');
                } catch {
                    return json(400, { error: 'Invalid JSON' });
                }
            }

            // LOGIN
            if (url.pathname === '/api/login' && req.method === 'POST') {
                const key = typeof body.email === 'string'
                    ? body.email.toLowerCase()
                    : 'invalid-login';

                const now = Date.now();
                let rate = attempts.get(key);

                if (!rate || now - rate.since > 600000) {
                    rate = { count: 0, since: now };
                    attempts.set(key, rate);
                }

                if (++rate.count > 15) {
                    return json(429, {
                        error: 'Too many attempts. Try again in 10 minutes.'
                    });
                }

                if (
                    typeof body.email !== 'string' ||
                    typeof body.password !== 'string' ||
                    body.password.length > 256
                ) {
                    return json(400, {
                        error: 'Email and password required'
                    });
                }

                const user = await db.prepare(
                    'SELECT * FROM users WHERE email=?'
                ).get(body.email.toLowerCase());

                if (!user || !checkPassword(body.password, user.password)) {
                    return json(401, {
                        error: 'Incorrect email or password'
                    });
                }

                attempts.delete(key);

                const token = randomBytes(32).toString('hex');
                const csrf = randomBytes(24).toString('hex');

                await db.prepare(
                    'DELETE FROM sessions WHERE expires<?'
                ).run(now);

                await db.prepare(
                    'INSERT INTO sessions VALUES(?,?,?,?)'
                ).run(sha(token), user.id, csrf, now + 28800000);

                responseHeaders.set(
                    'Set-Cookie',
                    `session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${process.env.COOKIE_SECURE === '1' ? '; Secure' : ''}`
                );

                return json(200, { csrf });
            }

            // AUTHENTICATED API ROUTES
            if (url.pathname.startsWith('/api/')) {
                const token = (req.headers.get('cookie') || '')
                    .split(';')
                    .map(v => v.trim())
                    .find(v => v.startsWith('session='))
                    ?.slice(8) || '';

                const session = await db.prepare(
                    'SELECT * FROM sessions WHERE token=? AND expires>?'
                ).get(sha(token), Date.now());

                if (!session) {
                    return json(401, { error: 'Please sign in' });
                }

                const user = await db.prepare(
                    'SELECT * FROM users WHERE id=?'
                ).get(session.user_id);

                if (!user) {
                    return json(401, { error: 'Please sign in' });
                }

                if (
                    req.method === 'POST' &&
                    req.headers.get('x-csrf-token') !== session.csrf
                ) {
                    return json(403, { error: 'Invalid session request' });
                }

                // SESSION
                if (url.pathname === '/api/session') {
                    return json(200, {
                        name: user.name,
                        role: user.role,
                        csrf: session.csrf
                    });
                }

                // LOGOUT
                if (url.pathname === '/api/logout' && req.method === 'POST') {
                    await db.prepare(
                        'DELETE FROM sessions WHERE token=?'
                    ).run(sha(token));

                    responseHeaders.set(
                        'Set-Cookie',
                        'session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'
                    );

                    return json(200, { ok: true });
                }

                // DASHBOARD OVERVIEW
                if (
                    url.pathname === '/api/dashboard/overview' &&
                    req.method === 'GET'
                ) {
                    const start = url.searchParams.get('start') || '2026-12-01';
                    const end = url.searchParams.get('end') || '2026-12-31';

                    const valid = d =>
                        /^\d{4}-\d{2}-\d{2}$/.test(d) &&
                        !isNaN(Date.parse(d)) &&
                        new Date(d).toISOString().slice(0, 10) === d;

                    if (
                        !valid(start) ||
                        !valid(end) ||
                        start > end ||
                        Date.parse(end) - Date.parse(start) > 366 * 86400000
                    ) {
                        return json(400, {
                            error: 'Choose a valid date range of up to one year'
                        });
                    }

                    if (url.searchParams.has('userId')) {
                        return json(403, {
                            error: 'User scope is determined by your session'
                        });
                    }

                    return json(200, await overview(db, user, start, end));
                }

                // INCENTIVES
                if (
                    url.pathname.startsWith('/api/incentives') &&
                    req.method === 'GET'
                ) {
                    try {
                        const { start, end } = validatePeriod(url.searchParams);

                        if (url.pathname === '/api/incentives/overview') {
                            return json(
                                200,
                                await incentivesOverview(db, user, start, end)
                            );
                        }

                        if (url.pathname === '/api/incentives/transactions') {
                            return json(
                                200,
                                await transactionsPage(db, user, url.searchParams)
                            );
                        }

                        if (url.pathname === '/api/incentives/statement') {
                            responseHeaders.set(
                                'Content-Type',
                                'text/csv; charset=utf-8'
                            );

                            responseHeaders.set(
                                'Content-Disposition',
                                `attachment; filename="incentives-${start}-${end}.csv"`
                            );

                            return new Response(
                                await statementCsv(db, user, start, end),
                                { headers: responseHeaders }
                            );
                        }

                        const auditMatch = url.pathname.match(
                            /^\/api\/incentives\/transactions\/(\d+)\/audit$/
                        );

                        if (auditMatch) {
                            const audit = await incentiveAudit(
                                db,
                                user,
                                Number(auditMatch[1])
                            );

                            return audit
                                ? json(200, audit)
                                : json(404, { error: 'Transaction not found' });
                        }

                        return json(404, { error: 'Endpoint not found' });
                    } catch (e) {
                        return json(
                            url.searchParams.has('userId') ? 403 : 400,
                            { error: e.message }
                        );
                    }
                }

                // CREATE ACTIVITY
                if (
                    url.pathname === '/api/activities' &&
                    req.method === 'POST'
                ) {
                    if (user.role !== 'admin') {
                        return json(403, {
                            error: 'Administrator access required'
                        });
                    }

                    if (
                        !Number.isInteger(body.userId) ||
                        !kinds.includes(body.kind) ||
                        typeof body.sourceId !== 'string' ||
                        body.sourceId.length < 1 ||
                        body.sourceId.length > 200 ||
                        typeof body.description !== 'string' ||
                        body.description.length > 500 ||
                        typeof body.occurredAt !== 'string' ||
                        isNaN(Date.parse(body.occurredAt))
                    ) {
                        return json(400, { error: 'Invalid activity' });
                    }

                    const targetUser = await db.prepare(
                        'SELECT id FROM users WHERE id=? AND team=?'
                    ).get(body.userId, user.team);

                    if (!targetUser) {
                        return json(403, {
                            error: 'User outside your team'
                        });
                    }

                    const prior = await db.prepare(
                        'SELECT * FROM activities WHERE source_id=?'
                    ).get(body.sourceId);

                    if (prior) {
                        return json(409, {
                            error: 'Activity source already exists'
                        });
                    }

                    const row = await db.prepare(
                        "INSERT INTO activities(source_id,user_id,kind,status,occurred_at,description) VALUES(?,?,?,'pending',?,?)"
                    ).run(
                        body.sourceId,
                        body.userId,
                        body.kind,
                        new Date(body.occurredAt).toISOString(),
                        body.description
                    );

                    return json(201, {
                        id: Number(row.lastInsertRowid),
                        status: 'pending'
                    });
                }

                // VERIFY ACTIVITY
                const match = url.pathname.match(
                    /^\/api\/activities\/(\d+)\/verify$/
                );

                if (match && req.method === 'POST') {
                    if (user.role !== 'admin') {
                        return json(403, {
                            error: 'Administrator access required'
                        });
                    }

                    const activity = await db.prepare(
                        'SELECT a.id FROM activities a JOIN users u ON u.id=a.user_id WHERE a.id=? AND u.team=?'
                    ).get(Number(match[1]), user.team);

                    if (!activity) {
                        return json(404, { error: 'Activity not found' });
                    }

                    try {
                        return json(
                            200,
                            await verifyActivity(
                                db,
                                Number(match[1]),
                                user.id,
                                body.status
                            )
                        );
                    } catch (e) {
                        return json(409, { error: e.message });
                    }
                }

                return json(404, { error: 'Endpoint not found' });
            }

            return json(404, { error: 'Endpoint not found' });

        } catch (e) {
            console.error('Request failed:', e.message);

            return json(500, {
                error: 'Unable to complete request'
            });
        }
    };
}
