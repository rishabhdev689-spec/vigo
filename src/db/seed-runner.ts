import "dotenv/config";
import { closeDb, getDb } from "./index";

async function main() {
  const db = getDb();
  if (!db) {
    console.error(
      "DATABASE_URL is not set. Copy .env.example to .env, set DATABASE_URL, then run `npm run db:push && npm run db:seed`."
    );
    process.exit(1);
  }

  // Imported after env is loaded so db/index picks up DATABASE_URL from .env.
  const { seedDatabase } = await import("./seed");
  await seedDatabase(db);
  console.log("Seed complete!");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await closeDb();
  });
