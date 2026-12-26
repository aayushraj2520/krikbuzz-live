import "dotenv/config";
import { groq } from "@ai-sdk/groq";
import { generateText } from "ai";

async function testGroqModel() {
  if (!process.env.GROQ_API_KEY) {
    console.error("ERROR: GROQ_API_KEY is missing in .env");
    process.exit(1);
  }

  console.log("Testing openai/gpt-oss-20b via Vercel AI SDK...\n");

  // 1. Test quick cricket commentary generation
  const start1 = Date.now();
  const commentary = await generateText({
    model: groq("openai/gpt-oss-20b"),
    temperature: 0.4,
    maxOutputTokens: 256,
    providerOptions: {
      groq: { reasoningEffort: "low" },
    },
    prompt:
      "Write 1 short cricket commentary line: V. Kohli hits J. Bumrah for 6 runs over long-on.",
  });
  console.log(`1) Commentary (${Date.now() - start1}ms):`);
  console.log("   ", commentary.text.trim(), "\n");

  // 2. Test Hinglish abuse moderation
  const start2 = Date.now();
  const moderation = await generateText({
    model: groq("openai/gpt-oss-20b"),
    temperature: 0,
    maxOutputTokens: 256,
    providerOptions: {
      groq: { reasoningEffort: "low" },
    },
    system:
      "Reply with ONLY one word: 'BLOCK' if the message is abusive in English or Hinglish, otherwise 'ALLOW'.",
    prompt: 'Message: "tu bilkul ghatiya insaan hai, mar ja saale"',
  });
  console.log(`2) Moderation (${Date.now() - start2}ms):`);
  console.log("   ", moderation.text.trim());
}

testGroqModel().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
