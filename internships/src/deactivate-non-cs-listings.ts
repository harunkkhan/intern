// Marks active listings that the CS-role rule now rejects as inactive, so they
// drop out of the board and the backfill. Rows are never deleted.
//
//   bun src/deactivate-non-cs-listings.ts           # report what would be deactivated
//   bun src/deactivate-non-cs-listings.ts --apply   # deactivate them

import { and, eq, inArray } from "drizzle-orm";
import { closeDb, db, hasDatabase, schema } from "./db.ts";
import { nonCsRole } from "./filter.ts";

const { jobListings } = schema;

const RECENT_MS = 7 * 24 * 60 * 60 * 1000;

const apply = process.argv.includes("--apply");

try {
  if (!hasDatabase) throw new Error("DATABASE_URL is required");

  const rows = await db
    .select({
      id: jobListings.id,
      company: jobListings.company,
      title: jobListings.title,
      firstSeenAt: jobListings.firstSeenAt,
    })
    .from(jobListings)
    .where(eq(jobListings.active, true));

  const rejected = rows.filter((r) => nonCsRole(r.title));
  const cutoff = Date.now() - RECENT_MS;
  const recent = rejected
    .filter((r) => r.firstSeenAt.getTime() >= cutoff)
    .sort((a, b) => a.company.localeCompare(b.company));

  console.log(
    `${rows.length} active listings · ${rejected.length} fail the CS role rule · ${recent.length} first seen in the last 7 days`,
  );
  for (const r of recent) console.log(`  - ${r.company} · ${r.title}`);

  if (apply) {
    let deactivated = 0;
    for (let i = 0; i < rejected.length; i += 500) {
      const updated = await db
        .update(jobListings)
        .set({ active: false })
        .where(
          and(
            inArray(
              jobListings.id,
              rejected.slice(i, i + 500).map((r) => r.id),
            ),
            eq(jobListings.active, true),
          ),
        )
        .returning({ id: jobListings.id });
      deactivated += updated.length;
    }
    console.log(`\ndeactivated ${deactivated} listing(s)`);
  } else {
    console.log(`\n(report only — re-run with --apply to deactivate them)`);
  }
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  await closeDb();
}
