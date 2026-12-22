/**
 * Proves the Revelis Coins top-up cannot be exploited or lost.
 *
 * Runs the REAL verifyWalletRecharge / creditWalletRechargeFromWebhook against a
 * throwaway database (never prod) and fires genuinely concurrent settlements at
 * a single top-up. Before the FOR UPDATE fix, test 1 credited N times.
 *
 *   DATABASE_URL=<throwaway> npx tsx src/Scripts/coins-concurrency-test.ts
 */
import 'dotenv/config';
import { createHmac, randomUUID } from 'node:crypto';
import postgres from 'postgres';

const url = process.env.DATABASE_URL!;
if (!/coins_lock_test/.test(url)) {
  console.error('REFUSING TO RUN: DATABASE_URL must point at the throwaway coins_lock_test database.');
  process.exit(1);
}

const sql = postgres(url, { ssl: 'require', max: 10 });

// Mirrors the real schema for the tables these paths touch, including the
// constraints just applied to prod.
async function createSchema() {
  await sql`CREATE EXTENSION IF NOT EXISTS pgcrypto`;
  await sql`CREATE TABLE users (id uuid PRIMARY KEY DEFAULT gen_random_uuid())`;
  await sql`CREATE TABLE user_wallets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id),
    balance numeric(14,2) NOT NULL DEFAULT '0.00',
    reward_points integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT user_wallets_balance_non_negative CHECK (balance >= 0)
  )`;
  await sql`CREATE UNIQUE INDEX user_wallets_user_id_unique ON user_wallets(user_id)`;
  await sql`CREATE TABLE user_wallet_transactions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id),
    wallet_id uuid NOT NULL REFERENCES user_wallets(id),
    type text NOT NULL,
    amount numeric(14,2) NOT NULL,
    description text NOT NULL,
    reference_type text NOT NULL,
    reference_id text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT user_wallet_transactions_type_valid CHECK (type IN ('credit','debit'))
  )`;
  await sql`CREATE TABLE user_wallet_recharges (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id),
    razorpay_order_id text NOT NULL,
    razorpay_payment_id text,
    amount numeric(14,2) NOT NULL,
    status text NOT NULL DEFAULT 'pending',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`CREATE UNIQUE INDEX user_wallet_recharges_razorpay_order_id_key ON user_wallet_recharges(razorpay_order_id)`;
}

async function seedRecharge(amount: string) {
  const [u] = await sql`INSERT INTO users DEFAULT VALUES RETURNING id`;
  const orderId = `order_${randomUUID().replace(/-/g, '').slice(0, 14)}`;
  await sql`INSERT INTO user_wallet_recharges (user_id, razorpay_order_id, amount, status)
            VALUES (${u.id}, ${orderId}, ${amount}, 'pending')`;
  return { userId: u.id as string, orderId };
}

async function balanceOf(userId: string) {
  const [w] = await sql`SELECT balance FROM user_wallets WHERE user_id = ${userId}`;
  return w ? String(w.balance) : '(no wallet)';
}
async function creditCount(userId: string) {
  const [r] = await sql`SELECT count(*)::int c FROM user_wallet_transactions
                        WHERE user_id = ${userId} AND reference_type = 'recharge'`;
  return r.c as number;
}

let failures = 0;
const check = (label: string, ok: boolean, detail: string) => {
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label} — ${detail}`);
};

async function main() {
  await createSchema();

  // Import the real service AFTER DATABASE_URL is pointed at the throwaway DB.
  const svc = await import('../modules/consumer/service.js');
  const { env } = await import('../config/env.js');
  const secret = env.RAZORPAY_MODE === 'test' ? env.RAZORPAY_SECRET_KEY : env.RAZORPAY_KEY_SECRET;
  const sign = (orderId: string, paymentId: string) =>
    createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');

  // ── 1. THE EXPLOIT: 10 concurrent verifies of one ₹500 top-up ─────────────
  {
    const { userId, orderId } = await seedRecharge('500.00');
    const paymentId = `pay_${randomUUID().replace(/-/g, '').slice(0, 14)}`;
    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () =>
        svc.verifyWalletRecharge(userId, {
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
          razorpaySignature: sign(orderId, paymentId),
        }),
      ),
    );
    const ok = results.filter((r) => r.status === 'fulfilled').length;
    check('10 concurrent verifies credit ₹500 exactly once',
      (await balanceOf(userId)) === '500.00' && (await creditCount(userId)) === 1,
      `balance=${await balanceOf(userId)} credits=${await creditCount(userId)} settled_ok=${ok}/10`);
  }

  // ── 2. Webhook and client verify racing the same top-up ───────────────────
  {
    const { userId, orderId } = await seedRecharge('1000.00');
    const paymentId = `pay_${randomUUID().replace(/-/g, '').slice(0, 14)}`;
    await Promise.allSettled([
      svc.verifyWalletRecharge(userId, {
        razorpayOrderId: orderId, razorpayPaymentId: paymentId, razorpaySignature: sign(orderId, paymentId),
      }),
      svc.creditWalletRechargeFromWebhook(orderId, paymentId),
      svc.creditWalletRechargeFromWebhook(orderId, paymentId),
    ]);
    check('webhook + verify racing credit ₹1000 exactly once',
      (await balanceOf(userId)) === '1000.00' && (await creditCount(userId)) === 1,
      `balance=${await balanceOf(userId)} credits=${await creditCount(userId)}`);
  }

  // ── 3. Stranded top-up: app died, webhook alone must credit ───────────────
  {
    const { userId, orderId } = await seedRecharge('750.00');
    const handled = await svc.creditWalletRechargeFromWebhook(orderId, 'pay_webhookonly123');
    check('webhook alone rescues a stranded top-up',
      handled === true && (await balanceOf(userId)) === '750.00',
      `handled=${handled} balance=${await balanceOf(userId)}`);
  }

  // ── 4. Webhook must ignore non-recharge (booking) orders ──────────────────
  {
    const handled = await svc.creditWalletRechargeFromWebhook('order_a_booking_not_topup', 'pay_x');
    check('webhook ignores booking orders (falls through to payments)',
      handled === false, `handled=${handled}`);
  }

  // ── 5. Replay returns the real balance, not 0 (the app parses this) ───────
  {
    const { userId, orderId } = await seedRecharge('300.00');
    const paymentId = `pay_${randomUUID().replace(/-/g, '').slice(0, 14)}`;
    const sig = sign(orderId, paymentId);
    await svc.verifyWalletRecharge(userId, { razorpayOrderId: orderId, razorpayPaymentId: paymentId, razorpaySignature: sig });
    const replay: any = await svc.verifyWalletRecharge(userId, { razorpayOrderId: orderId, razorpayPaymentId: paymentId, razorpaySignature: sig });
    check('duplicate verify returns real balance (not 0)',
      parseFloat(replay.balance) === 300 && replay.alreadyProcessed === true,
      `balance=${replay.balance} alreadyProcessed=${replay.alreadyProcessed}`);
  }

  // ── 6. A forged signature is rejected ─────────────────────────────────────
  {
    const { userId, orderId } = await seedRecharge('900.00');
    let rejected = false;
    try {
      await svc.verifyWalletRecharge(userId, {
        razorpayOrderId: orderId, razorpayPaymentId: 'pay_forged', razorpaySignature: 'deadbeef',
      });
    } catch { rejected = true; }
    check('forged signature rejected, nothing credited',
      rejected && (await balanceOf(userId)) === '(no wallet)',
      `rejected=${rejected} balance=${await balanceOf(userId)}`);
  }

  // ── 7. Another user cannot claim someone else's top-up ────────────────────
  {
    const { orderId } = await seedRecharge('600.00');
    const [attacker] = await sql`INSERT INTO users DEFAULT VALUES RETURNING id`;
    const paymentId = 'pay_theft';
    let rejected = false;
    try {
      await svc.verifyWalletRecharge(attacker.id, {
        razorpayOrderId: orderId, razorpayPaymentId: paymentId, razorpaySignature: sign(orderId, paymentId),
      });
    } catch { rejected = true; }
    check('a different user cannot claim the top-up',
      rejected && (await balanceOf(attacker.id)) === '(no wallet)',
      `rejected=${rejected}`);
  }

  console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILED`);
}

main()
  .catch((e) => { console.error('TEST ERROR:', e); failures++; })
  .finally(async () => { await sql.end(); process.exit(failures === 0 ? 0 : 1); });
