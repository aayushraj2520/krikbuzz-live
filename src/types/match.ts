export interface MatchData {
  id: string;
  title: string;
  teamA: string;
  teamB: string;
  battingTeam: string;
  bowlingTeam: string;
  tossText: string | null;
  innings1Score: string | null;
  targetRuns: number | null;
  resultText: string | null;
  status: "upcoming" | "live" | "completed";
  currentInnings: number;
  currentOver: number;
  legalBallsInOver: number;
  totalRuns: number;
  wickets: number;
  lastSeq: number;
  matchStartSeq: number;
  overs: string;
  runRate: number;
  runsNeeded: number | null;
  ballsRemaining: number;
  requiredRunRate: number | null;
}

export interface BallData {
  id: string;
  matchId: string;
  seq: number;
  innings: number;
  over: number;
  ballInOver: number;
  runs: number;
  batRuns: number;
  isExtra: boolean;
  extraType: string | null;
  isLegal: boolean;
  isWicket: boolean;
  wicketType: string | null;
  batsman: string;
  bowler: string;
  commentary: string | null;
  createdAt: string;
}

export interface ChatMessageData {
  id: string;
  matchId: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "fan" | "admin";
}
