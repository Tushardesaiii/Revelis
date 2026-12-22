import { sql } from '../db/client.js';

async function main() {
  try {
    const orders = await sql`
      SELECT id, tenant_id, event_id, order_number, status, created_at
      FROM booking_orders
      ORDER BY created_at DESC
      LIMIT 10
    `;
    console.log('Last 10 booking orders:', orders);

    const counters = await sql`
      SELECT id, tenant_id, event_id, year, prefix, next_sequence
      FROM booking_order_counters
      LIMIT 10
    `;
    console.log('Counters:', counters);
  } catch (err) {
    console.error('Error:', err);
  } finally {
    process.exit(0);
  }
}

main();
