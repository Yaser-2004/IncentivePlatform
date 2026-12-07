CREATE TABLE IF NOT EXISTS universities (
 id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, programs TEXT NOT NULL DEFAULT '',
 bonus_paise INTEGER NOT NULL DEFAULT 0 CHECK(bonus_paise >= 0),
 active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
 audit_criteria TEXT NOT NULL DEFAULT 'Verified admission and partner eligibility confirmation required.'
);
CREATE TABLE IF NOT EXISTS activity_details (
 activity_id INTEGER PRIMARY KEY REFERENCES activities(id),
 student_name TEXT, student_ref TEXT, university_id INTEGER REFERENCES universities(id)
);
CREATE TABLE IF NOT EXISTS incentive_payouts (
 activity_id INTEGER PRIMARY KEY REFERENCES ledger(activity_id),
 status TEXT NOT NULL CHECK(status IN ('approved','paid')),
 reference TEXT NOT NULL, approved_at TEXT NOT NULL, paid_at TEXT,
 CHECK(status != 'paid' OR paid_at IS NOT NULL)
);
CREATE TABLE IF NOT EXISTS incentive_payout_audit (
 id INTEGER PRIMARY KEY, activity_id INTEGER NOT NULL REFERENCES ledger(activity_id),
 actor_id INTEGER REFERENCES users(id), action TEXT NOT NULL, note TEXT NOT NULL,
 created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS activity_details_university ON activity_details(university_id);
