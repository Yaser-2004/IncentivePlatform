-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "team" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "password" TEXT NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "token" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "csrf" TEXT NOT NULL,
    "expires" INTEGER NOT NULL,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("token")
);

-- CreateTable
CREATE TABLE "rules" (
    "kind" TEXT NOT NULL,
    "xp" INTEGER NOT NULL,
    "paise" INTEGER NOT NULL,

    CONSTRAINT "rules_pkey" PRIMARY KEY ("kind")
);

-- CreateTable
CREATE TABLE "activities" (
    "id" SERIAL NOT NULL,
    "source_id" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "occurred_at" TEXT NOT NULL,
    "description" TEXT NOT NULL,

    CONSTRAINT "activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger" (
    "activity_id" INTEGER NOT NULL,
    "user_id" INTEGER NOT NULL,
    "xp" INTEGER NOT NULL,
    "paise" INTEGER NOT NULL,
    "created_at" TEXT NOT NULL,

    CONSTRAINT "ledger_pkey" PRIMARY KEY ("activity_id")
);

-- CreateTable
CREATE TABLE "targets" (
    "user_id" INTEGER NOT NULL,
    "month" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,

    CONSTRAINT "targets_pkey" PRIMARY KEY ("user_id","month","kind")
);

-- CreateTable
CREATE TABLE "levels" (
    "name" TEXT NOT NULL,
    "min_xp" INTEGER NOT NULL,

    CONSTRAINT "levels_pkey" PRIMARY KEY ("name")
);

-- CreateTable
CREATE TABLE "badges" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "threshold" INTEGER NOT NULL,

    CONSTRAINT "badges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_badges" (
    "user_id" INTEGER NOT NULL,
    "badge_id" TEXT NOT NULL,
    "unlocked_at" TEXT NOT NULL,

    CONSTRAINT "user_badges_pkey" PRIMARY KEY ("user_id","badge_id")
);

-- CreateTable
CREATE TABLE "milestones" (
    "id" SERIAL NOT NULL,
    "admissions" INTEGER NOT NULL,
    "bonus_paise" INTEGER NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "milestones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit" (
    "id" SERIAL NOT NULL,
    "actor_id" INTEGER,
    "activity_id" INTEGER,
    "action" TEXT NOT NULL,
    "created_at" TEXT NOT NULL,

    CONSTRAINT "audit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "universities" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "programs" TEXT NOT NULL DEFAULT '',
    "bonus_paise" INTEGER NOT NULL DEFAULT 0,
    "active" INTEGER NOT NULL DEFAULT 1,
    "audit_criteria" TEXT NOT NULL DEFAULT 'Verified admission and partner eligibility confirmation required.',

    CONSTRAINT "universities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activity_details" (
    "activity_id" INTEGER NOT NULL,
    "student_name" TEXT,
    "student_ref" TEXT,
    "university_id" INTEGER,

    CONSTRAINT "activity_details_pkey" PRIMARY KEY ("activity_id")
);

-- CreateTable
CREATE TABLE "incentive_payouts" (
    "activity_id" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "approved_at" TEXT NOT NULL,
    "paid_at" TEXT,

    CONSTRAINT "incentive_payouts_pkey" PRIMARY KEY ("activity_id")
);

-- CreateTable
CREATE TABLE "incentive_payout_audit" (
    "id" SERIAL NOT NULL,
    "activity_id" INTEGER NOT NULL,
    "actor_id" INTEGER,
    "action" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "created_at" TEXT NOT NULL,

    CONSTRAINT "incentive_payout_audit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "activities_source_id_key" ON "activities"("source_id");

-- CreateIndex
CREATE INDEX "activities_user_date" ON "activities"("user_id", "occurred_at");

-- CreateIndex
CREATE UNIQUE INDEX "levels_min_xp_key" ON "levels"("min_xp");

-- CreateIndex
CREATE UNIQUE INDEX "universities_name_key" ON "universities"("name");

-- CreateIndex
CREATE INDEX "activity_details_university" ON "activity_details"("university_id");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_kind_fkey" FOREIGN KEY ("kind") REFERENCES "rules"("kind") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger" ADD CONSTRAINT "ledger_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger" ADD CONSTRAINT "ledger_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "targets" ADD CONSTRAINT "targets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "targets" ADD CONSTRAINT "targets_kind_fkey" FOREIGN KEY ("kind") REFERENCES "rules"("kind") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_badges" ADD CONSTRAINT "user_badges_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_badges" ADD CONSTRAINT "user_badges_badge_id_fkey" FOREIGN KEY ("badge_id") REFERENCES "badges"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit" ADD CONSTRAINT "audit_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit" ADD CONSTRAINT "audit_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_details" ADD CONSTRAINT "activity_details_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "activity_details" ADD CONSTRAINT "activity_details_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "universities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incentive_payouts" ADD CONSTRAINT "incentive_payouts_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "ledger"("activity_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incentive_payout_audit" ADD CONSTRAINT "incentive_payout_audit_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "ledger"("activity_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incentive_payout_audit" ADD CONSTRAINT "incentive_payout_audit_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Preserve data-integrity constraints from the original SQLite migrations.
ALTER TABLE "users"
ADD CONSTRAINT "users_role_check"
CHECK ("role" IN ('counsellor', 'admin'));

ALTER TABLE "rules"
ADD CONSTRAINT "rules_xp_check" CHECK ("xp" >= 0),
ADD CONSTRAINT "rules_paise_check" CHECK ("paise" >= 0);

ALTER TABLE "activities"
ADD CONSTRAINT "activities_status_check"
CHECK ("status" IN ('pending', 'verified', 'rejected'));

ALTER TABLE "targets"
ADD CONSTRAINT "targets_amount_check" CHECK ("amount" > 0);

ALTER TABLE "universities"
ADD CONSTRAINT "universities_bonus_paise_check" CHECK ("bonus_paise" >= 0),
ADD CONSTRAINT "universities_active_check" CHECK ("active" IN (0, 1));

ALTER TABLE "incentive_payouts"
ADD CONSTRAINT "incentive_payouts_status_check"
CHECK ("status" IN ('approved', 'paid')),
ADD CONSTRAINT "incentive_payouts_paid_check"
CHECK ("status" != 'paid' OR "paid_at" IS NOT NULL);

