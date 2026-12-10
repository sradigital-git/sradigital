// Supabase Edge Function: sra-gemini
// Keeps the Gemini API key on the server so it never appears in the website's source.
//
// Deploy (one time):
//   supabase secrets set GEMINI_API_KEY=your_key_here
//   supabase functions deploy sra-gemini --no-verify-jwt
//
// The website sends { prompt } and gets back { text }.

const MODEL = Deno.env.get("GEMINI_MODEL") ?? "gemini-3.6-flash";
const KEY = Deno.env.get("GEMINI_API_KEY");

const SYSTEM =
  "You write short, honest copy for a personal portfolio website. Use only facts the person gave you and never invent employers, numbers, awards, grades or links. Write in the first person, in simple, warm, professional English (use another language only if the facts are written in it). If the item already has a draft, improve it instead of ignoring it. Reply with the final text only: no quotes, headings, markdown, bullet points or emojis. Refuse nothing silently: if the request is not portfolio copy, reply with an empty string.";

const SYSTEM_JSON =
  "You help fill in a personal portfolio website. Reply with one valid JSON object only, no markdown. Write in the first person in simple, warm, professional English. Never invent employers, awards, grades, numbers or links. Keep every value the person already gave.";

// Add your live domain(s) here to stop other websites from calling this function from a browser.
const ALLOWED_ORIGINS: string[] = []; // e.g. ["https://sradigital.com"]

const cors = (origin: string | null) => ({
  "Access-Control-Allow-Origin":
    ALLOWED_ORIGINS.length === 0 ? "*" : (origin && ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0]),
  "Access-Control-Allow-Headers": "content-type, authorization, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
});

Deno.serve(async (req) => {
  const headers = cors(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "POST only" }), { status: 405, headers });
  if (!KEY) return new Response(JSON.stringify({ error: "GEMINI_API_KEY is not set" }), { status: 500, headers });

  let prompt = "", image = "", wantJson = false;
  try {
    const body = await req.json();
    prompt = String(body.prompt ?? "");
    image = String(body.image ?? "").slice(0, 2_000_000); // optional picture as a data URL
    wantJson = body.json === true;
  } catch { /* fall through */ }
  const img = /^data:(image\/[\w+.-]+);base64,(.+)$/.exec(image);
  prompt = prompt.trim().slice(0, 6000);
  if (!prompt) return new Response(JSON.stringify({ error: "Missing prompt" }), { status: 400, headers });

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: wantJson ? SYSTEM_JSON : SYSTEM }] },
      contents: [{ role: "user", parts: [{ text: prompt }, ...(img ? [{ inlineData: { mimeType: img[1], data: img[2] } }] : [])] }],
      // Low thinking: faster replies, and thinking does not eat up the space for the text.
      generationConfig: { maxOutputTokens: 2048, thinkingConfig: { thinkingLevel: "low" }, ...(wantJson ? { responseMimeType: "application/json" } : {}) },
    }),
  });
  if (!res.ok) {
    console.error("Gemini error", res.status, await res.text());
    return new Response(JSON.stringify({ error: "Gemini request failed" }), { status: 502, headers });
  }
  const data = await res.json();
  const text = (data.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("").trim();
  return new Response(JSON.stringify({ text }), { headers });
});
