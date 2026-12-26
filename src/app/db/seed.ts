import "dotenv/config";
import bcrypt from "bcryptjs";
import { db } from "./index";
import { matches, users } from "./schema";

async function seed() {
  console.log("Seeding Krikbuzz Live database...");

  // 1. Seed always-live 'demo' match
  await db
    .insert(matches)
    .values({
      id: "demo",
      title: "India vs Australia — T20 Live Demo",
      teamA: "IND",
      teamB: "AUS",
      status: "live",
      currentInnings: 1,
      currentOver: 0,
      legalBallsInOver: 0,
      totalRuns: 0,
      wickets: 0,
      lastSeq: 0,
    })
    .onConflictDoNothing();

  // 2. Seed Admin & Fan users (README में test logins के काम आएंगे)
  const adminHash = await bcrypt.hash("Admin@123", 10);
  const fanHash = await bcrypt.hash("Fan@123", 10);

  await db
    .insert(users)
    .values([
      {
        name: "Admin User",
        email: "admin@krikbuzz.live",
        passwordHash: adminHash,
        role: "admin",
      },
      {
        name: "Demo Fan",
        email: "fan@krikbuzz.live",
        passwordHash: fanHash,
        role: "fan",
      },
    ])
    .onConflictDoNothing();

  console.log("Seed completed successfully!");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
