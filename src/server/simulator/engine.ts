import { and, eq, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { balls, matches } from "@/db/schema";
import {
  generateBallCommentaryAsync,
  generateInningsSummaryAsync,
} from "../ai/commentary";
import { enrichMatch } from "../utils/matchEnricher";
import { scoreOverPredictions } from "../utils/predictions";
import { MAX_OVERS_PER_INNINGS, formatOvers } from "../utils/scorecard";
import { wsHub } from "../ws/hub";

const SQUADS: Record<string, { batters: string[]; bowlers: string[] }> = {
  IND: {
    batters: [
      "R. Sharma",
      "V. Kohli",
      "S. Yadav",
      "R. Pant",
      "H. Pandya",
      "R. Jadeja",
      "A. Patel",
      "K. Yadav",
      "J. Bumrah",
      "M. Siraj",
      "A. Singh",
    ],
    bowlers: ["J. Bumrah", "M. Siraj", "A. Singh", "H. Pandya", "K. Yadav"],
  },
  AUS: {
    batters: [
      "T. Head",
      "D. Warner",
      "M. Marsh",
      "G. Maxwell",
      "M. Stoinis",
      "T. David",
      "M. Wade",
      "P. Cummins",
      "M. Starc",
      "A. Zampa",
      "J. Hazlewood",
    ],
    bowlers: [
      "P. Cummins",
      "M. Starc",
      "J. Hazlewood",
      "A. Zampa",
      "M. Stoinis",
    ],
  },
};

const WICKET_TYPES = ["caught", "bowled", "lbw", "run out"] as const;
const BALL_RETENTION_WINDOW = 400;

export function generateDeliveryOutcome() {
  const roll = Math.random();

  if (roll < 0.28) {
    return {
      runs: 0,
      batRuns: 0,
      isExtra: false,
      extraType: null,
      isLegal: true,
      isWicket: false,
      wicketType: null,
    };
  }
  if (roll < 0.62) {
    return {
      runs: 1,
      batRuns: 1,
      isExtra: false,
      extraType: null,
      isLegal: true,
      isWicket: false,
      wicketType: null,
    };
  }
  if (roll < 0.74) {
    return {
      runs: 2,
      batRuns: 2,
      isExtra: false,
      extraType: null,
      isLegal: true,
      isWicket: false,
      wicketType: null,
    };
  }
  if (roll < 0.85) {
    return {
      runs: 4,
      batRuns: 4,
      isExtra: false,
      extraType: null,
      isLegal: true,
      isWicket: false,
      wicketType: null,
    };
  }
  if (roll < 0.91) {
    return {
      runs: 6,
      batRuns: 6,
      isExtra: false,
      extraType: null,
      isLegal: true,
      isWicket: false,
      wicketType: null,
    };
  }
  if (roll < 0.95) {
    const wicketType =
      WICKET_TYPES[Math.floor(Math.random() * WICKET_TYPES.length)];
    return {
      runs: 0,
      batRuns: 0,
      isExtra: false,
      extraType: null,
      isLegal: true,
      isWicket: true,
      wicketType,
    };
  }
  if (roll < 0.98) {
    return {
      runs: 1,
      batRuns: 0,
      isExtra: true,
      extraType: "WD",
      isLegal: false,
      isWicket: false,
      wicketType: null,
    };
  }
  return {
    runs: 1,
    batRuns: 0,
    isExtra: true,
    extraType: "NB",
    isLegal: false,
    isWicket: false,
    wicketType: null,
  };
}

/**
 * Bowl one delivery inside an atomic PostgreSQL transaction (`FOR UPDATE` row lock)
 * so concurrent ticks, admin triggers, or multi-instance writers can never collide
 * on `(match_id, seq)` or leave `matches.lastSeq` out of sync with `balls`.
 */
export async function bowlNextBall(matchId: string) {
  const txResult = await db.transaction(async (tx) => {
    const [match] = await tx
      .select()
      .from(matches)
      .where(eq(matches.id, matchId))
      .for("update")
      .limit(1);

    if (!match) {
      throw new Error(`Match ${matchId} not found`);
    }

    const [seqRow] = await tx
      .select({ maxSeq: sql<number>`coalesce(max(${balls.seq}), 0)::int` })
      .from(balls)
      .where(eq(balls.matchId, matchId));

    const currentHighSeq = Math.max(match.lastSeq, seqRow?.maxSeq ?? 0);
    let activeMatch = match;
    let shouldClearSummary = false;

    if (match.status === "completed") {
      const teamABatsFirst = Math.random() < 0.5;
      const battingTeam = teamABatsFirst ? match.teamA : match.teamB;
      const tossText = `${battingTeam} won the toss and elected to bat`;
      shouldClearSummary = true;

      // Prune older ball history beyond the retention window so the demo loop stays bounded
      const pruneCutoff = currentHighSeq - BALL_RETENTION_WINDOW;
      if (pruneCutoff > 0) {
        await tx
          .delete(balls)
          .where(and(eq(balls.matchId, matchId), lt(balls.seq, pruneCutoff)));
      }

      const [resetMatch] = await tx
        .update(matches)
        .set({
          status: "live",
          battingTeam,
          tossText,
          innings1Score: null,
          targetRuns: null,
          resultText: null,
          currentInnings: 1,
          currentOver: 0,
          legalBallsInOver: 0,
          totalRuns: 0,
          wickets: 0,
          lastSeq: currentHighSeq,
          matchStartSeq: currentHighSeq,
        })
        .where(eq(matches.id, matchId))
        .returning();

      activeMatch = resetMatch;
    }

    const bowlingTeam =
      activeMatch.battingTeam === activeMatch.teamA
        ? activeMatch.teamB
        : activeMatch.teamA;

    const battingSquad = SQUADS[activeMatch.battingTeam] ?? SQUADS.IND;
    const bowlingSquad = SQUADS[bowlingTeam] ?? SQUADS.AUS;

    const outcome = generateDeliveryOutcome();
    const nextSeq = currentHighSeq + 1;

    const ballOver = activeMatch.currentOver + 1;
    const nextLegalBalls = outcome.isLegal
      ? activeMatch.legalBallsInOver + 1
      : activeMatch.legalBallsInOver;

    const strikerIndex = Math.min(
      activeMatch.wickets + (nextLegalBalls % 2),
      battingSquad.batters.length - 1,
    );
    const batsman = battingSquad.batters[strikerIndex];
    const bowler =
      bowlingSquad.bowlers[activeMatch.currentOver % bowlingSquad.bowlers.length];

    const [newBall] = await tx
      .insert(balls)
      .values({
        matchId,
        seq: nextSeq,
        innings: activeMatch.currentInnings,
        over: ballOver,
        ballInOver: outcome.isLegal
          ? nextLegalBalls
          : Math.max(1, nextLegalBalls),
        runs: outcome.runs,
        batRuns: outcome.batRuns,
        isExtra: outcome.isExtra,
        extraType: outcome.extraType,
        isLegal: outcome.isLegal,
        isWicket: outcome.isWicket,
        wicketType: outcome.wicketType,
        batsman,
        bowler,
        commentary: null,
      })
      .returning();

    let totalRuns = activeMatch.totalRuns + outcome.runs;
    let wickets = activeMatch.wickets + (outcome.isWicket ? 1 : 0);
    let currentOver = activeMatch.currentOver;
    let legalBallsInOver = nextLegalBalls;

    const overCompleted = legalBallsInOver >= 6;
    if (overCompleted) {
      currentOver += 1;
      legalBallsInOver = 0;
    }

    let currentInnings = activeMatch.currentInnings;
    let battingTeam = activeMatch.battingTeam;
    let innings1Score = activeMatch.innings1Score;
    let targetRuns = activeMatch.targetRuns;
    let resultText = activeMatch.resultText;
    let status: "upcoming" | "live" | "completed" = "live";

    const inningsEnded = currentOver >= MAX_OVERS_PER_INNINGS || wickets >= 10;
    let matchCompleted = false;

    if (currentInnings === 1 && inningsEnded) {
      innings1Score = `${battingTeam} ${totalRuns}/${wickets} (${formatOvers(currentOver, legalBallsInOver)})`;
      targetRuns = totalRuns + 1;
      currentInnings = 2;
      battingTeam = bowlingTeam;
      totalRuns = 0;
      wickets = 0;
      currentOver = 0;
      legalBallsInOver = 0;
    } else if (currentInnings === 2) {
      const chaseComplete = targetRuns !== null && totalRuns >= targetRuns;

      if (chaseComplete) {
        status = "completed";
        matchCompleted = true;
        const wicketsLeft = 10 - wickets;
        resultText = `${battingTeam} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? "" : "s"}`;
      } else if (inningsEnded) {
        status = "completed";
        matchCompleted = true;
        const target = targetRuns ?? totalRuns + 1;
        if (totalRuns === target - 1) {
          resultText = "Match Tied";
        } else {
          const margin = target - 1 - totalRuns;
          resultText = `${bowlingTeam} won by ${margin} run${margin === 1 ? "" : "s"}`;
        }
      }
    }

    const [updatedMatch] = await tx
      .update(matches)
      .set({
        status,
        battingTeam,
        innings1Score,
        targetRuns,
        resultText,
        currentInnings,
        currentOver,
        legalBallsInOver,
        totalRuns,
        wickets,
        lastSeq: nextSeq,
      })
      .where(eq(matches.id, matchId))
      .returning();

    return {
      newBall,
      updatedMatch,
      completedInnings: activeMatch.currentInnings,
      matchStartSeq: activeMatch.matchStartSeq,
      ballOver,
      overCompleted,
      inningsEnded,
      matchCompleted,
      shouldClearSummary,
      nextBattingTeam: battingTeam,
      innings1Score,
      targetRuns,
    };
  });

  if (txResult.shouldClearSummary) {
    wsHub.clearMatchSummary(matchId, txResult.matchStartSeq);
  }

  const enrichedMatch = enrichMatch(txResult.updatedMatch);

  wsHub.broadcastBall(matchId, txResult.newBall.seq, {
    ball: txResult.newBall,
    match: enrichedMatch,
  });

  const scoreContext = `${enrichedMatch.battingTeam} ${enrichedMatch.totalRuns}/${enrichedMatch.wickets} (${enrichedMatch.overs} ov)`;
  void generateBallCommentaryAsync(txResult.newBall, scoreContext);

  if (
    (txResult.completedInnings === 1 && txResult.inningsEnded) ||
    txResult.matchCompleted
  ) {
    const summaryContext = txResult.matchCompleted
      ? `Match Completed: ${enrichedMatch.title}. Innings 1: ${enrichedMatch.innings1Score}. Result: ${enrichedMatch.resultText}.`
      : `Innings 1 Completed: ${txResult.innings1Score}. Target for ${txResult.nextBattingTeam}: ${txResult.targetRuns} runs in 5 overs.`;
    void generateInningsSummaryAsync(
      matchId,
      txResult.completedInnings,
      summaryContext,
      txResult.matchStartSeq,
    );
  }

  if (
    txResult.overCompleted ||
    txResult.inningsEnded ||
    txResult.matchCompleted
  ) {
    await scoreOverPredictions(
      matchId,
      txResult.completedInnings,
      txResult.ballOver,
      txResult.matchStartSeq,
    );

    wsHub.broadcastEvent(matchId, {
      type: "leaderboard",
      innings: txResult.completedInnings,
      over: txResult.ballOver,
    });
  }

  return { ball: txResult.newBall, match: enrichedMatch };
}

let simulatorTimer: NodeJS.Timeout | null = null;
let isTickRunning = false;

export async function startDemoSimulator() {
  if (simulatorTimer) return;

  if (process.env.ENABLE_SIMULATOR === "false") {
    console.log("Demo simulator disabled via ENABLE_SIMULATOR=false.");
    return;
  }

  // Startup sync so matches.lastSeq matches max(balls.seq) before the first tick
  try {
    const [row] = await db
      .select({ maxSeq: sql<number>`coalesce(max(${balls.seq}), 0)::int` })
      .from(balls)
      .where(eq(balls.matchId, "demo"));

    if (row && row.maxSeq > 0) {
      await db
        .update(matches)
        .set({ lastSeq: row.maxSeq })
        .where(eq(matches.id, "demo"));
    }
  } catch (err) {
    console.error("Failed to sync demo lastSeq:", err);
  }

  console.log("Starting always-live 'demo' match simulator (every 3s)...");

  simulatorTimer = setInterval(async () => {
    if (isTickRunning) return;
    isTickRunning = true;

    try {
      await bowlNextBall("demo");
    } catch (err) {
      console.error("Demo simulator tick error:", err);
    } finally {
      isTickRunning = false;
    }
  }, 3000);
}
