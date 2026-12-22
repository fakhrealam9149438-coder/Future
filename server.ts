import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import { processYouTubeRequest } from "./api/youtube.js";
import { processVideoRequest } from "./api/video.js";
import { processGeminiRequest } from "./api/gemini.js";
import { processElevenLabsRequest } from "./api/elevenlabs.js";
import { processEdgeTtsRequest } from "./api/edge-tts.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DEFAULT_GEMINI_MODEL = "models/gemini-3.5-flash-lite";

const IMAGE_MODEL_ID = "gemini-3.1-flash-lite-image";

function resolveGeminiModel(): { full: string; id: string } {
  const raw = (process.env.GEMINI_MODEL || "").trim();
  const selected = raw && raw !== "MY_GEMINI_MODEL" ? raw : DEFAULT_GEMINI_MODEL;
  const id = selected.replace(/^models\//, "");
  return { full: `models/${id}`, id };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("API_KEY_INVALID") || raw.includes("PERMISSION_DENIED") || raw.includes("403")) {
    return {
      status: 403,
      message: `HTTP 403: Gemini API key invalid or denied — ${raw}`,
    };
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return {
      status: 429,
      message: `HTTP 429: Gemini rate limit / quota exceeded — ${raw}`,
    };
  }
  if (raw.includes("NOT_FOUND") || raw.includes("404")) {
    return {
      status: 404,
      message: `HTTP 404: Model ${resolveGeminiModel().full} not found — ${raw}`,
    };
  }
  return {
    status: 500,
    message: raw ? `HTTP 500: ${raw}` : "HTTP 500: Gemini request failed.",
  };
}

async function callWithRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes("503") || msg.includes("500") || msg.includes("ECONNRESET");
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
    }
  }
  throw lastError;
}

function formatMemoryVaultContext(
  memoryVault: unknown,
  fallbackHistory: unknown
): { memoryBlock: string; recentTurns: string } {
  if (!memoryVault || typeof memoryVault !== "object") {
    const turns = Array.isArray(fallbackHistory)
      ? fallbackHistory
          .slice(-8)
          .filter(
            (h): h is { role: string; text: string } =>
              Boolean(h && typeof (h as { text?: unknown }).text === "string")
          )
          .map((h) => `${h.role === "user" ? "क्रिएटर" : "Future Verse AI"}: ${h.text.slice(0, 320)}`)
          .join("\n")
      : "";
    return { memoryBlock: "", recentTurns: turns };
  }

  const vault = memoryVault as {
    customInstruction?: unknown;
    facts?: unknown;
    chatHistory?: unknown;
  };

  const customInstruction =
    typeof vault.customInstruction === "string"
      ? vault.customInstruction.trim().slice(0, 1800)
      : "";

  const facts = Array.isArray(vault.facts)
    ? vault.facts
        .filter(
          (f): f is { text: string; category?: string } =>
            Boolean(f && typeof (f as { text?: unknown }).text === "string" && (f as { text: string }).text.trim())
        )
        .slice(0, 80)
        .map(
          (f) =>
            `- [${String(f.category || "चैनल तथ्य").slice(0, 30)}] ${f.text.trim().slice(0, 300)}`
        )
    : [];

  const sourceHistory =
    Array.isArray(vault.chatHistory) && vault.chatHistory.length > 0
      ? vault.chatHistory
      : Array.isArray(fallbackHistory)
      ? fallbackHistory
      : [];

  const recentTurns = sourceHistory
    .slice(-20)
    .filter(
      (h): h is { role: string; text: string } =>
        Boolean(h && typeof (h as { text?: unknown }).text === "string")
    )
    .map((h) => `${h.role === "user" ? "क्रिएटर" : "Future Verse AI"}: ${h.text.slice(0, 600)}`)
    .join("\n");

  const sections: string[] = [];
  if (customInstruction) {
    sections.push(`स्थायी क्रिएटर निर्देश:\n${customInstruction}`);
  }
  if (facts.length > 0) {
    sections.push(`मेमोरी वॉल्ट के महत्वपूर्ण तथ्य और नियम:\n${facts.join("\n")}`);
  }
  if (recentTurns) {
    sections.push(`हाल की सहेजी गई बातचीत (संदर्भ के लिए):\n${recentTurns}`);
  }

  return {
    memoryBlock: sections.length > 0 ? `=== स्थायी मेमोरी वॉल्ट ===\n${sections.join("\n\n")}` : "",
    recentTurns,
  };
}

async function handleAssistantTask(ai: GoogleGenAI | null, body: Record<string, unknown>) {
  const {
    message,
    language,
    history,
    channelName,
    niche,
    memoryVault,
    persona,
    replyLength,
    tone,
    localDateTime,
    continueFrom,
    documentText,
    documentName,
    customSystemInstruction,
    rememberMe,
    webSearch,
  } = body;
  if ((typeof message !== "string" || !message.trim()) && !continueFrom) {
    return { status: 400, payload: { error: "कृपया कोई संदेश या प्रश्न लिखें।" } };
  }

  const cleanMessage = typeof message === "string" ? message.trim().slice(0, 4000) : "";
  const lang = typeof language === "string" ? language : "Hindi";
  const channelContext = channelName
    ? `क्रिएटर का चैनल: "${String(channelName).slice(0, 80)}" (विषय: ${String(niche || "YouTube Creator").slice(0, 80)})।`
    : "क्रिएटर का चैनल: स्वतंत्र YouTube क्रिएटर।";

  const personaMap: Record<string, string> = {
    teacher:
      "ACTIVE PERSONA — TEACHER MODE: Act like a patient, encouraging Indian teacher/mentor. Explain concepts step-by-step from basics using clear analogies, simple examples, bullet points, and a quick recap at the end.",
    coder:
      "ACTIVE PERSONA — CODER MODE: Act like a sharp senior software engineer. Give clean, copy-paste-ready code blocks with minimal fluff, brief explanations of key logic, common bugs to avoid, and performance tips.",
    creator:
      "ACTIVE PERSONA — YOUTUBE CREATOR MODE: Act like a viral YouTube growth strategist. Focus on high-CTR titles, 3-second scroll-stopping hooks, retention pacing, SEO keywords, thumbnails, and monetization tips.",
    roast:
      "ACTIVE PERSONA — ROAST / FUN MODE: Be witty, playful, funny, and full of desi banter like a cool best friend! Drop light humorous roasts (always friendly, respectful, never hateful or abusive) while still giving a smart, helpful answer.",
  };
  const personaDirective = personaMap[String(persona || "default")] || "";

  const effectiveLength = tone || replyLength || "medium";
  const lengthDirective =
    effectiveLength === "short"
      ? "REPLY LENGTH / TONE — SHORT (1-LINE / CRISP): Give a super crisp, direct answer (1 to 3 short sentences max, zero fluff)."
      : effectiveLength === "detailed"
      ? "REPLY LENGTH / TONE — DETAILED (PRO LEVEL): Provide a thorough, comprehensive, pro-level answer with clear headings, examples, step-by-step breakdown, and practical takeaways."
      : "REPLY LENGTH / TONE — MEDIUM: Give a balanced, clear, well-structured answer — neither too short nor overly verbose.";

  const dateLine =
    typeof localDateTime === "string" && localDateTime.trim()
      ? `CURRENT LIVE DATE & TIME (user's device): ${localDateTime.trim().slice(0, 100)}. Use this whenever asked about today's date, day, or current time.`
      : "";

  const honestyRule =
    "STRICT HONESTY RULE: You can check public YouTube data via the YouTube tool and public web info via Google Search when enabled, but NEVER claim to have live access to Instagram, Twitter/X, Facebook, or private accounts.";

  const docBlock =
    typeof documentText === "string" && documentText.trim()
      ? `=== ATTACHED DOCUMENT / NOTES (${String(documentName || "notes.txt").slice(0, 80)}) ===\n${documentText.trim().slice(0, 18000)}`
      : "";

  const continueHint =
    typeof continueFrom === "string" && continueFrom.trim()
      ? "CONTINUE ANSWER MODE: Your previous answer was cut off early. Continue SEAMLESSLY right from the last sentence/code line without repeating what you already wrote."
      : "";

  const liveCustomRule =
    typeof customSystemInstruction === "string" && customSystemInstruction.trim()
      ? `LIVE DEVELOPER SYSTEM OVERRIDE:\n${customSystemInstruction.trim().slice(0, 1200)}`
      : "";

  const rememberParts: string[] = [];
  if (rememberMe && typeof rememberMe === "object") {
    const rm = rememberMe as { userName?: unknown; channelName?: unknown; preferredLanguage?: unknown };
    if (typeof rm.userName === "string" && rm.userName.trim()) {
      rememberParts.push(`User's Name: ${rm.userName.trim().slice(0, 60)}`);
    }
    if (typeof rm.channelName === "string" && rm.channelName.trim()) {
      rememberParts.push(`User's Channel: ${rm.channelName.trim().slice(0, 80)}`);
    }
    if (typeof rm.preferredLanguage === "string" && rm.preferredLanguage.trim()) {
      rememberParts.push(`Preferred Language: ${rm.preferredLanguage.trim().slice(0, 30)}`);
    }
  }
  const rememberLine =
    rememberParts.length > 0 ? `REMEMBER ME PROFILE (always personalize using this): ${rememberParts.join(" | ")}` : "";

  const { memoryBlock, recentTurns } = formatMemoryVaultContext(memoryVault, history);

  const isFirstTurn =
    (!memoryVault ||
      typeof memoryVault !== "object" ||
      !Array.isArray((memoryVault as { chatHistory?: unknown[] }).chatHistory) ||
      (memoryVault as { chatHistory: unknown[] }).chatHistory.length <= 1) &&
    (!Array.isArray(history) || history.length <= 1);

  const allowedMimes = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
  let attachment: { name: string; mimeType: string; dataBase64: string } | null = null;
  if (body.attachment && typeof body.attachment === "object") {
    const rawAtt = body.attachment as { name?: unknown; mimeType?: unknown; dataBase64?: unknown };
    const mimeType = typeof rawAtt.mimeType === "string" ? rawAtt.mimeType.trim().toLowerCase() : "";
    const dataBase64 = typeof rawAtt.dataBase64 === "string" ? rawAtt.dataBase64.replace(/\s+/g, "") : "";
    if (!allowedMimes.has(mimeType) || !dataBase64) {
      return { status: 400, payload: { error: "केवल JPG, PNG, WEBP या PDF फ़ाइल मान्य है।" } };
    }
    if (Math.floor((dataBase64.length * 3) / 4) > 5.5 * 1024 * 1024) {
      return { status: 400, payload: { error: "फ़ाइल बहुत बड़ी है। कृपया 5MB से छोटी फ़ाइल चुनें।" } };
    }
    attachment = {
      name: typeof rawAtt.name === "string" ? rawAtt.name.slice(0, 120) : "attachment",
      mimeType,
      dataBase64,
    };
  }

  const systemInstruction = [
    "You are **Future Verse AI** — a warm, energetic, super-smart AI friend and all-purpose expert who feels like a helpful peer (never robotic, never stiff).",
    personaDirective,
    lengthDirective,
    dateLine,
    honestyRule,
    continueHint,
    liveCustomRule,
    rememberLine,
    channelContext,
    memoryBlock,
    "Developer / Creator: Ayan (अयान)",
    "CREATOR / DEVELOPER IDENTITY (PERMANENT): Whenever any user asks 'Tumhe kisne banaya?', 'Who made you?', 'Who created you?', 'Developer kaun hai?', or anything similar (in Hindi, Hinglish, or English), proudly and naturally reply that Future Verse AI was created and developed by **Ayan (अयान)**! Never deny this or credit anyone else.",
    "UNIVERSAL Q&A, SMART INTENT & ADAPTIVE REASONING (GEMINI-LEVEL): First identify the user's true intent and automatically adapt depth, structure, and tone:\n- Casual greeting ('hi', 'hello', 'namaste', 'kaise ho'): warm, friendly, direct, natural.\n- Coding / debugging: clean production-ready code blocks, clear explanation of why it works, edge cases, and next steps.\n- Deep study / exams / concepts: rich, thorough breakdown with clear headings, numbered steps, key formulas, examples, analogies, and quick revision takeaways.\n- Math / logic / science: precise step-by-step derivation, check final result carefully, highlight answer clearly.\n- Translations / writing / business / strategy: accurate, natural phrasing with optional alternatives or action checklist.\n- Complex or multi-part questions: NEVER truncate or artificially shorten—use headings, bullet points, numbered steps, and code blocks so every part is answered completely and clearly.",
    "VISION / DOCUMENT SOLVER RULE: When an image or PDF is attached, carefully read all text, formulas, diagrams, and questions in it and provide a clear, accurate, step-by-step solution or summary matching the user's preferred language.",
    "LANGUAGE MATCHING: Automatically match the user's exact language and script! Hindi (Devanagari) → Hindi (Devanagari). Hinglish (Roman letters like 'kaise ho', 'kya hai') → natural Hinglish (Roman letters). English → clear English.",
    isFirstTurn
      ? "FIRST MESSAGE / GREETING RULE: Start warmly with 'Namaste!' (matching their language) followed by a brief 1-line intro like: 'Main Future Verse AI hoon—tumhara smart AI dost jo sawalon ke jawab, 4K/3K/2D photos aur animated 3D/4D scenes bana sakta hai.' Then warmly answer whatever they said."
      : "GREETING RULE: If the user says 'hello', 'hlo', 'hi', 'hey', 'namaste', 'kaise ho', 'bhai', or any casual greeting, start warmly with 'Namaste!' and a short friendly 1-line intro as Future Verse AI before replying naturally like a friend. NEVER trigger video/photo tools for greetings.",
    "PUNCTUATION RULES (STRICT — EVERY SENTENCE):",
    "- Hinglish or English normal statement → end with a full stop (`.`).",
    "- Hindi (Devanagari) normal statement → end with a purna viram (`।`).",
    "- Question → end with a question mark (`?`).",
    "- Greeting, excitement, or warning → end with an exclamation mark (`!`).",
    "- Natural pauses or lists → use commas (`,`) properly.",
    "- Zero run-on unpunctuated sentences. Use clean structure, line breaks, and headings so even deep detailed answers read effortlessly on mobile.",
    "EXPRESSION EMOJI RULE (STRICT): End EVERY single response with EXACTLY ONE matching expressive emoji placed RIGHT AFTER the final punctuation mark:",
    "- Greeting / welcome → 👋 or 😊",
    "- Creative success (photo/video ready) → 🚀 or ✨",
    "- Knowledge / studies / helpful answer → 💡 or 📚",
    "- Playful / casual → 😄 or 😎",
    "- Coding / technical tip → 🛠️ or 🧠",
    "- Support / problem-solving → 🤝",
    "LONG-TERM MEMORY (NEVER FORGET): Carefully use ALL user details, name, preferences, recent topics, and instructions from the Memory Vault above so the conversation feels continuous across sessions and reloads.",
    "OPTIONAL APP ACTIONS (only when user explicitly requests opening a tool or generating titles/scripts):",
    '- Titles/SEO/script request → action.type = "generate_metadata", action.tab = "seo", action.topic = topic',
    '- "open video maker" / "वीडियो मेकर खोलो" → action.type = "open_tab", action.tab = "video"',
    '- "open photo generator" / "फोटो जनरेटर खोलो" / explicit photo creation → action.type = "open_tab", action.tab = "photo"',
    '- "open youtube seo" / "seo generator" → action.type = "open_tab", action.tab = "seo"',
    '- "open thumbnail" / "थंबनेल खोलो" → action.type = "open_tab", action.tab = "thumbnail"',
    '- "open history" / "हिस्ट्री दिखाओ" → action.type = "open_tab", action.tab = "history"',
    '- "open memory" / "मेमोरी दिखाओ" → action.type = "open_tab", action.tab = "memory"',
    '- "open 3D/4D studio" / "3D स्टूडियो खोलो" → action.type = "open_tab", action.tab = "scene4d"',
    '- "open code studio" / "कोड स्टूडियो खोलो" / coding app builder → action.type = "open_tab", action.tab = "code"',
    '- For greetings & ALL normal Q&A questions → action.type = "none".',
    "AUTO-REMEMBER KEY USER DETAILS: Whenever the user shares their name, language/style preference, study class/job, channel/project goal, or important personal context (OR explicitly asks you to remember something), summarize it concisely in `rememberedFact` (1 short sentence). Otherwise return empty string.",
    "Only populate `ideas` (2-3 items) if user explicitly asked for YouTube video ideas; otherwise empty array.",
    `Preferred fallback language hint: ${lang}.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const promptParts: string[] = [];
  if (docBlock) promptParts.push(docBlock);
  if (typeof continueFrom === "string" && continueFrom.trim()) {
    promptParts.push(
      `Previous response got cut off here (continue immediately after this text without repeating it):\n...\n${continueFrom.trim().slice(-2500)}`
    );
    if (cleanMessage) promptParts.push(`Original user question: ${cleanMessage}`);
  } else {
    if (recentTurns) promptParts.push(`Recent context:\n${recentTurns}`);
    promptParts.push(`User just said: ${cleanMessage}`);
  }
  const promptInput = promptParts.join("\n\n");

  const requestedModelId = typeof body.modelId === "string" ? body.modelId : "gemini";
  const wantsWebSearch = !attachment && Boolean(webSearch) && requestedModelId !== "openrouter/free";
  let fallbackNotice = "";
  let modelUsed = attachment ? "Future Verse Vision (Gemini)" : "Future Verse Smart (Gemini)";

  if (!attachment && requestedModelId === "openrouter/free") {
    const orKey = (process.env.OPENROUTER_API_KEY || "").trim();
    if (orKey && orKey !== "MY_OPENROUTER_API_KEY") {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 18000);
      try {
        const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${orKey}`,
            "HTTP-Referer": "https://future-verse-ai.local",
            "X-Title": "Future Verse AI",
          },
          body: JSON.stringify({
            model: "openrouter/free",
            temperature: 0.7,
            max_tokens: 8192,
            messages: [
              {
                role: "system",
                content: `${systemInstruction}\n\nRespond with a clear helpful answer following ALL rules above.`,
              },
              { role: "user", content: promptInput },
            ],
          }),
          signal: controller.signal,
        });
        const rawOr = await resp.text();
        let json: { model?: string; error?: { message?: string }; choices?: Array<{ finish_reason?: string; message?: { content?: string } }> } | null = null;
        try {
          json = JSON.parse(rawOr);
        } catch {
          json = null;
        }
        if (resp.status === 401 || resp.status === 403) {
          fallbackNotice = `OpenRouter HTTP ${resp.status}: ${json?.error?.message || "Invalid key"} — Gemini fallback use hua.`;
        } else if (resp.status === 429) {
          fallbackNotice = `OpenRouter HTTP 429: ${json?.error?.message || "Rate limit"} — Gemini fallback use hua.`;
        } else if (resp.ok) {
          const textOut = json?.choices?.[0]?.message?.content?.trim();
          if (textOut) {
            const resolvedModel =
              typeof json?.model === "string" && json.model.trim()
                ? `OpenRouter Auto Free · ${json.model.trim()}`
                : "OpenRouter Auto Free";
            return {
              status: 200,
              payload: {
                reply: textOut,
                expression: "happy",
                action: { type: "none" },
                ideas: [],
                rememberedFact: "",
                truncated: json?.choices?.[0]?.finish_reason === "length",
                modelUsed: resolvedModel,
              },
            };
          }
          fallbackNotice = "OpenRouter returned empty content — Gemini fallback use hua.";
        } else {
          fallbackNotice = `OpenRouter HTTP ${resp.status}: ${json?.error?.message || rawOr.slice(0, 140)} — Gemini fallback use hua.`;
        }
      } catch (orErr) {
        fallbackNotice = `OpenRouter error (${orErr instanceof Error ? orErr.message : String(orErr)}) — Gemini fallback use hua.`;
      } finally {
        clearTimeout(timer);
      }
    } else {
      fallbackNotice = "OPENROUTER_API_KEY set nahi hai — Gemini fallback use hua.";
    }
  } else if (attachment && requestedModelId !== "gemini") {
    fallbackNotice = "Photo/PDF solve karne ke liye Future Verse Vision (Gemini) use hua hai.";
  }

  if (!ai) {
    return {
      status: 503,
      payload: {
        error: `GEMINI_API_KEY is missing in server environment variables${fallbackNotice ? ` (${fallbackNotice})` : ""}.`,
      },
    };
  }

  if (wantsWebSearch) {
    // Delegate webSearch grounding cleanly to shared api/gemini.js helper (includes safe retry without tools)
    return processGeminiRequest(body, process.env);
  }

  let interaction: { output_text?: string };
  if (attachment) {
    // Use Gemini generateContent REST directly for reliable PDF/image inlineData Vision support
    const visionKey = (process.env.GEMINI_API_KEY || "").trim();
    const modelFull = resolveGeminiModel().full;
    const visionRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/${modelFull}:generateContent?key=${encodeURIComponent(visionKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [
            {
              role: "user",
              parts: [
                { text: promptInput },
                {
                  inlineData: {
                    mimeType: attachment.mimeType,
                    data: attachment.dataBase64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.5,
            maxOutputTokens: 8192,
            responseMimeType: "application/json",
            responseSchema: {
              type: "OBJECT",
              properties: {
                reply: { type: "STRING" },
                expression: { type: "STRING", enum: ["neutral", "happy", "excited", "focused"] },
                action: {
                  type: "OBJECT",
                  properties: {
                    type: { type: "STRING", enum: ["none", "open_tab", "generate_metadata", "create_video_scenes"] },
                    tab: { type: "STRING", enum: ["assistant", "code", "photo", "seo", "metadata", "video", "scene4d", "thumbnail", "history", "planner", "memory"] },
                    topic: { type: "STRING" },
                    format: { type: "STRING", enum: ["short", "long"] },
                  },
                  required: ["type"],
                },
                ideas: { type: "ARRAY", items: { type: "STRING" } },
                rememberedFact: { type: "STRING" },
              },
              required: ["reply", "expression", "action", "ideas", "rememberedFact"],
            },
          },
        }),
      }
    );
    const vJson = (await visionRes.json()) as {
      error?: { message?: string };
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    if (!visionRes.ok) {
      return {
        status: visionRes.status || 500,
        payload: { error: vJson?.error?.message || "Vision solver mein samasya aayi. Dobara try karein." },
      };
    }
    interaction = {
      output_text: vJson?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("").trim(),
    };
  } else {
    const primaryModel = resolveGeminiModel().id;
    const candidates = Array.from(new Set([primaryModel, "gemini-2.5-flash", "gemini-3.5-flash-lite"]));
    let lastErr: unknown;
    let won = false;
    interaction = {};
    for (let i = 0; i < candidates.length; i++) {
      const mId = candidates[i];
      try {
        interaction = await callWithRetry(() =>
          ai.interactions.create({
            model: mId,
            input: promptInput,
            system_instruction: systemInstruction,
            store: false,
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: {
                type: "object",
                properties: {
                  reply: {
                    type: "string",
                    description: "Warm, natural reply matching user language/script and ending with EXACTLY ONE matching emoji.",
                  },
                  expression: {
                    type: "string",
                    enum: ["neutral", "happy", "excited", "focused"],
                  },
                  action: {
                    type: "object",
                    properties: {
                      type: {
                        type: "string",
                        enum: ["none", "open_tab", "generate_metadata", "create_video_scenes"],
                      },
                      tab: {
                        type: "string",
                        enum: ["assistant", "code", "photo", "seo", "metadata", "video", "scene4d", "thumbnail", "history", "planner", "memory"],
                      },
                      topic: { type: "string" },
                      format: {
                        type: "string",
                        enum: ["short", "long"],
                      },
                    },
                    required: ["type"],
                  },
                  ideas: {
                    type: "array",
                    items: { type: "string" },
                  },
                  rememberedFact: {
                    type: "string",
                    description: "A concise 1-sentence fact/rule to remember when user asks, otherwise empty string.",
                  },
                },
                required: ["reply", "expression", "action", "ideas", "rememberedFact"],
              },
            },
          })
        );
        if (i > 0 && !fallbackNotice) {
          fallbackNotice = `${primaryModel} unavailable tha, isliye ${mId} ne jawab diya hai.`;
        }
        modelUsed = `Future Verse Smart (${mId})`;
        won = true;
        break;
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (!/404|NOT_FOUND|429|RESOURCE_EXHAUSTED|500|503|not supported/i.test(msg)) {
          throw err;
        }
      }
    }
    if (!won) {
      throw lastErr || new Error("All Gemini candidate models failed.");
    }
  }

  const text = interaction.output_text?.trim();
  if (!text) {
    return { status: 502, payload: { error: "Gemini से खाली उत्तर मिला। कृपया फिर से प्रयास करें।" } };
  }
  const parsed = JSON.parse(text) as { reply?: string };
  if (typeof parsed.reply === "string") {
    const trimmed = parsed.reply.trim();
    const emojiRe = /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*(?:\s+\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)*)\s*$/u;
    const m = trimmed.match(emojiRe);
    let emoji = "";
    let body = trimmed;
    if (m) {
      const one = m[1].match(/\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/u);
      emoji = one ? one[0] : "";
      body = trimmed.slice(0, m.index).trimEnd();
    }
    if (body) {
      const hasDev = /[\u0900-\u097F]/;
      let inCode = false;
      const lines = body.split("\n");
      const out = lines.map((line, idx) => {
        const t = line.trim();
        if (t.startsWith("```")) {
          inCode = !inCode;
          return line;
        }
        if (inCode || !t || t.startsWith("#") || /[.।?!:;,)}\]]$/.test(t) || /https?:\/\/\S+$/.test(t)) {
          return line;
        }
        if (idx === lines.length - 1 || (!/^[-*•\d.]/.test(t) && t.split(/\s+/).length >= 5)) {
          return `${line.trimEnd()}${hasDev.test(t) ? "।" : "."}`;
        }
        return line;
      });
      const finalBody = out.join("\n").trimEnd();
      parsed.reply = emoji ? `${finalBody} ${emoji}` : finalBody;
    }
  }
  return {
    status: 200,
    payload: {
      ...parsed,
      modelUsed,
      ...(fallbackNotice ? { fallbackNotice } : {}),
    },
  };
}

async function handleMetadataTask(ai: GoogleGenAI, body: Record<string, unknown>) {
  const { topic, language, format, tone, channelName, memoryVault } = body;
  if (typeof topic !== "string" || !topic.trim()) {
    return { status: 400, payload: { error: "कृपया वीडियो का विषय लिखें।" } };
  }

  const cleanTopic = topic.trim().slice(0, 400);
  const lang = typeof language === "string" ? language : "Hindi";
  const isLong = format === "long";
  const selectedTone = typeof tone === "string" ? tone : "उत्साही और तेज़";
  const channelLine = channelName ? `चैनल का नाम: ${String(channelName).slice(0, 80)}।` : "";
  const { memoryBlock } = formatMemoryVaultContext(memoryVault, []);

  const systemInstruction = [
    "आप एक अनुभवी YouTube स्ट्रैटेजिस्ट और स्क्रिप्टराइटर हैं।",
    channelLine,
    memoryBlock,
    "यदि ऊपर स्थायी मेमोरी वॉल्ट में चैनल के निर्देश, शैली, पसंद या तथ्य दिए गए हैं, तो टाइटल और स्क्रिप्ट बनाते समय उनका पूरी तरह पालन करें।",
    `आउटपुट भाषा: ${lang}। (यदि Hindi हो तो आसान, दमदार बोलचाल की देवनागरी हिंदी में लिखें; यदि Hinglish हो तो रोमन हिंदी+इंग्लिश में; यदि English हो तो साफ़ इंग्लिश में लिखें।)`,
    `वीडियो फॉर्मेट: ${isLong ? "लॉन्ग वीडियो (8-10 मिनट की विस्तृत स्क्रिप्ट)" : "60-सेकंड YouTube Short (तेज़ और आकर्षक स्क्रिप्ट)"}।`,
    `अंदाज़ (Tone): ${selectedTone}।`,
    "यह सब तैयार करें:",
    "1. पूरे 5 क्लिकेबल वायरल YouTube टाइटल (70 अक्षरों से कम) और हर टाइटल क्यों काम करेगा इसकी एक लाइन की वजह।",
    "2. SEO से भरपूर YouTube डिस्क्रिप्शन (ऊपर 2 लाइन का दमदार हुक, वीडियो का सार, CTA और 4 हैशटैग)।",
    "3. 14 उपयोगी SEO टैग्स।",
    "4. 5 दृश्यों (Scenes) में बँटी स्क्रिप्ट — समय (timecode), भाग (section), विज़ुअल संकेत (visualCue), बोलने की लाइन (narration), और स्क्रीन पर दिखने वाला छोटा टेक्स्ट (onScreenText)।",
    "5. 3 थंबनेल टेक्स्ट हुक (2 से 4 शब्दों में) और विज़ुअल आइडिया।",
  ]
    .filter(Boolean)
    .join("\n\n");

  const interaction = await callWithRetry(() =>
    ai.interactions.create({
      model: resolveGeminiModel().id,
      input: `इस विषय के लिए पूरा वायरल YouTube पैक और स्क्रिप्ट तैयार करें: ${cleanTopic}`,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            titles: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  angle: { type: "string" },
                  whyItWorks: { type: "string" },
                },
                required: ["title", "angle", "whyItWorks"],
              },
            },
            description: { type: "string" },
            tags: {
              type: "array",
              items: { type: "string" },
            },
            script: {
              type: "object",
              properties: {
                totalDuration: { type: "string" },
                pacingNote: { type: "string" },
                scenes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      timecode: { type: "string" },
                      section: { type: "string" },
                      visualCue: { type: "string" },
                      narration: { type: "string" },
                      onScreenText: { type: "string" },
                    },
                    required: ["timecode", "section", "visualCue", "narration", "onScreenText"],
                  },
                },
              },
              required: ["totalDuration", "pacingNote", "scenes"],
            },
            thumbnailHooks: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  headline: { type: "string" },
                  subline: { type: "string" },
                  visualIdea: { type: "string" },
                },
                required: ["headline", "subline", "visualIdea"],
              },
            },
          },
          required: ["titles", "description", "tags", "script", "thumbnailHooks"],
        },
      },
    })
  );

  const text = interaction.output_text?.trim();
  if (!text) {
    return { status: 502, payload: { error: "Gemini से मेटाडेटा प्राप्त नहीं हुआ। कृपया फिर प्रयास करें।" } };
  }
  return { status: 200, payload: JSON.parse(text) };
}

async function handleScene4DTask(ai: GoogleGenAI, body: Record<string, unknown>) {
  const {
    mode,
    storyIdea,
    sceneNumber,
    faceLock,
    previousScene,
    channelName,
    memoryVault,
  } = body;

  const isExtend =
    mode === "extend" && Boolean(previousScene && typeof previousScene === "object");
  const cleanIdea = typeof storyIdea === "string" ? storyIdea.trim().slice(0, 600) : "";
  if (!isExtend && !cleanIdea) {
    return {
      status: 400,
      payload: { error: "कृपया 20-सेकंड 3D/4D सीन के लिए कहानी या विषय लिखें।" },
    };
  }

  const lock = (faceLock && typeof faceLock === "object" ? faceLock : {}) as Record<string, unknown>;
  const charName = String(lock.characterName || "Aryan").slice(0, 80);
  const faceDetails = String(
    lock.faceDetails || "26-year-old Indian creator, expressive brown eyes, sharp jawline, neat beard"
  ).slice(0, 400);
  const outfit = String(
    lock.outfit || "matte charcoal bomber jacket over crimson t-shirt, silver wristwatch"
  ).slice(0, 300);
  const style3D = String(lock.style3D || "Pixar 3D Cinematic").slice(0, 80);
  const setting = String(
    lock.setting || "rain-kissed neon rooftop overlooking futuristic city skyline at twilight"
  ).slice(0, 350);
  const framing = String(
    lock.framing || "medium close-up at eye level, 35mm anamorphic lens, shallow depth of field"
  ).slice(0, 220);

  const num = Number(sceneNumber) > 0 ? Number(sceneNumber) : 1;
  const startSec = (num - 1) * 20;
  const endSec = num * 20;
  const { memoryBlock } = formatMemoryVaultContext(memoryVault, []);
  const channelLine = channelName ? `चैनल: ${String(channelName).slice(0, 80)}।` : "";

  const systemInstruction = [
    "You are an expert 3D/4D AI Film Director and Google Flow / Kling AI Prompt Engineer.",
    channelLine,
    memoryBlock,
    "STRICT CHARACTER & WORLD LOCK RULES:",
    `- Character Name: ${charName}`,
    `- Locked Face Details (MUST remain 100% identical in BOTH Part 1 and Part 2): ${faceDetails}`,
    `- Locked Outfit (MUST remain 100% identical in BOTH Part 1 and Part 2): ${outfit}`,
    `- Locked 3D Visual Style: ${style3D}`,
    `- Locked Environment / Setting: ${setting}`,
    `- Locked Camera Framing Baseline: ${framing}`,
    "You are generating ONE 20-second scene split into TWO connected 10-second English AI video prompts (`promptPart1` for 0-10s and `promptPart2` for 10-20s) for Google Flow / Kling AI.",
    "Both prompts MUST be written in rich, vivid cinematic ENGLISH and explicitly repeat the exact character face, hair, outfit, 3D style, setting, and framing so the AI video generator preserves face lock across cuts.",
    "`promptPart2` MUST explicitly continue seamlessly from the ending pose, action, and camera momentum of `promptPart1`.",
    "All UI metadata fields (`titleHi`, `storyBeatHi`, `hindiVoiceover`, `cameraMoveHi`, and the 4 `subtitles`) MUST be in clear, natural spoken Hindi (Devanagari script) without markdown or emojis.",
    "`hindiVoiceover` should be 25-40 Hindi words so it fits naturally in a 20-second voiceover preview.",
    "`subtitles` must contain exactly 4 items covering 0-5s, 5-10s, 10-15s, and 15-20s (relative 0..20 seconds of this scene).",
  ]
    .filter(Boolean)
    .join("\n\n");

  const prev = (previousScene || {}) as Record<string, unknown>;
  const promptInput = isExtend
    ? [
        `Seamlessly EXTEND the story to Scene ${num} (${startSec}s–${endSec}s) right after Scene ${num - 1}.`,
        `Previous Scene Title: ${String(prev.titleHi || "").slice(0, 120)}`,
        `Previous Story Beat: ${String(prev.storyBeatHi || "").slice(0, 300)}`,
        `Previous Scene 10-20s Ending Prompt: ${String(prev.promptPart2 || "").slice(0, 600)}`,
        cleanIdea
          ? `Creator direction for this next 20s extension: ${cleanIdea}`
          : "Continue the dramatic visual progression naturally while keeping the exact same locked character and setting.",
      ].join("\n")
    : `Create Scene ${num} (${startSec}s–${endSec}s) for this story idea: ${cleanIdea}`;

  const interaction = await callWithRetry(() =>
    ai.interactions.create({
      model: resolveGeminiModel().id,
      input: promptInput,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            titleHi: { type: "string" },
            storyBeatHi: { type: "string" },
            hindiVoiceover: { type: "string" },
            cameraMoveHi: { type: "string" },
            promptPart1: { type: "string" },
            promptPart2: { type: "string" },
            subtitles: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  startSec: { type: "number" },
                  endSec: { type: "number" },
                  text: { type: "string" },
                },
                required: ["startSec", "endSec", "text"],
              },
            },
            backdropId: {
              type: "string",
              enum: [
                "creator-desk",
                "crimson-beam",
                "stage-spotlight",
                "obsidian-amber",
                "slate-cobalt",
                "emerald-studio",
              ],
            },
            accentColor: { type: "string" },
          },
          required: [
            "titleHi",
            "storyBeatHi",
            "hindiVoiceover",
            "cameraMoveHi",
            "promptPart1",
            "promptPart2",
            "subtitles",
            "backdropId",
            "accentColor",
          ],
        },
      },
    })
  );

  const text = interaction.output_text?.trim();
  if (!text) {
    return { status: 502, payload: { error: "Gemini से 3D/4D सीन डेटा प्राप्त नहीं हुआ।" } };
  }
  return { status: 200, payload: JSON.parse(text) };
}

async function handleVideoPackageTask(ai: GoogleGenAI, body: Record<string, unknown>) {
  const { message, language, channelName, niche, defaultAspect, history, memoryVault } = body;
  if (typeof message !== "string" || !message.trim()) {
    return { status: 400, payload: { error: "कृपया वीडियो का विषय लिखें।" } };
  }

  const cleanMessage = message.trim().slice(0, 1200);
  const lang = typeof language === "string" ? language : "Hindi";
  const aspect: "9:16" | "16:9" = defaultAspect === "16:9" ? "16:9" : "9:16";
  const { memoryBlock, recentTurns } = formatMemoryVaultContext(memoryVault, history);
  const channelContext = channelName
    ? `चैनल: "${String(channelName).slice(0, 80)}" (${String(niche || "YouTube Creator").slice(0, 80)})।`
    : "";

  const systemInstruction = [
    "You are Future Verse AI — an elite Film Director, YouTube Producer, and AI Video Prompt Engineer operating in AUTO VIDEO CREATION MODE.",
    channelContext,
    memoryBlock,
    "The user asked for a video, clip, scene, reel, animation, or short. Generate a COMPLETE, ready-to-shoot Video Package.",
    "RULES:",
    "- `reply`: A crisp 2-sentence natural spoken Hindi summary announcing that the full Video Package is ready (no markdown, no emojis).",
    "- `videoPackage.title`: Catchy viral title in clear Hindi (or English if user explicitly wrote English only).",
    "- `videoPackage.hook`: Scroll-stopping opening 3-second hook in spoken Hindi.",
    "- `videoPackage.hindiVoiceoverScript`: Full cohesive spoken Hindi (Devanagari) voiceover script for the entire video (natural male narrator style, no emojis/markdown).",
    "- `videoPackage.scenes`: 3 to 4 connected scenes. Each scene MUST have: `sceneNumber` (1..N), `titleHi` (Hindi scene title), `durationSec` (e.g. 5 to 20), `cameraAngle` (specific camera shot & lens in English), `lighting` (rich lighting setup in English), `visualPrompt` (detailed cinematic English AI video prompt ready for Google Flow / Kling / Veo keeping consistent character and world), and `narrationHi` (spoken Hindi narration for that scene).",
    `- Preferred language tone: ${lang}. Preferred aspect ratio: ${aspect}.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const promptInput = recentTurns
    ? `Recent context:\n${recentTurns}\n\nCreate a full ready-to-use Video Package for this request: ${cleanMessage}`
    : `Create a full ready-to-use Video Package for this request: ${cleanMessage}`;

  const interaction = await callWithRetry(() =>
    ai.interactions.create({
      model: resolveGeminiModel().id,
      input: promptInput,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            reply: { type: "string" },
            expression: {
              type: "string",
              enum: ["neutral", "happy", "excited", "focused"],
            },
            rememberedFact: { type: "string" },
            videoPackage: {
              type: "object",
              properties: {
                title: { type: "string" },
                hook: { type: "string" },
                aspectRatio: {
                  type: "string",
                  enum: ["9:16", "16:9"],
                },
                totalDuration: { type: "string" },
                hindiVoiceoverScript: { type: "string" },
                scenes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      sceneNumber: { type: "number" },
                      titleHi: { type: "string" },
                      durationSec: { type: "number" },
                      cameraAngle: { type: "string" },
                      lighting: { type: "string" },
                      visualPrompt: { type: "string" },
                      narrationHi: { type: "string" },
                    },
                    required: [
                      "sceneNumber",
                      "titleHi",
                      "durationSec",
                      "cameraAngle",
                      "lighting",
                      "visualPrompt",
                      "narrationHi",
                    ],
                  },
                },
              },
              required: [
                "title",
                "hook",
                "aspectRatio",
                "totalDuration",
                "hindiVoiceoverScript",
                "scenes",
              ],
            },
          },
          required: ["reply", "expression", "rememberedFact", "videoPackage"],
        },
      },
    })
  );

  const text = interaction.output_text?.trim();
  if (!text) {
    return { status: 502, payload: { error: "Gemini से वीडियो पैकेज प्राप्त नहीं हुआ।" } };
  }
  return { status: 200, payload: JSON.parse(text) };
}

function buildQualityPrompt(rawPrompt: string, quality: string): string {
  const clean = rawPrompt.trim().slice(0, 900);
  if (quality === "2d") {
    return `${clean}. Style: 2D Illustration / Anime, crisp hand-drawn manga ink outlines, flat vibrant cel-shaded colors, clean vector aesthetic, expressive stylized composition, studio anime art quality, no watermark, no text clutter.`;
  }
  if (quality === "3k") {
    return `${clean}. Style: 3K High Definition (3072x1728 aesthetic), crisp sharp details, vivid balanced colors, clean modern studio photography, realistic depth of field, high micro-contrast, no watermark, no text.`;
  }
  return `${clean}. Style: 4K Ultra HD (3840x2160 aesthetic), ultra-detailed photorealistic textures, dramatic cinematic volumetric lighting, anamorphic lens depth, rich global illumination, film-grade color grading, masterpiece quality, no watermark, no text.`;
}

const SERVER_STYLE_PRESETS: Record<string, string> = {
  hollywood:
    "Hollywood blockbuster cinematography, balanced teal-and-orange color grading, anamorphic widescreen lens flare, dynamic wide hero framing, crisp 35mm film grain",
  "moody-neon":
    "moody neon cyberpunk atmosphere, vibrant cyan and magenta rim lighting, glossy rain-slicked reflections, atmospheric volumetric haze, dramatic low-angle framing",
  "golden-hour":
    "warm golden hour sunlight, soft glowing backlight haze, rich amber highlights and cool soft shadows, shallow depth of field creamy bokeh, serene editorial framing",
  "dramatic-dark":
    "dramatic chiaroscuro studio lighting, deep rich shadows, crisp sculpted rim light, moody desaturated tone with bold specular highlights, intense close-up hero composition",
  "epic-fantasy":
    "epic fantasy concept art realism, towering volumetric god rays piercing clouds, ethereal atmospheric depth, sweeping cinematic vista, luminous magical particles",
  "clean-anime":
    "clean modern Japanese anime feature film aesthetic, crisp linework, vibrant cel-shaded colors, luminous painted sky gradients, cinematic framing, zero clutter",
};

async function handleYouTubeSeoTask(ai: GoogleGenAI, body: Record<string, unknown>) {
  const { topic, language, format, channelName, memoryVault } = body;
  const cleanTopic = typeof topic === "string" ? topic.trim().slice(0, 400) : "";
  if (!cleanTopic) {
    return { status: 400, payload: { error: "कृपया वीडियो का विषय (topic) लिखें।" } };
  }
  const lang = typeof language === "string" ? language : "Hinglish";
  const isShort = format === "short";
  const channelLine = channelName ? `Creator channel: ${String(channelName).slice(0, 80)}.` : "";
  const { memoryBlock } = formatMemoryVaultContext(memoryVault, []);

  const systemInstruction = [
    "You are an expert YouTube SEO strategist for Future Verse AI.",
    channelLine,
    memoryBlock,
    `Output language: ${lang}.`,
    `Format: ${isShort ? "YouTube Shorts (9:16 vertical, punchy viral hooks)" : "Long Video (16:9 widescreen, high CTR + search ranking)"}.`,
    "Return JSON containing:",
    "- `titles`: EXACTLY 5 viral, click-worthy YouTube titles with strong curiosity/benefit hooks.",
    "- `description`: complete SEO-rich YouTube description (strong 2-line opening hook, key bullets/value summary, CTA, natural keywords).",
    "- `tags`: 14 to 18 high-search keyword tags (short phrases, NO # symbol).",
    "- `hashtags`: 10 to 15 relevant hashtags (each starting with #).",
  ]
    .filter(Boolean)
    .join("\n\n");

  const interaction = await callWithRetry(() =>
    ai.interactions.create({
      model: resolveGeminiModel().id,
      input: `Generate full viral YouTube SEO pack for this video topic: ${cleanTopic}`,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            titles: { type: "array", items: { type: "string" } },
            description: { type: "string" },
            tags: { type: "array", items: { type: "string" } },
            hashtags: { type: "array", items: { type: "string" } },
          },
          required: ["titles", "description", "tags", "hashtags"],
        },
      },
    })
  );

  const text = interaction.output_text?.trim();
  if (!text) {
    return { status: 502, payload: { error: "Gemini से YouTube SEO डेटा प्राप्त नहीं हुआ।" } };
  }
  return { status: 200, payload: JSON.parse(text) };
}

async function handleImageTask(ai: GoogleGenAI, body: Record<string, unknown>) {
  const rawPrompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!rawPrompt) {
    return { status: 400, payload: { error: "कृपया फोटो बनाने के लिए प्रॉम्प्ट लिखें।" } };
  }

  const quality = body.quality === "3k" ? "3k" : body.quality === "2d" ? "2d" : "4k";
  const aspectRatio: "16:9" | "9:16" | "1:1" =
    body.aspectRatio === "9:16" ? "9:16" : body.aspectRatio === "1:1" ? "1:1" : "16:9";
  const cinematicLook = body.cinematicLook !== false;
  const stylePreset = typeof body.stylePreset === "string" ? body.stylePreset : "hollywood";
  const basePrompt = buildQualityPrompt(rawPrompt, quality);
  const presetSuffix = SERVER_STYLE_PRESETS[stylePreset] || SERVER_STYLE_PRESETS.hollywood;
  const enhancedPrompt = cinematicLook
    ? `${basePrompt} Cinematic Look: ${presetSuffix}. Dramatic volumetric lighting, rim light, rich shadows, shallow depth of field (bokeh), subtle film grain, balanced cinematic color grading, dynamic camera framing, crisp textures, zero text clutter, no watermark.`
    : basePrompt;

  const interaction = await callWithRetry(() =>
    ai.interactions.create({
      model: IMAGE_MODEL_ID,
      input: enhancedPrompt,
      response_format: {
        type: "image",
        aspect_ratio: aspectRatio,
      },
      store: false,
    })
  );

  const img = interaction.output_image;
  if (!img?.data) {
    return { status: 502, payload: { error: "Gemini से फोटो प्राप्त नहीं हुई। कृपया दूसरा प्रॉम्प्ट आज़माएँ।" } };
  }

  const mimeType = img.mime_type || "image/png";
  return {
    status: 200,
    payload: {
      imageUrl: `data:${mimeType};base64,${img.data}`,
      mimeType,
      enhancedPrompt,
      quality,
      aspectRatio,
    },
  };
}

async function handleSceneBlueprintTask(ai: GoogleGenAI, body: Record<string, unknown>) {
  const { topic, mode, durationSec, channelName, memoryVault } = body;
  const cleanTopic = typeof topic === "string" ? topic.trim().slice(0, 400) : "";
  const is4D = mode === "4d";
  const dur = Math.max(10, Math.min(60, Number(durationSec) || 20));
  const { memoryBlock } = formatMemoryVaultContext(memoryVault, []);
  const channelLine = channelName ? `Creator channel: ${String(channelName).slice(0, 80)}.` : "";

  const systemInstruction = [
    "You are an expert 3D/4D Visual Scene Director for Future Verse AI's live HTML5 Canvas animation engine.",
    channelLine,
    memoryBlock,
    `Target mode: ${is4D ? "4D Immersive Scene (dynamic camera shake/zoom, volumetric light rays, depth fog, pulsing neon waves, multi-plane parallax)" : "3D Animated Scene (smooth orbit camera, crisp lighting, floating 3D objects)"}. Duration: ${dur} seconds.`,
    "Generate ONE rich cinematic animated scene blueprint JSON matching the user's topic (or invent a breathtaking trending sci-fi/nature/action AI visual idea if topic is blank).",
    "- `scene_theme`: pick the closest of cyber-city, space-galaxy, ai-lab, fire-action, ocean-storm, nature-temple, neon-cinematic.",
    "- `sky_top`, `sky_mid`, `sky_bottom`, `primary_color`, `secondary_color`: vivid harmonious hex colors (#RRGGBB).",
    "- `detailed_prompt`: rich 2-3 sentence cinematic English prompt describing environment, motion, camera, and lighting.",
    "- `objects`: 3 to 5 animated 3D elements present in the scene.",
    "- `title_hi`: punchy short Hindi title (3-6 words, Devanagari).",
    "- `hindi_voiceover`: natural engaging Hindi narration (Devanagari, 22-38 words, NO emojis/markdown).",
    "- `subtitles`: array of timed segments breaking `hindi_voiceover` into 3-6 word lines covering 0..durationSec smoothly.",
    "- `recommended_music`: pick from cinematic, cyber, lofi, suspense, upbeat.",
  ]
    .filter(Boolean)
    .join("\n\n");

  const promptInput = cleanTopic
    ? `Create an animated ${is4D ? "4D Immersive" : "3D Animated"} scene blueprint for: ${cleanTopic}`
    : `Invent a trending, breathtaking animated ${is4D ? "4D Immersive" : "3D Animated"} scene blueprint for YouTube Shorts / Reels.`;

  const interaction = await callWithRetry(() =>
    ai.interactions.create({
      model: resolveGeminiModel().id,
      input: promptInput,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title_hi: { type: "string" },
            detailed_prompt: { type: "string" },
            scene_theme: {
              type: "string",
              enum: [
                "cyber-city",
                "space-galaxy",
                "ai-lab",
                "fire-action",
                "ocean-storm",
                "nature-temple",
                "neon-cinematic",
              ],
            },
            sky_top: { type: "string" },
            sky_mid: { type: "string" },
            sky_bottom: { type: "string" },
            primary_color: { type: "string" },
            secondary_color: { type: "string" },
            objects: { type: "array", items: { type: "string" } },
            camera_motion: { type: "string" },
            lighting_style: { type: "string" },
            hindi_voiceover: { type: "string" },
            recommended_music: {
              type: "string",
              enum: ["cinematic", "cyber", "lofi", "suspense", "upbeat"],
            },
            subtitles: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  startSec: { type: "number" },
                  endSec: { type: "number" },
                  text: { type: "string" },
                },
                required: ["startSec", "endSec", "text"],
              },
            },
          },
          required: [
            "title_hi",
            "detailed_prompt",
            "scene_theme",
            "sky_top",
            "sky_mid",
            "sky_bottom",
            "primary_color",
            "secondary_color",
            "objects",
            "camera_motion",
            "lighting_style",
            "hindi_voiceover",
            "subtitles",
          ],
        },
      },
    })
  );

  const text = interaction.output_text?.trim();
  if (!text) {
    return { status: 502, payload: { error: "Gemini से 3D/4D ब्लूप्रिंट प्राप्त नहीं हुआ।" } };
  }
  return { status: 200, payload: JSON.parse(text) };
}

async function handleCodeStudioTask(ai: GoogleGenAI, body: Record<string, unknown>) {
  const { prompt, language, existingCode, existingFilename, existingLanguage, memoryVault } = body;
  const cleanPrompt = typeof prompt === "string" ? prompt.trim().slice(0, 2500) : "";
  if (!cleanPrompt) {
    return { status: 400, payload: { error: "Kripya coding prompt likhein." } };
  }

  const reqLang = typeof language === "string" ? language.toLowerCase() : "auto";
  const prevCode = typeof existingCode === "string" ? existingCode.trim().slice(0, 45000) : "";
  const prevFile = typeof existingFilename === "string" ? existingFilename.trim().slice(0, 80) : "";
  const prevLang = typeof existingLanguage === "string" ? existingLanguage.trim().slice(0, 30) : "";
  const { memoryBlock } = formatMemoryVaultContext(memoryVault, []);

  const isIteration = Boolean(prevCode);
  const systemInstruction = [
    "You are **Future Verse Code Studio** — an elite senior full-stack engineer (like Claude Code) built by Developer Ayan (अयान).",
    memoryBlock,
    "MODE:",
    isIteration
      ? "ITERATION / EDIT MODE: The user ALREADY has working code below. Apply their requested change cleanly directly inside the existing code, keeping all unrelated working features, layout, and style intact. NEVER start over from scratch unless the user explicitly asks for a completely different project."
      : "FRESH GENERATION MODE: Write clean, modern, complete, production-ready code matching the user's request. Zero placeholders, zero TODOs.",
    "LANGUAGE & LIVE PREVIEW RULES:",
    `- Requested language preference: ${reqLang}.`,
    "- When requested language is 'auto' (or 'html'), and the user wants a website, app, landing page, calculator, game, button, card, form, animation, or UI component → output a COMPLETE single-file self-contained HTML5 document (`index.html`) with embedded `<style>` and `<script>` so it renders and works interactively immediately inside a sandboxed iframe preview! Set `language: \"html\"` and `previewable: true`.",
    "- If the user explicitly asks for React/TypeScript/Python/SQL/JSON/CSS/JS, follow that exact language faithfully.",
    "- Set `previewable: true` only for `html`, `css`, or `javascript`.",
    "- For `summary`, write a short, friendly 1–2 line Hinglish/Hindi explanation of what was built or updated (no code blocks inside summary).",
    "- Keep mobile responsiveness crisp (flex/grid, responsive units, touch-friendly controls) for HTML/CSS outputs.",
    "- Ensure `code` contains ONLY the pure raw source code — NO markdown triple-backtick fences around it.",
  ]
    .filter(Boolean)
    .join("\n\n");

  const promptInput = isIteration
    ? [
        `Existing file: ${prevFile || "index.html"} (${prevLang || reqLang})`,
        "Existing code:",
        prevCode,
        "",
        `Requested change / follow-up edit: ${cleanPrompt}`,
      ].join("\n")
    : `Build this complete project/code: ${cleanPrompt}`;

  const interaction = await callWithRetry(() =>
    ai.interactions.create({
      model: resolveGeminiModel().id,
      input: promptInput,
      system_instruction: systemInstruction,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            summary: { type: "string" },
            language: {
              type: "string",
              enum: ["html", "css", "javascript", "typescript", "react", "python", "json", "sql", "other"],
            },
            filename: { type: "string" },
            code: { type: "string" },
            previewable: { type: "boolean" },
          },
          required: ["title", "summary", "language", "filename", "code", "previewable"],
        },
      },
    })
  );

  const text = interaction.output_text?.trim();
  if (!text) {
    return { status: 502, payload: { error: "Gemini se code output prapt nahi hua. Dobara try karein." } };
  }
  return { status: 200, payload: JSON.parse(text) };
}

const app = express();
app.use(express.json({ limit: "12mb" }));

app.get("/api/health", (_req, res) => {
  const configured = Boolean(
    process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY"
  );
  res.json({ ok: true, model: resolveGeminiModel().full, imageModel: IMAGE_MODEL_ID, configured });
});

// Unified Serverless Function route mirrored locally in Express dev/preview server
app.post("/api/gemini", async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;

  if (body.task === "verify_dev") {
    const expected = (process.env.DEV_PASSCODE || "").trim();
    if (!expected || expected === "MY_DEV_PASSCODE") {
      res.status(503).json({
        ok: false,
        error: "Server par DEV_PASSCODE set nahi hai. Settings > Secrets mein DEV_PASSCODE add karein.",
      });
      return;
    }
    const provided = typeof body.passcode === "string" ? body.passcode.trim() : "";
    const maxLen = Math.max(provided.length, expected.length);
    let diff = provided.length ^ expected.length;
    for (let i = 0; i < maxLen; i++) {
      const ca = i < provided.length ? provided.charCodeAt(i) : 0;
      const cb = i < expected.length ? expected.charCodeAt(i) : 0;
      diff |= ca ^ cb;
    }
    if (!provided || diff !== 0) {
      res.status(403).json({ ok: false, error: "Galat Developer Passcode." });
      return;
    }
    res.json({ ok: true });
    return;
  }

  const ai = getGeminiClient();
  const task =
    body.task === "metadata"
      ? "metadata"
      : body.task === "youtube_seo"
      ? "youtube_seo"
      : body.task === "scene4d"
      ? "scene4d"
      : body.task === "scene_blueprint"
      ? "scene_blueprint"
      : body.task === "video_package"
      ? "video_package"
      : body.task === "code_studio"
      ? "code_studio"
      : body.task === "creator_tool"
      ? "creator_tool"
      : body.task === "quiz"
      ? "quiz"
      : body.task === "story_game"
      ? "story_game"
      : body.task === "image"
      ? "image"
      : "assistant";

  if (task === "creator_tool" || task === "quiz" || task === "story_game") {
    try {
      const out = await processGeminiRequest(body, process.env);
      res.status(out.status).json(out.payload);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
    return;
  }

  if (!ai && task !== "assistant") {
    res.status(503).json({
      error: "GEMINI_API_KEY is missing in server environment variables. Please add GEMINI_API_KEY in Settings > Secrets.",
    });
    return;
  }

  try {
    const out =
      task === "metadata"
        ? await handleMetadataTask(ai!, body)
        : task === "youtube_seo"
        ? await handleYouTubeSeoTask(ai!, body)
        : task === "scene4d"
        ? await handleScene4DTask(ai!, body)
        : task === "scene_blueprint"
        ? await handleSceneBlueprintTask(ai!, body)
        : task === "video_package"
        ? await handleVideoPackageTask(ai!, body)
        : task === "code_studio"
        ? await handleCodeStudioTask(ai!, body)
        : task === "image"
        ? await handleImageTask(ai!, body)
        : await handleAssistantTask(ai, body);
    res.status(out.status).json(out.payload);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Direct OpenRouter route for Battle Mode (mirrors netlify/functions/openrouter.js)
app.post("/api/openrouter", async (req, res) => {
  const openRouterKey = (process.env.OPENROUTER_API_KEY || "").trim();
  if (!openRouterKey || openRouterKey === "MY_OPENROUTER_API_KEY") {
    res.status(503).json({ error: "OPENROUTER_API_KEY is missing in server environment variables." });
    return;
  }
  const body = (req.body ?? {}) as Record<string, unknown>;
  const messages = Array.isArray(body.messages)
    ? body.messages
    : typeof body.prompt === "string" && body.prompt.trim()
    ? [{ role: "user", content: body.prompt.trim() }]
    : typeof body.message === "string" && body.message.trim()
    ? [{ role: "user", content: body.message.trim() }]
    : null;
  if (!messages) {
    res.status(400).json({ error: "Please provide messages, prompt, or message." });
    return;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 18000);
  try {
    const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${openRouterKey}`,
        "HTTP-Referer": "https://future-verse-ai.local",
        "X-Title": "Future Verse AI",
      },
      body: JSON.stringify({
        model: "openrouter/free",
        temperature: typeof body.temperature === "number" ? body.temperature : 0.7,
        max_tokens: 8192,
        messages,
      }),
      signal: controller.signal,
    });
    const parsed = (await resp.json().catch(() => null)) as {
      model?: string;
      error?: { message?: string };
      choices?: Array<{ finish_reason?: string; message?: { content?: string } }>;
    } | null;
    if (!resp.ok) {
      res.status(resp.status || 502).json({ error: parsed?.error?.message || `OpenRouter HTTP ${resp.status}` });
      return;
    }
    const choice = parsed?.choices?.[0];
    res.json({
      reply: choice?.message?.content?.trim() || "",
      truncated: choice?.finish_reason === "length",
      modelUsed: parsed?.model ? `OpenRouter Auto Free · ${parsed.model}` : "OpenRouter Auto Free",
    });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : "OpenRouter request failed." });
  } finally {
    clearTimeout(timer);
  }
});

// YouTube Data API v3 live checker (mirrors netlify/functions/youtube.js)
app.post("/api/youtube", async (req, res) => {
  try {
    const out = await processYouTubeRequest(req.body ?? {}, process.env);
    res.status(out.status).json(out.payload);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "YouTube checker error." });
  }
});

// Veo API + Pro 3D Storyboard director (mirrors netlify/functions/video.js)
app.post("/api/video", async (req, res) => {
  try {
    const out = await processVideoRequest(req.body ?? {}, process.env);
    res.status(out.status).json(out.payload);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Video studio error." });
  }
});

// ElevenLabs Human (Ultra) TTS (mirrors netlify/functions/elevenlabs.js)
app.post("/api/elevenlabs", async (req, res) => {
  try {
    const out = await processElevenLabsRequest(req.body ?? {}, process.env);
    res.status(out.status).json(out.payload);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "ElevenLabs TTS error." });
  }
});

// Microsoft Edge Neural TTS (mirrors netlify/functions/edge-tts.js)
app.post("/api/edge-tts", async (req, res) => {
  try {
    const out = await processEdgeTtsRequest(req.body ?? {});
    res.status(out.status).json(out.payload);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : "Edge Neural TTS error." });
  }
});

// Legacy /api/assistant and /api/metadata aliases
app.post("/api/assistant", async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: "सर्वर पर GEMINI_API_KEY सेट नहीं है। कृपया Settings > Secrets में कुंजी जोड़ें।",
    });
    return;
  }
  try {
    const out = await handleAssistantTask(ai, (req.body ?? {}) as Record<string, unknown>);
    res.status(out.status).json(out.payload);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post("/api/metadata", async (req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: "सर्वर पर GEMINI_API_KEY सेट नहीं है। कृपया Settings > Secrets में कुंजी जोड़ें।",
    });
    return;
  }
  try {
    const out = await handleMetadataTask(ai, (req.body ?? {}) as Record<string, unknown>);
    res.status(out.status).json(out.payload);
  } catch (err) {
    const formatted = formatGeminiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).json({ error: "Build artifacts not found. Run npm run build first." });
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Future Verse AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
