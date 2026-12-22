/**
 * Proves the coins webhook wiring actually loads and is reachable.
 *
 * TypeScript can't catch a circular-import failure at runtime, and the new chain
 * (payments/controller -> consumer/service -> payments/service) is exactly the
 * kind that dies on first import. No DB connection is made: postgres-js connects
 * lazily, and nothing here issues a query.
 *
 *   npx tsx src/Scripts/webhook-wiring-check.ts
 */
let failures = 0;
const check = (label: string, ok: boolean) => {
  if (!ok) failures++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}`);
};

const consumer = await import('../modules/consumer/service.js');
check('consumer exports creditWalletRechargeFromWebhook', typeof consumer.creditWalletRechargeFromWebhook === 'function');
check('consumer exports failWalletRechargeFromWebhook', typeof consumer.failWalletRechargeFromWebhook === 'function');
check('consumer still exports verifyWalletRecharge', typeof consumer.verifyWalletRecharge === 'function');
check('consumer still exports checkoutWithCoins', typeof consumer.checkoutWithCoins === 'function');

const controller = await import('../modules/payments/controller.js');
check('payments controller loads (no import cycle)', !!controller.paymentsController);
check('payments controller still exposes handleWebhook', typeof controller.paymentsController?.handleWebhook === 'function');

console.log(failures === 0 ? '\nALL PASS' : `\n${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);
