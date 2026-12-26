import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL!;

// Supabase Transaction Pooler के लिए prepare: false ज़रूरी है
const client = postgres(connectionString, { prepare: false });

export const db = drizzle(client, { schema });
