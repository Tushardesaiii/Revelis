import { db } from '../db/client.js';
import { bookingOrderCounters } from '../db/schema/booking-order-counters.js';
import { sql } from 'drizzle-orm';

async function main() {
  try {
    const now = new Date();
    const result = await db.transaction(async (tx) => {
      const counter = await tx
        .insert(bookingOrderCounters)
        .values({
          tenantId: 'ccb25f09-81ae-451d-8db5-cb1424eb6aa0',
          eventId: '40d2bbde-df89-4eee-a6e2-651e32edd677',
          year: 2026,
          prefix: 'GS',
          nextSequence: 1
        })
        .onConflictDoUpdate({
          target: [bookingOrderCounters.tenantId, bookingOrderCounters.eventId, bookingOrderCounters.year],
          set: {
            nextSequence: sql`${bookingOrderCounters.nextSequence} + 1`,
            updatedAt: now
          }
        })
        .returning({ nextSequence: bookingOrderCounters.nextSequence });
      return counter;
    });
    console.log('Insert result:', result);

    const rows = await db.select().from(bookingOrderCounters);
    console.log('All counters in DB:', rows);
  } catch (err) {
    console.error('Error:', err);
  } finally {
    process.exit(0);
  }
}

main();
