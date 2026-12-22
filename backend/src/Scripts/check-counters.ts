import { sql } from '../db/client.js';

async function main() {
  try {
    const counts = await sql`
      SELECT count(*)::int as count FROM booking_order_counters
    `;
    console.log('Count of booking_order_counters:', counts);

    const order = await sql`
      SELECT * FROM booking_orders WHERE id = 'b7d81908-ec6b-43f1-ad0c-70e3e6a0e1c0'
    `;
    console.log('Order details:', order);
  } catch (err) {
    console.error('Error:', err);
  } finally {
    process.exit(0);
  }
}

main();
