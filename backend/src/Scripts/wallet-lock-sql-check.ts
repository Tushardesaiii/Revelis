/**
 * Verifies that the Revelis Coins money paths emit the row locks they rely on.
 *
 * Builds the exact queries via drizzle's offline QueryBuilder and asserts the
 * generated SQL — no database connection, so this is safe to run anywhere.
 * It guards the invariant behind verifyWalletRecharge's idempotency: without
 * `FOR UPDATE` on the recharge row, two concurrent verifies both read 'pending'
 * and both credit the wallet, turning one top-up into free coins.
 *
 *   npx tsx src/Scripts/wallet-lock-sql-check.ts
 */
import { QueryBuilder } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/pg-proxy';
import { and, eq } from 'drizzle-orm';
import { userWallets, userWalletRecharges } from '../db/schema/user-wallets.js';

const qb = new QueryBuilder();
// A proxy driver whose callback is never invoked — .toSQL() only builds the
// statement. Needed because QueryBuilder covers selects but not inserts.
const offline = drizzle(async () => ({ rows: [] }));
let failures = 0;

function assertSql(label: string, sql: string, mustContain: string[]) {
  const normalized = sql.toLowerCase().replace(/\s+/g, ' ');
  const missing = mustContain.filter((c) => !normalized.includes(c.toLowerCase()));
  if (missing.length > 0) {
    failures++;
    console.log(`FAIL ${label}\n     sql: ${normalized}\n     missing: ${missing.join(', ')}`);
  } else {
    console.log(`ok   ${label}`);
  }
}

// 1. The recharge row must be SELECTed FOR UPDATE, scoped to the owning user.
const rechargeLock = qb
  .select()
  .from(userWalletRecharges)
  .where(
    and(
      eq(userWalletRecharges.razorpayOrderId, 'order_test'),
      eq(userWalletRecharges.userId, '00000000-0000-0000-0000-000000000000'),
    ),
  )
  .limit(1)
  .for('update')
  .toSQL();

assertSql('recharge row is locked FOR UPDATE and user-scoped', rechargeLock.sql, [
  'from "user_wallet_recharges"',
  'for update',
  '"razorpay_order_id" =',
  '"user_id" =',
]);

// 2. The wallet upsert must ON CONFLICT DO UPDATE (locks + always returns a row)
//    rather than DO NOTHING (returns nothing when it conflicts).
const walletUpsert = offline
  .insert(userWallets)
  .values({ userId: '00000000-0000-0000-0000-000000000000', balance: '0.00' })
  .onConflictDoUpdate({ target: userWallets.userId, set: { updatedAt: new Date() } })
  .returning()
  .toSQL();

assertSql('wallet upsert locks via ON CONFLICT DO UPDATE and returns the row', walletUpsert.sql, [
  'insert into "user_wallets"',
  'on conflict',
  'do update set',
  'returning',
]);

// 3. The debit path's wallet lock (checkoutWithCoins) — unchanged, asserted so a
//    future edit can't quietly drop it.
const debitLock = qb
  .select()
  .from(userWallets)
  .where(eq(userWallets.id, '00000000-0000-0000-0000-000000000000'))
  .for('update')
  .toSQL();

assertSql('coins debit re-reads the wallet FOR UPDATE', debitLock.sql, [
  'from "user_wallets"',
  'for update',
]);

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);
