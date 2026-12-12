// Create or update the SecondClose tables. Safe to run again.
//   SECONDCLOSE_DATABASE_URL=... npm run secondclose:migrate
import { migrate, openPostgres } from "../../lib/secondclose/db";
import { syncMedia } from "../../lib/secondclose/maintenance";

async function main() {
  const url = (process.env.SECONDCLOSE_DATABASE_URL || "").trim();
  if (!url) throw new Error("Set SECONDCLOSE_DATABASE_URL first.");
  const db = await openPostgres(url);
  try {
    const applied = await migrate(db);
    await syncMedia(db);
    console.log(applied.length ? `Applied: ${applied.join(", ")}` : "Already up to date.");
  } finally {
    await db.close();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : "Migration failed");
  process.exit(1);
});
