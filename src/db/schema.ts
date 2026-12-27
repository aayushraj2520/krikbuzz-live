import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  uniqueIndex,
  index,
  uuid,
} from "drizzle-orm/pg-core";

// 1. Users (M1: fan and admin roles)
export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["fan", "admin"] })
    .notNull()
    .default("fan"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 2. Matches (Always-live 'demo' match and any other matches)
export const matches = pgTable("matches", {
  id: text("id").primaryKey(), // e.g., 'demo'
  title: text("title").notNull(),
  teamA: text("team_a").notNull(),
  teamB: text("team_b").notNull(),
  battingTeam: text("batting_team").notNull().default("IND"),
  tossText: text("toss_text")
    .notNull()
    .default("IND won the toss and elected to bat"),
  innings1Score: text("innings1_score"), // e.g., "48/2 (5.0)" after innings 1 ends
  targetRuns: integer("target_runs"), // null in innings 1, innings1Runs + 1 in innings 2
  resultText: text("result_text"), // null while live, e.g., "IND won by 12 runs"
  status: text("status", { enum: ["upcoming", "live", "completed"] })
    .notNull()
    .default("live"),
  currentInnings: integer("current_innings").notNull().default(1),
  currentOver: integer("current_over").notNull().default(0),
  legalBallsInOver: integer("legal_balls_in_over").notNull().default(0),
  totalRuns: integer("total_runs").notNull().default(0),
  wickets: integer("wickets").notNull().default(0),
  lastSeq: integer("last_seq").notNull().default(0),
  matchStartSeq: integer("match_start_seq").notNull().default(0), // Marks start of current match loop for accurate stats
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// 3. Balls (M2 & M3: strictly increasing seq per match for replay)
export const balls = pgTable(
  "balls",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull(),
    innings: integer("innings").notNull(),
    over: integer("over").notNull(), // 1-indexed overs: 1, 2, 3...
    ballInOver: integer("ball_in_over").notNull(), // 1 to 6 for legal balls
    runs: integer("runs").notNull().default(0), // total runs on this delivery (bat + extras)
    batRuns: integer("bat_runs").notNull().default(0),
    isExtra: boolean("is_extra").notNull().default(false),
    extraType: text("extra_type"), // 'WD' | 'NB' | 'B' | 'LB' | null
    isLegal: boolean("is_legal").notNull().default(true),
    isWicket: boolean("is_wicket").notNull().default(false),
    wicketType: text("wicket_type"), // 'bowled' | 'caught' | 'lbw' | 'run out' | null
    batsman: text("batsman").notNull(),
    bowler: text("bowler").notNull(),
    commentary: text("commentary"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("balls_match_seq_idx").on(table.matchId, table.seq),
    index("balls_match_innings_over_idx").on(
      table.matchId,
      table.innings,
      table.over,
    ),
  ],
);

// 4. Predictions (M4: 1 prediction per fan per over per match loop, buckets: 0-5, 6-10, 11+)
export const predictions = pgTable(
  "predictions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    matchStartSeq: integer("match_start_seq").notNull().default(0),
    innings: integer("innings").notNull(),
    over: integer("over").notNull(),
    bucket: text("bucket", { enum: ["0-5", "6-10", "11+"] }).notNull(),
    pointsAwarded: integer("points_awarded"), // null until over finishes; then 10, 3, or 0
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("predictions_unique_fan_over_idx").on(
      table.matchId,
      table.userId,
      table.matchStartSeq,
      table.innings,
      table.over,
    ),
  ],
);

// 5. Chat Messages (M5: realtime fan chat)
export const chatMessages = pgTable(
  "chat_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    userName: text("user_name").notNull(),
    text: text("text").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("chat_match_created_idx").on(table.matchId, table.createdAt),
  ],
);