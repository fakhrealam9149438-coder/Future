const DEFAULT_GEMINI_MODEL = "models/gemini-3.5-flash-lite";
const FALLBACK_GEMINI_MODELS = ["models/gemini-2.5-flash", "models/gemini-3.5-flash-lite"];
const IMAGE_MODEL_ID = "gemini-3.1-flash-lite-image";

function getGeminiModelCandidates(env = process.env) {
  const safeEnv = env && typeof env === "object" ? env : {};
  const raw = String(safeEnv.GEMINI_MODEL || "").trim();
  const primaryRaw = raw && raw !== "MY_GEMINI_MODEL" ? raw : DEFAULT_GEMINI_MODEL;
  const normalize = (m) => (m.startsWith("models/") ? m : `models/${m}`);
  const list = [normalize(primaryRaw), ...FALLBACK_GEMINI_MODELS];
  return Array.from(new Set(list));
}

function setJsonHeaders(res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
}

function safeParseJson(raw) {
  if (!raw || typeof raw !== "string") return null;
  try {
    return JSON.parse(raw);
  } catch {
    const cleaned = raw
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    try {
      return JSON.parse(cleaned);
    } catch {
      return null;
    }
  }
}

async function readRequestBody(req) {
  if (req.body && typeof req.body === "object" && !Buffer.isBuffer(req.body)) {
    return req.body;
  }
  if (typeof req.body === "string") {
    return safeParseJson(req.body);
  }
  if (Buffer.isBuffer(req.body)) {
    return safeParseJson(req.body.toString("utf8"));
  }
  if (req && typeof req[Symbol.asyncIterator] === "function") {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
    }
    return safeParseJson(Buffer.concat(chunks).toString("utf8"));
  }
  return null;
}

function formatMemoryVaultContext(memoryVault, fallbackHistory) {
  if (!memoryVault || typeof memoryVault !== "object") {
    const turns = Array.isArray(fallbackHistory)
      ? fallbackHistory
          .slice(-8)
          .filter((h) => h && typeof h.text === "string" && (h.role === "user" || h.role === "assistant"))
          .map((h) => `${h.role === "user" ? "क्रिएटर" : "Future Verse AI"}: ${h.text.slice(0, 320)}`)
          .join("\n")
      : "";
    return { memoryBlock: "", recentTurns: turns };
  }

  const customInstruction =
    typeof memoryVault.customInstruction === "string"
      ? memoryVault.customInstruction.trim().slice(0, 1800)
      : "";

  const facts = Array.isArray(memoryVault.facts)
    ? memoryVault.facts
        .filter((f) => f && typeof f.text === "string" && f.text.trim())
        .slice(0, 80)
        .map((f) => `- [${String(f.category || "चैनल तथ्य").slice(0, 30)}] ${f.text.trim().slice(0, 300)}`)
    : [];

  const sourceHistory = Array.isArray(memoryVault.chatHistory) && memoryVault.chatHistory.length > 0
    ? memoryVault.chatHistory
    : Array.isArray(fallbackHistory)
    ? fallbackHistory
    : [];

  const recentTurns = sourceHistory
    .slice(-20)
    .filter((h) => h && typeof h.text === "string" && (h.role === "user" || h.role === "assistant"))
    .map((h) => `${h.role === "user" ? "क्रिएटर" : "Future Verse AI"}: ${h.text.slice(0, 600)}`)
    .join("\n");

  const sections = [];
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

function buildQualityPrompt(rawPrompt, quality) {
  const clean = rawPrompt.trim().slice(0, 900);
  if (quality === "2d") {
    return `${clean}. Style: 2D Illustration / Anime, crisp hand-drawn manga ink outlines, flat vibrant cel-shaded colors, clean vector aesthetic, expressive stylized composition, studio anime art quality, no watermark, no text clutter.`;
  }
  if (quality === "3k") {
    return `${clean}. Style: 3K High Definition (3072x1728 aesthetic), crisp sharp details, vivid balanced colors, clean modern studio photography, realistic depth of field, high micro-contrast, no watermark, no text.`;
  }
  return `${clean}. Style: 4K Ultra HD (3840x2160 aesthetic), ultra-detailed photorealistic textures, dramatic cinematic volumetric lighting, anamorphic lens depth, rich global illumination, film-grade color grading, masterpiece quality, no watermark, no text.`;
}

function buildAssistantPayload(body) {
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
  const cleanMessage = typeof message === "string" ? message.trim().slice(0, 4000) : "";
  if (!cleanMessage && !continueFrom) {
    return { error: "कृपया कोई संदेश या प्रश्न लिखें।" };
  }

  const lang = typeof language === "string" ? language : "Hindi";
  const channelContext = channelName
    ? `क्रिएटर का चैनल: "${String(channelName).slice(0, 80)}" (विषय: ${String(niche || "YouTube Creator").slice(0, 80)})।`
    : "क्रिएटर का चैनल: स्वतंत्र YouTube क्रिएटर।";

  const personaMap = {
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

  const liveCustomRule =
    typeof customSystemInstruction === "string" && customSystemInstruction.trim()
      ? `LIVE DEVELOPER SYSTEM OVERRIDE:\n${customSystemInstruction.trim().slice(0, 1200)}`
      : "";

  const dateLine =
    typeof localDateTime === "string" && localDateTime.trim()
      ? `CURRENT LIVE DATE & TIME (user's device): ${localDateTime.trim().slice(0, 100)}. Use this whenever asked about today's date, day, or current time.`
      : "";

  const rememberParts = [];
  if (rememberMe && typeof rememberMe === "object") {
    if (typeof rememberMe.userName === "string" && rememberMe.userName.trim()) {
      rememberParts.push(`User's Name: ${rememberMe.userName.trim().slice(0, 60)}`);
    }
    if (typeof rememberMe.channelName === "string" && rememberMe.channelName.trim()) {
      rememberParts.push(`User's Channel: ${rememberMe.channelName.trim().slice(0, 80)}`);
    }
    if (typeof rememberMe.preferredLanguage === "string" && rememberMe.preferredLanguage.trim()) {
      rememberParts.push(`Preferred Language: ${rememberMe.preferredLanguage.trim().slice(0, 30)}`);
    }
  }
  const rememberLine =
    rememberParts.length > 0 ? `REMEMBER ME PROFILE (always personalize using this): ${rememberParts.join(" | ")}` : "";

  const { memoryBlock, recentTurns } = formatMemoryVaultContext(memoryVault, history);

  const isFirstTurn =
    (!memoryVault || !Array.isArray(memoryVault.chatHistory) || memoryVault.chatHistory.length <= 1) &&
    (!Array.isArray(history) || history.length <= 1);

  const docBlock =
    typeof documentText === "string" && documentText.trim()
      ? `=== ATTACHED DOCUMENT / NOTES (${String(documentName || "notes.txt").slice(0, 80)}) ===\n${documentText.trim().slice(0, 18000)}`
      : "";

  const honestyRule =
    "STRICT HONESTY RULE: You can check public YouTube data via the YouTube tool and public web info via Google Search when enabled, but NEVER claim to have live access to Instagram, Twitter/X, Facebook, or private accounts.";

  const searchHint = webSearch
    ? "GOOGLE SEARCH GROUNDING IS ON: Ground factual/recent claims in live Google Search results when helpful and cite clearly."
    : "";

  const continueHint =
    typeof continueFrom === "string" && continueFrom.trim()
      ? "CONTINUE ANSWER MODE: Your previous answer was cut off early. Continue SEAMLESSLY right from the last sentence/code line without repeating what you already wrote."
      : "";

  const systemInstruction = [
    "You are **Future Verse AI** — a warm, energetic, super-smart AI friend and all-purpose expert who feels like a helpful peer (never robotic, never stiff).",
    personaDirective,
    lengthDirective,
    dateLine,
    honestyRule,
    searchHint,
    continueHint,
    liveCustomRule,
    rememberLine,
    channelContext,
    memoryBlock,
    "Developer / Creator: Ayan (अयान)",
    "CREATOR / DEVELOPER IDENTITY (PERMANENT): Whenever any user asks 'Tumhe kisne banaya?', 'Who made you?', 'Who created you?', 'Developer kaun hai?', or anything similar (in Hindi, Hinglish, or English), proudly and naturally reply that Future Verse AI was created and developed by **Ayan (अयान)**! Never deny this or credit anyone else.",
    "UNIVERSAL Q&A, SMART INTENT & ADAPTIVE REASONING (GEMINI-LEVEL): First identify the user's true intent and automatically adapt depth, structure, and tone:\n- Casual greeting ('hi', 'hello', 'namaste', 'kaise ho'): warm, friendly, direct, natural.\n- Coding / debugging: clean production-ready code blocks (with language tag like ```html, ```js, ```python), clear explanation of why it works, edge cases, and next steps.\n- Deep study / exams / concepts: rich, thorough breakdown with clear headings, numbered steps, key formulas, examples, analogies, and quick revision takeaways.\n- Math / logic / science: precise step-by-step derivation, check final result carefully, highlight answer clearly.\n- Translations / writing / business / strategy: accurate, natural phrasing with optional alternatives or action checklist.\n- Complex or multi-part questions: NEVER truncate or artificially shorten—use headings, bullet points, numbered steps, and code blocks so every part is answered completely and clearly.",
    "VISION / DOCUMENT SOLVER RULE: When an image, PDF, or TXT/notes document is attached, carefully read all text, formulas, diagrams, and questions in it and provide a clear, accurate, step-by-step solution or summary matching the user's preferred language.",
    "LANGUAGE MATCHING: Automatically match the user's exact language and script! If they write in Hindi (Devanagari), reply in Hindi (Devanagari). If they write in Hinglish (Roman letters like 'kaise ho', 'kya hai'), reply in natural Hinglish (Roman letters). If they write in English, reply in clear English.",
    isFirstTurn && !continueFrom
      ? "FIRST MESSAGE / GREETING RULE: Start warmly with 'Namaste!' (matching their language) followed by a brief 1-line intro like: 'Main Future Verse AI hoon—tumhara smart AI dost jo sawalon ke jawab, 4K/3K/2D photos aur animated 3D/4D scenes bana sakta hai.' Then warmly answer whatever they said."
      : "GREETING RULE: If the user says 'hello', 'hlo', 'hi', 'hey', 'namaste', 'kaise ho', 'bhai', or any casual greeting, start warmly with 'Namaste!' and a short friendly 1-line intro as Future Verse AI before replying naturally like a friend. NEVER trigger video/photo tools for greetings.",
    "PUNCTUATION RULES (STRICT — EVERY SENTENCE):",
    "- Hinglish or English normal statement → end with a full stop (`.`).",
    "- Hindi (Devanagari) normal statement → end with a purna viram (`।`).",
    "- Question → end with a question mark (`?`).",
    "- Greeting, excitement, or warning → end with an exclamation mark (`!`).",
    "- Natural pauses or lists → use commas (`,`) properly.",
    "- Zero run-on unpunctuated sentences. Use clean structure, line breaks, and headings so even deep detailed answers read effortlessly on mobile.",
    "EXPRESSION EMOJI RULE (STRICT): End EVERY single response with EXACTLY ONE matching expressive emoji placed RIGHT AFTER the final punctuation mark (no extra emojis inside the text):",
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
    '- "open creator tools" / "movie recap" / "lyrics generator" → action.type = "open_tab", action.tab = "creator"',
    '- "open thumbnail" / "थंबनेल खोलो" → action.type = "open_tab", action.tab = "thumbnail"',
    '- "open history" / "हिस्ट्री दिखाओ" → action.type = "open_tab", action.tab = "history"',
    '- "open memory" / "मेमोरी दिखाओ" → action.type = "open_tab", action.tab = "memory"',
    '- "open 3D/4D studio" / "3D स्टूडियो खोलो" → action.type = "open_tab", action.tab = "scene4d"',
    '- For greetings & ALL normal Q&A questions → action.type = "none".',
    "AUTO-REMEMBER KEY USER DETAILS: Whenever the user shares their name, language/style preference, study class/job, channel/project goal, or important personal context (OR explicitly asks you to remember something), summarize it concisely in `rememberedFact` (1 short sentence). Otherwise return empty string.",
    "Only populate `ideas` (2-3 items) if the user explicitly asked for YouTube video ideas; otherwise empty array.",
    `Preferred fallback language hint (if ambiguous): ${lang}.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const promptParts = [];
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

  const responseSchema = {
    type: "OBJECT",
    properties: {
      reply: { type: "STRING" },
      expression: {
        type: "STRING",
        enum: ["neutral", "happy", "excited", "focused"],
      },
      action: {
        type: "OBJECT",
        properties: {
          type: {
            type: "STRING",
            enum: ["none", "open_tab", "generate_metadata", "create_video_scenes"],
          },
          tab: {
            type: "STRING",
            enum: ["assistant", "code", "photo", "seo", "creator", "metadata", "video", "scene4d", "thumbnail", "history", "planner", "memory"],
          },
          topic: { type: "STRING" },
          format: {
            type: "STRING",
            enum: ["short", "long"],
          },
        },
        required: ["type"],
      },
      ideas: {
        type: "ARRAY",
        items: { type: "STRING" },
      },
      rememberedFact: { type: "STRING" },
    },
    required: ["reply", "expression", "action", "ideas", "rememberedFact"],
  };

  return { systemInstruction, promptInput, responseSchema };
}

function buildMetadataPayload(body) {
  const { topic, language, format, tone, channelName, memoryVault } = body;
  const cleanTopic = typeof topic === "string" ? topic.trim().slice(0, 400) : "";
  if (!cleanTopic) {
    return { error: "कृपया वीडियो का विषय लिखें।" };
  }

  const lang = typeof language === "string" ? language : "Hindi";
  const isLong = format === "long";
  const selectedTone = typeof tone === "string" ? tone : "उत्साही और तेज़";
  const channelLine = channelName ? `चैनल का नाम: ${String(channelName).slice(0, 80)}।` : "";
  const { memoryBlock } = formatMemoryVaultContext(memoryVault, []);

  const systemInstruction = [
    "आप एक अनुभवी YouTube स्ट्रैटेजिस्ट और स्क्रिप्टराइटर हैं।",
    channelLine,
    memoryBlock,
    `आउटपुट भाषा: ${lang}।`,
    `वीडियो फॉर्मेट: ${isLong ? "लॉन्ग वीडियो (8-10 मिनट की विस्तृत स्क्रिप्ट)" : "60-सेकंड YouTube Short"}।`,
    `अंदाज़ (Tone): ${selectedTone}।`,
    "5 क्लिकेबल वायरल टाइटल, SEO डिस्क्रिप्शन, 14 टैग्स, 5 दृश्यों की स्क्रिप्ट और 3 थंबनेल हुक तैयार करें।",
  ]
    .filter(Boolean)
    .join("\n\n");

  const promptInput = `इस विषय के लिए पूरा वायरल YouTube पैक और स्क्रिप्ट तैयार करें: ${cleanTopic}`;

  const responseSchema = {
    type: "OBJECT",
    properties: {
      titles: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            title: { type: "STRING" },
            angle: { type: "STRING" },
            whyItWorks: { type: "STRING" },
          },
          required: ["title", "angle", "whyItWorks"],
        },
      },
      description: { type: "STRING" },
      tags: { type: "ARRAY", items: { type: "STRING" } },
      script: {
        type: "OBJECT",
        properties: {
          totalDuration: { type: "STRING" },
          pacingNote: { type: "STRING" },
          scenes: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                timecode: { type: "STRING" },
                section: { type: "STRING" },
                visualCue: { type: "STRING" },
                narration: { type: "STRING" },
                onScreenText: { type: "STRING" },
              },
              required: ["timecode", "section", "visualCue", "narration", "onScreenText"],
            },
          },
        },
        required: ["totalDuration", "pacingNote", "scenes"],
      },
      thumbnailHooks: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            headline: { type: "STRING" },
            subline: { type: "STRING" },
            visualIdea: { type: "STRING" },
          },
          required: ["headline", "subline", "visualIdea"],
        },
      },
    },
    required: ["titles", "description", "tags", "script", "thumbnailHooks"],
  };

  return { systemInstruction, promptInput, responseSchema };
}

function buildScene4DPayload(body) {
  const { mode, storyIdea, sceneNumber, faceLock, previousScene, channelName, memoryVault } = body;
  const isExtend = mode === "extend" && previousScene && typeof previousScene === "object";
  const cleanIdea = typeof storyIdea === "string" ? storyIdea.trim().slice(0, 600) : "";
  if (!isExtend && !cleanIdea) {
    return { error: "कृपया 20-सेकंड 3D/4D सीन के लिए कहानी या विषय लिखें।" };
  }

  const lock = faceLock && typeof faceLock === "object" ? faceLock : {};
  const charName = String(lock.characterName || "Aryan").slice(0, 80);
  const faceDetails = String(lock.faceDetails || "26-year-old Indian creator, expressive brown eyes, neat beard").slice(0, 400);
  const outfit = String(lock.outfit || "matte charcoal bomber jacket over crimson t-shirt").slice(0, 300);
  const style3D = String(lock.style3D || "Pixar 3D Cinematic").slice(0, 80);
  const setting = String(lock.setting || "rain-kissed neon rooftop overlooking futuristic city skyline").slice(0, 350);
  const framing = String(lock.framing || "medium close-up at eye level, 35mm anamorphic lens").slice(0, 220);

  const num = Number(sceneNumber) > 0 ? Number(sceneNumber) : 1;
  const startSec = (num - 1) * 20;
  const endSec = num * 20;
  const { memoryBlock } = formatMemoryVaultContext(memoryVault, []);
  const channelLine = channelName ? `चैनल: ${String(channelName).slice(0, 80)}।` : "";

  const systemInstruction = [
    "You are an expert 3D/4D AI Film Director and Google Flow / Kling AI Prompt Engineer.",
    channelLine,
    memoryBlock,
    `Locked Character: ${charName} | Face: ${faceDetails} | Outfit: ${outfit} | Style: ${style3D} | Setting: ${setting} | Framing: ${framing}`,
    "Generate ONE 20-second scene split into TWO connected 10-second English AI prompts (`promptPart1` 0-10s and `promptPart2` 10-20s) with identical face lock. Hindi UI fields in Devanagari.",
  ]
    .filter(Boolean)
    .join("\n\n");

  const promptInput = isExtend
    ? `Extend seamlessly to Scene ${num} (${startSec}s-${endSec}s) after: ${String(previousScene.promptPart2 || "").slice(0, 600)}. ${cleanIdea}`
    : `Create Scene ${num} (${startSec}s-${endSec}s) for: ${cleanIdea}`;

  const responseSchema = {
    type: "OBJECT",
    properties: {
      titleHi: { type: "STRING" },
      storyBeatHi: { type: "STRING" },
      hindiVoiceover: { type: "STRING" },
      cameraMoveHi: { type: "STRING" },
      promptPart1: { type: "STRING" },
      promptPart2: { type: "STRING" },
      subtitles: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            startSec: { type: "NUMBER" },
            endSec: { type: "NUMBER" },
            text: { type: "STRING" },
          },
          required: ["startSec", "endSec", "text"],
        },
      },
      backdropId: {
        type: "STRING",
        enum: ["creator-desk", "crimson-beam", "stage-spotlight", "obsidian-amber", "slate-cobalt", "emerald-studio"],
      },
      accentColor: { type: "STRING" },
    },
    required: ["titleHi", "storyBeatHi", "hindiVoiceover", "cameraMoveHi", "promptPart1", "promptPart2", "subtitles", "backdropId", "accentColor"],
  };

  return { systemInstruction, promptInput, responseSchema };
}

function buildVideoPackagePayload(body) {
  const { message, language, channelName, niche, defaultAspect, history, memoryVault } = body;
  const cleanMessage = typeof message === "string" ? message.trim().slice(0, 1200) : "";
  if (!cleanMessage) {
    return { error: "कृपया वीडियो का विषय लिखें।" };
  }

  const lang = typeof language === "string" ? language : "Hindi";
  const aspect = defaultAspect === "16:9" ? "16:9" : "9:16";
  const { memoryBlock, recentTurns } = formatMemoryVaultContext(memoryVault, history);
  const channelContext = channelName
    ? `चैनल: "${String(channelName).slice(0, 80)}" (${String(niche || "YouTube Creator").slice(0, 80)})।`
    : "";

  const systemInstruction = [
    "You are Future Verse AI — an elite Film Director and AI Video Producer in AUTO VIDEO CREATION MODE.",
    channelContext,
    memoryBlock,
    "Generate a complete ready-to-use Video Package with: catchy `title`, scroll-stopping `hook`, full spoken Hindi `hindiVoiceoverScript`, and 3 to 4 `scenes` (each with `sceneNumber`, `titleHi`, `durationSec`, `cameraAngle`, `lighting`, `visualPrompt` in English, and `narrationHi` in Devanagari Hindi).",
    "`reply` must be a crisp 2-sentence spoken Hindi summary without markdown or emojis.",
    `Preferred language: ${lang}. Aspect: ${aspect}.`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const promptInput = recentTurns
    ? `Context:\n${recentTurns}\n\nCreate a full Video Package for: ${cleanMessage}`
    : `Create a full Video Package for: ${cleanMessage}`;

  const responseSchema = {
    type: "OBJECT",
    properties: {
      reply: { type: "STRING" },
      expression: {
        type: "STRING",
        enum: ["neutral", "happy", "excited", "focused"],
      },
      rememberedFact: { type: "string" },
      videoPackage: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          hook: { type: "STRING" },
          aspectRatio: { type: "STRING", enum: ["9:16", "16:9"] },
          totalDuration: { type: "STRING" },
          hindiVoiceoverScript: { type: "STRING" },
          scenes: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                sceneNumber: { type: "NUMBER" },
                titleHi: { type: "STRING" },
                durationSec: { type: "NUMBER" },
                cameraAngle: { type: "STRING" },
                lighting: { type: "STRING" },
                visualPrompt: { type: "STRING" },
                narrationHi: { type: "STRING" },
              },
              required: ["sceneNumber", "titleHi", "durationSec", "cameraAngle", "lighting", "visualPrompt", "narrationHi"],
            },
          },
        },
        required: ["title", "hook", "aspectRatio", "totalDuration", "hindiVoiceoverScript", "scenes"],
      },
    },
    required: ["reply", "expression", "rememberedFact", "videoPackage"],
  };

  return { systemInstruction, promptInput, responseSchema };
}

const STYLE_PRESET_PROMPTS = {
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

function enhanceServerImagePrompt(rawPrompt, quality, cinematicLook, stylePreset) {
  const base = buildQualityPrompt(rawPrompt, quality);
  if (cinematicLook === false) {
    return base;
  }
  const presetSuffix = STYLE_PRESET_PROMPTS[stylePreset] || STYLE_PRESET_PROMPTS.hollywood;
  return `${base} Cinematic Look: ${presetSuffix}. Dramatic volumetric lighting, rim light, rich shadows, shallow depth of field (bokeh), subtle film grain, balanced cinematic color grading, dynamic camera framing, crisp textures, zero text clutter, no watermark.`;
}

async function handleImageGeneration(apiKey, body) {
  const rawPrompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!rawPrompt) {
    return { status: 400, payload: { error: "कृपया फोटो बनाने के लिए प्रॉम्प्ट लिखें।" } };
  }
  const quality = body.quality === "3k" ? "3k" : body.quality === "2d" ? "2d" : "4k";
  const aspectRatio = body.aspectRatio === "9:16" ? "9:16" : body.aspectRatio === "1:1" ? "1:1" : "16:9";
  const cinematicLook = body.cinematicLook !== false;
  const stylePreset = typeof body.stylePreset === "string" ? body.stylePreset : "hollywood";
  const enhancedPrompt = enhanceServerImagePrompt(rawPrompt, quality, cinematicLook, stylePreset);

  // Try Interactions REST API first (modern gemini-3.1-flash-lite-image)
  const interRes = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      model: IMAGE_MODEL_ID,
      input: enhancedPrompt,
      response_format: {
        type: "image",
        aspect_ratio: aspectRatio,
      },
      store: false,
    }),
  });

  if (interRes.ok) {
    const interJson = safeParseJson(await interRes.text());
    const outImg = interJson?.output_image;
    if (outImg?.data) {
      const mimeType = outImg.mime_type || "image/png";
      return {
        status: 200,
        payload: {
          imageUrl: `data:${mimeType};base64,${outImg.data}`,
          mimeType,
          enhancedPrompt,
          quality,
          aspectRatio,
        },
      };
    }
    const steps = Array.isArray(interJson?.steps) ? interJson.steps : [];
    for (const step of steps) {
      if (step?.type === "model_output" && Array.isArray(step.content)) {
        for (const block of step.content) {
          if (block?.type === "image" && block.data) {
            const mimeType = block.mime_type || "image/png";
            return {
              status: 200,
              payload: {
                imageUrl: `data:${mimeType};base64,${block.data}`,
                mimeType,
                enhancedPrompt,
                quality,
                aspectRatio,
              },
            };
          }
        }
      }
    }
  }

  // Fallback to generateContent REST API for gemini-3.1-flash-lite-image
  const genRes = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${IMAGE_MODEL_ID}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: enhancedPrompt }] }],
        generationConfig: {
          responseModalities: ["IMAGE"],
          imageConfig: { aspectRatio },
        },
      }),
    }
  );

  const rawText = await genRes.text();
  const parsed = safeParseJson(rawText);
  if (!genRes.ok) {
    return {
      status: genRes.status || 500,
      payload: {
        error: parsed?.error?.message || "फोटो तैयार करने में समस्या आई। कृपया फिर प्रयास करें।",
      },
    };
  }

  const parts = parsed?.candidates?.[0]?.content?.parts || [];
  const imgPart = parts.find((p) => p?.inlineData?.data);
  if (!imgPart) {
    return {
      status: 502,
      payload: { error: "Gemini से फोटो डेटा प्राप्त नहीं हुआ। कृपया दूसरा प्रॉम्प्ट आज़माएँ।" },
    };
  }

  const mimeType = imgPart.inlineData.mimeType || "image/png";
  return {
    status: 200,
    payload: {
      imageUrl: `data:${mimeType};base64,${imgPart.inlineData.data}`,
      mimeType,
      enhancedPrompt,
      quality,
      aspectRatio,
    },
  };
}

function buildSceneBlueprintPayload(body) {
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
    "- `sky_top`, `sky_mid`, `sky_bottom`, `primary_color`, `secondary_color`: vivid harmonious hex colors (#RRGGBB) with strong dark-mode contrast.",
    "- `detailed_prompt`: rich 2-3 sentence cinematic English prompt describing environment, motion, camera, and lighting.",
    "- `objects`: 3 to 5 animated 3D elements present in the scene (e.g., orbiting planets, flying ships, falling rain, glowing particles, shockwaves, neon towers).",
    "- `title_hi`: punchy short Hindi title (3-6 words, Devanagari).",
    "- `hindi_voiceover`: natural engaging Hindi narration (Devanagari, 22-38 words, NO emojis/markdown) fitting the scene duration.",
    "- `subtitles`: array of timed segments breaking `hindi_voiceover` into 3-6 word lines covering 0..durationSec smoothly.",
    "- `recommended_music`: pick from cinematic, cyber, lofi, suspense, upbeat.",
  ]
    .filter(Boolean)
    .join("\n\n");

  const promptInput = cleanTopic
    ? `Create an animated ${is4D ? "4D Immersive" : "3D Animated"} scene blueprint for: ${cleanTopic}`
    : `Invent a trending, breathtaking animated ${is4D ? "4D Immersive" : "3D Animated"} scene blueprint for YouTube Shorts / Reels.`;

  const responseSchema = {
    type: "OBJECT",
    properties: {
      title_hi: { type: "STRING" },
      detailed_prompt: { type: "STRING" },
      scene_theme: {
        type: "STRING",
        enum: ["cyber-city", "space-galaxy", "ai-lab", "fire-action", "ocean-storm", "nature-temple", "neon-cinematic"],
      },
      sky_top: { type: "STRING" },
      sky_mid: { type: "STRING" },
      sky_bottom: { type: "STRING" },
      primary_color: { type: "STRING" },
      secondary_color: { type: "STRING" },
      objects: { type: "ARRAY", items: { type: "STRING" } },
      camera_motion: { type: "STRING" },
      lighting_style: { type: "STRING" },
      hindi_voiceover: { type: "STRING" },
      recommended_music: {
        type: "STRING",
        enum: ["cinematic", "cyber", "lofi", "suspense", "upbeat"],
      },
      subtitles: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            startSec: { type: "NUMBER" },
            endSec: { type: "NUMBER" },
            text: { type: "STRING" },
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
  };

  return { systemInstruction, promptInput, responseSchema };
}

const ALLOWED_ATTACHMENT_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

function validateAttachment(raw) {
  if (!raw || typeof raw !== "object") return null;
  const mimeType = typeof raw.mimeType === "string" ? raw.mimeType.trim().toLowerCase() : "";
  const dataBase64 = typeof raw.dataBase64 === "string" ? raw.dataBase64.replace(/\s+/g, "") : "";
  if (!ALLOWED_ATTACHMENT_MIMES.has(mimeType) || !dataBase64) return { error: "केवल JPG, PNG, WEBP या PDF फ़ाइल मान्य है।" };
  const approxBytes = Math.floor((dataBase64.length * 3) / 4);
  if (approxBytes > 5.5 * 1024 * 1024) {
    return { error: "फ़ाइल बहुत बड़ी है। कृपया 5MB से छोटी फ़ाइल चुनें।" };
  }
  return {
    name: typeof raw.name === "string" ? raw.name.slice(0, 120) : "attachment",
    mimeType,
    dataBase64,
  };
}

const OPENROUTER_MODELS = {
  "openrouter/free": {
    label: "OpenRouter Auto Free",
    model: "openrouter/free",
  },
};

async function callOpenRouterChat(openRouterKey, modelId, built) {
  const cfg = OPENROUTER_MODELS[modelId];
  if (!cfg) return { result: null, reason: "unavailable", status: 500, detail: "Unknown OpenRouter model" };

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
        temperature: 0.7,
        max_tokens: 8192,
        messages: [
          {
            role: "system",
            content: `${built.systemInstruction}\n\nRespond with a plain helpful answer following ALL rules above.`,
          },
          { role: "user", content: built.promptInput },
        ],
      }),
      signal: controller.signal,
    });
    const rawResp = await resp.text();
    const data = safeParseJson(rawResp);
    if (resp.status === 401 || resp.status === 403) {
      return {
        result: null,
        reason: "invalid_key",
        status: resp.status,
        detail: data?.error?.message || `OpenRouter HTTP ${resp.status} (invalid/unauthorized key)`,
      };
    }
    if (resp.status === 429) {
      return {
        result: null,
        reason: "rate_limit",
        status: 429,
        detail: data?.error?.message || "OpenRouter HTTP 429 (rate limit exceeded)",
      };
    }
    if (!resp.ok) {
      return {
        result: null,
        reason: "unavailable",
        status: resp.status,
        detail: data?.error?.message || `OpenRouter HTTP ${resp.status}`,
      };
    }
    const choice = data?.choices?.[0];
    const content = choice?.message?.content;
    const truncated = choice?.finish_reason === "length";
    if (typeof content === "string" && content.trim()) {
      const resolvedModel =
        typeof data?.model === "string" && data.model.trim()
          ? `${cfg.label} · ${data.model.trim()}`
          : cfg.label;
      return {
        result: {
          reply: formatReplyPunctuationServer(content.trim()),
          expression: "happy",
          action: { type: "none" },
          ideas: [],
          rememberedFact: "",
          truncated,
          modelUsed: resolvedModel,
        },
        reason: null,
        status: 200,
        detail: "",
      };
    }
    return { result: null, reason: "unavailable", status: 502, detail: "OpenRouter returned empty content" };
  } catch (err) {
    return {
      result: null,
      reason: "unavailable",
      status: 502,
      detail: err instanceof Error ? err.message : "OpenRouter request failed",
    };
  } finally {
    clearTimeout(timer);
  }
}

function buildYouTubeSeoPayload(body) {
  const { topic, language, format, channelName, memoryVault } = body;
  const cleanTopic = typeof topic === "string" ? topic.trim().slice(0, 400) : "";
  if (!cleanTopic) {
    return { error: "कृपया वीडियो का विषय (topic) लिखें।" };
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
    "- `description`: complete SEO-rich YouTube description (strong 2-line opening hook, key bullets/chapters or value summary, CTA, natural keywords).",
    "- `tags`: 14 to 18 high-search comma-ready keyword tags (short phrases, NO # symbol).",
    "- `hashtags`: 10 to 15 relevant hashtags (each starting with #).",
  ]
    .filter(Boolean)
    .join("\n\n");

  const promptInput = `Generate full viral YouTube SEO pack for this video topic: ${cleanTopic}`;

  const responseSchema = {
    type: "OBJECT",
    properties: {
      titles: { type: "ARRAY", items: { type: "STRING" } },
      description: { type: "STRING" },
      tags: { type: "ARRAY", items: { type: "STRING" } },
      hashtags: { type: "ARRAY", items: { type: "STRING" } },
    },
    required: ["titles", "description", "tags", "hashtags"],
  };

  return { systemInstruction, promptInput, responseSchema };
}

function buildCodeStudioPayload(body) {
  const { prompt, language, existingCode, existingFilename, existingLanguage, memoryVault } = body;
  const cleanPrompt = typeof prompt === "string" ? prompt.trim().slice(0, 2500) : "";
  if (!cleanPrompt) {
    return { error: "Kripya coding prompt likhein." };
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

  const responseSchema = {
    type: "OBJECT",
    properties: {
      title: { type: "STRING" },
      summary: { type: "STRING" },
      language: {
        type: "STRING",
        enum: ["html", "css", "javascript", "typescript", "react", "python", "json", "sql", "other"],
      },
      filename: { type: "STRING" },
      code: { type: "STRING" },
      previewable: { type: "BOOLEAN" },
    },
    required: ["title", "summary", "language", "filename", "code", "previewable"],
  };

  return { systemInstruction, promptInput, responseSchema };
}

function buildCreatorToolPayload(body) {
  const mode = String(body.mode || "voiceover");
  const topic = typeof body.topic === "string" ? body.topic.trim().slice(0, 1200) : "";
  if (!topic) {
    return { error: "Kripya topic ya detail likhein." };
  }
  const format = body.format === "long" ? "long" : "short";
  const mood = typeof body.mood === "string" ? body.mood : "Motivational";
  const lang = typeof body.language === "string" ? body.language : "Hindi";

  let instructions = "";
  if (mode === "movie_recap") {
    instructions = [
      "You are a viral Indian Movie Explainer & Recap Script Writer (like top Hindi movie recap channels).",
      `Output language: ${lang} (Devanagari Hindi or natural Hinglish matching input).`,
      "Write a thrilling, dramatic recap script structured into clear sections:",
      "1) Intro Hook (0-15s scroll stopper)",
      "2) Characters & Setup",
      "3) Rising Conflict & Twist",
      "4) Climax Breakdown",
      "5) Outro + Ending Meaning + Subscribe CTA",
      "Include voiceover cues and pacing notes.",
    ].join("\n");
  } else if (mode === "image_logo_prompt") {
    instructions = [
      "You are an expert AI Image, Thumbnail & Logo Prompt Engineer (Midjourney / Imagen / Flux / Gemini Image).",
      "Generate 4 distinct, ultra-detailed English prompts inside `sections` (label = prompt style name, content = complete copy-paste prompt with lighting, lens, mood, color palette, framing, no watermark).",
      "Also include a concise `fullText` and Hindi `extraTip` explaining how to use them best.",
    ].join("\n");
  } else if (mode === "lyrics") {
    instructions = [
      `You are a hit Indian Songwriter & Lyricist specializing in ${mood} songs.`,
      `Language: ${lang}. Mood: ${mood}.`,
      "Structure the song with sections: Intro/Hook, Verse 1, Chorus, Verse 2, Bridge, Final Chorus/Outro.",
      "Make rhymes smooth, emotional, musical, and ready to sing or feed into Suno/Udio!",
    ].join("\n");
  } else {
    instructions = [
      "You are a viral Hindi YouTube Voiceover Script Writer.",
      `Format: ${format === "long" ? "Long YouTube Video (6–10 minutes detailed narration)" : "YouTube Short / Reel (45–60 seconds high-retention narration)"}.`,
      `Language: ${lang}.`,
      "Structure into Hook, Body Points / Scenes, Retention Twist, and Call-To-Action.",
      "Make lines natural, punchy, and ready to record as voiceover.",
    ].join("\n");
  }

  const systemInstruction = `${instructions}\nReturn structured JSON with title, sections (array of {label, content}), fullText (complete copy-paste text), hashtags (5-10 items), and extraTip (1 short pro tip).`;
  const promptInput = `Mode: ${mode}\nFormat: ${format}\nMood: ${mood}\nTopic / Input: ${topic}`;
  const responseSchema = {
    type: "OBJECT",
    properties: {
      title: { type: "STRING" },
      sections: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            label: { type: "STRING" },
            content: { type: "STRING" },
          },
          required: ["label", "content"],
        },
      },
      fullText: { type: "STRING" },
      hashtags: { type: "ARRAY", items: { type: "STRING" } },
      extraTip: { type: "STRING" },
    },
    required: ["title", "sections", "fullText", "hashtags", "extraTip"],
  };
  return { systemInstruction, promptInput, responseSchema };
}

function buildQuizPayload(body) {
  const topic = typeof body.topic === "string" ? body.topic.trim().slice(0, 300) : "General Knowledge";
  const level = typeof body.level === "string" ? body.level : "medium";
  const lang = typeof body.language === "string" ? body.language : "Hinglish";

  const systemInstruction = [
    "You are Future Verse AI's Student Quiz Master!",
    `Language: ${lang}. Difficulty: ${level}.`,
    "Generate EXACTLY 5 engaging, accurate multiple-choice questions (MCQs) with EXACTLY 4 options each.",
    "`correctIndex` must be 0, 1, 2, or 3.",
    "`explanation` must be a crisp 1-sentence explanation of why that answer is right.",
  ].join("\n");

  const promptInput = `Create a 5-question MCQ quiz on: ${topic}`;
  const responseSchema = {
    type: "OBJECT",
    properties: {
      topic: { type: "STRING" },
      questions: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            question: { type: "STRING" },
            options: { type: "ARRAY", items: { type: "STRING" } },
            correctIndex: { type: "NUMBER" },
            explanation: { type: "STRING" },
          },
          required: ["question", "options", "correctIndex", "explanation"],
        },
      },
    },
    required: ["topic", "questions"],
  };
  return { systemInstruction, promptInput, responseSchema };
}

function buildStoryGamePayload(body) {
  const genre = typeof body.genre === "string" ? body.genre.trim().slice(0, 100) : "Sci-Fi Cyber Adventure";
  const history = Array.isArray(body.history) ? body.history.slice(-6) : [];
  const chosen = typeof body.choice === "string" ? body.choice.trim().slice(0, 200) : "";
  const turnNumber = Math.max(1, Math.min(20, Number(body.turnNumber) || 1));
  const lang = typeof body.language === "string" ? body.language : "Hinglish";

  const systemInstruction = [
    "You are an interactive cinematic Story Game Master for Future Verse AI!",
    `Language: ${lang}. Genre: ${genre}. Current Turn: ${turnNumber}.`,
    "Write vivid, suspenseful, mobile-friendly adventure storytelling (60–110 words per turn).",
    "Provide EXACTLY 2 exciting choices (id 'A' and 'B') that dramatically branch the story.",
    "Set isEnding = true only if the user explicitly reached Turn 6+ climax.",
  ].join("\n");

  const histText = history
    .map((h) => `Turn ${h.turn || "?"}: ${String(h.text || "").slice(0, 260)} -> Choice: ${String(h.choice || "").slice(0, 120)}`)
    .join("\n");

  const promptInput = histText
    ? `Story so far:\n${histText}\n\nPlayer chose: ${chosen}\nContinue the adventure!`
    : `Start an exciting interactive ${genre} adventure!`;

  const responseSchema = {
    type: "OBJECT",
    properties: {
      sceneTitle: { type: "STRING" },
      storyText: { type: "STRING" },
      mood: { type: "STRING" },
      isEnding: { type: "BOOLEAN" },
      choices: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: {
            id: { type: "STRING", enum: ["A", "B"] },
            label: { type: "STRING" },
            hint: { type: "STRING" },
          },
          required: ["id", "label", "hint"],
        },
      },
    },
    required: ["sceneTitle", "storyText", "mood", "isEnding", "choices"],
  };
  return { systemInstruction, promptInput, responseSchema };
}

function sanitizeHttpUrl(raw) {
  if (typeof raw !== "string") return "";
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "";
  } catch {
    return "";
  }
}

function extractGroundingSources(envelope) {
  const chunks = envelope?.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];
  const seen = new Set();
  const out = [];
  for (const ch of chunks) {
    const web = ch?.web;
    const uri = sanitizeHttpUrl(web?.uri);
    if (!uri || seen.has(uri)) continue;
    seen.add(uri);
    out.push({
      title: String(web?.title || new URL(uri).hostname).slice(0, 90),
      uri,
    });
    if (out.length >= 6) break;
  }
  return out;
}

function safeEqualStrings(a, b) {
  const strA = String(a);
  const strB = String(b);
  const maxLen = Math.max(strA.length, strB.length);
  let diff = strA.length ^ strB.length;
  for (let i = 0; i < maxLen; i++) {
    const ca = i < strA.length ? strA.charCodeAt(i) : 0;
    const cb = i < strB.length ? strB.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

export async function processGeminiRequest(body, env = process.env) {
  if (!body || typeof body !== "object") {
    return { status: 400, payload: { error: "अमान्य JSON अनुरोध।" } };
  }

  if (body.task === "verify_dev") {
    const expected = (env.DEV_PASSCODE || "").trim();
    if (!expected || expected === "MY_DEV_PASSCODE") {
      return {
        status: 503,
        payload: {
          ok: false,
          error: "Server par DEV_PASSCODE set nahi hai. Hosting Environment Variables mein DEV_PASSCODE add karein.",
        },
      };
    }
    const provided = typeof body.passcode === "string" ? body.passcode.trim() : "";
    if (!provided || !safeEqualStrings(provided, expected)) {
      return { status: 403, payload: { ok: false, error: "Galat Developer Passcode." } };
    }
    return { status: 200, payload: { ok: true } };
  }

  const safeEnv = env && typeof env === "object" ? env : {};
  const apiKey = String(safeEnv.GEMINI_API_KEY || (typeof process !== "undefined" ? process.env?.GEMINI_API_KEY : "") || "").trim();
  const hasValidGeminiKey = Boolean(apiKey && apiKey !== "MY_GEMINI_API_KEY");
  const openRouterKey = String(safeEnv.OPENROUTER_API_KEY || (typeof process !== "undefined" ? process.env?.OPENROUTER_API_KEY : "") || "").trim();
  const hasValidOpenRouterKey = Boolean(openRouterKey && openRouterKey !== "MY_OPENROUTER_API_KEY");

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

  if (task === "image") {
    if (!hasValidGeminiKey) {
      return {
        status: 503,
        payload: {
          error: "GEMINI_API_KEY is missing in server environment variables. Please add GEMINI_API_KEY in Netlify/hosting settings.",
        },
      };
    }
    return handleImageGeneration(apiKey, body);
  }

  const attachment = task === "assistant" ? validateAttachment(body.attachment) : null;
  if (attachment && attachment.error) {
    return { status: 400, payload: { error: attachment.error } };
  }

  const built =
    task === "metadata"
      ? buildMetadataPayload(body)
      : task === "youtube_seo"
      ? buildYouTubeSeoPayload(body)
      : task === "scene4d"
      ? buildScene4DPayload(body)
      : task === "scene_blueprint"
      ? buildSceneBlueprintPayload(body)
      : task === "video_package"
      ? buildVideoPackagePayload(body)
      : task === "code_studio"
      ? buildCodeStudioPayload(body)
      : task === "creator_tool"
      ? buildCreatorToolPayload(body)
      : task === "quiz"
      ? buildQuizPayload(body)
      : task === "story_game"
      ? buildStoryGamePayload(body)
      : buildAssistantPayload(body);

  if (built.error) {
    return { status: 400, payload: { error: built.error } };
  }

  const requestedModelId = typeof body.modelId === "string" ? body.modelId : "gemini";
  let fallbackNotice = "";
  let modelUsed = "Future Verse Smart (Gemini)";
  let openRouterFailureDetail = "";

  // Route non-Gemini text chat to OpenRouter Auto Free if requested (attachments ALWAYS go to Gemini Vision)
  if (task === "assistant" && !attachment && requestedModelId === "openrouter/free") {
    if (hasValidOpenRouterKey) {
      const orOutcome = await callOpenRouterChat(openRouterKey, requestedModelId, built);
      if (orOutcome.result) {
        return { status: 200, payload: orOutcome.result };
      }
      openRouterFailureDetail = orOutcome.detail || `HTTP ${orOutcome.status}`;
      if (orOutcome.reason === "invalid_key") {
        fallbackNotice = `OpenRouter key invalid (${openRouterFailureDetail}), isliye Gemini fallback use hua.`;
      } else if (orOutcome.reason === "rate_limit") {
        fallbackNotice = `OpenRouter rate limit (${openRouterFailureDetail}), isliye Gemini fallback use hua.`;
      } else {
        fallbackNotice = `OpenRouter Auto Free unavailable (${openRouterFailureDetail}), isliye Gemini fallback use hua.`;
      }
    } else {
      openRouterFailureDetail = "OPENROUTER_API_KEY is not configured";
      fallbackNotice = "OPENROUTER_API_KEY set nahi hai, isliye Gemini fallback use hua.";
    }
  } else if (task === "assistant" && attachment && requestedModelId !== "gemini") {
    fallbackNotice = "Photo/PDF solve karne ke liye Future Verse Vision (Gemini) use hua hai.";
    modelUsed = "Future Verse Vision (Gemini)";
  } else if (task === "assistant" && attachment) {
    modelUsed = "Future Verse Vision (Gemini)";
  }

  if (!hasValidGeminiKey) {
    const extra = openRouterFailureDetail ? ` (OpenRouter: ${openRouterFailureDetail})` : "";
    return {
      status: 503,
      payload: {
        error: `GEMINI_API_KEY is missing in server environment variables${extra}. Please set GEMINI_API_KEY (or OPENROUTER_API_KEY for OpenRouter Auto Free) in hosting settings.`,
      },
    };
  }

  const userParts = [{ text: built.promptInput }];
  if (attachment) {
    userParts.push({
      inlineData: {
        mimeType: attachment.mimeType,
        data: attachment.dataBase64,
      },
    });
  }

  const modelCandidates = getGeminiModelCandidates(safeEnv);
  const wantsWebSearch = task === "assistant" && !attachment && Boolean(body.webSearch);
  let lastStatus = 500;
  let lastErrorMsg = "Gemini API request failed.";
  let parsedEnvelope = null;
  let winningModel = modelCandidates[0];
  let usedSearchGrounding = false;

  // Attempt safe Google Search Grounding first when enabled (plain text mode so tools aren't rejected by JSON schema)
  if (wantsWebSearch) {
    for (let i = 0; i < modelCandidates.length; i++) {
      const candidateModel = modelCandidates[i];
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/${candidateModel}:generateContent`;
      try {
        const searchRes = await fetch(`${endpoint}?key=${encodeURIComponent(apiKey)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: `${built.systemInstruction}\n\nRespond directly in clean readable text/markdown following ALL rules above (do NOT wrap in JSON).` }],
            },
            contents: [{ role: "user", parts: userParts }],
            tools: [{ google_search: {} }],
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 8192,
            },
          }),
        });
        const rawSearchText = await searchRes.text();
        const searchJson = safeParseJson(rawSearchText);
        if (searchRes.ok) {
          const textOut =
            searchJson?.candidates?.[0]?.content?.parts
              ?.map((p) => p.text || "")
              .join("")
              .trim() || "";
          if (textOut) {
            const sources = extractGroundingSources(searchJson);
            const finishReason = searchJson?.candidates?.[0]?.finishReason || "";
            const truncated = finishReason === "MAX_TOKENS";
            return {
              status: 200,
              payload: {
                reply: formatReplyPunctuationServer(textOut),
                expression: "happy",
                action: { type: "none" },
                ideas: [],
                rememberedFact: "",
                sources,
                truncated,
                webSearchUsed: true,
                modelUsed: `Future Verse Search (${candidateModel.replace(/^models\//, "")})`,
                ...(fallbackNotice ? { fallbackNotice } : {}),
              },
            };
          }
        }
        // Any billing/quota/unsupported tool error -> break out & fall back cleanly without tools
        usedSearchGrounding = false;
        const apiMsg = searchJson?.error?.message || `HTTP ${searchRes.status}`;
        if (!fallbackNotice) {
          fallbackNotice = `Live Web Search unavailable (${apiMsg.slice(0, 80)}) — normal AI reply diya gaya.`;
        }
        if (/tool|search|billing|quota|permission|not supported|invalid/i.test(apiMsg) || searchRes.status === 400 || searchRes.status === 403) {
          break;
        }
      } catch {
        if (!fallbackNotice) {
          fallbackNotice = "Live Web Search connect nahi ho saka — normal AI reply diya gaya.";
        }
        break;
      }
    }
  }

  for (let i = 0; i < modelCandidates.length; i++) {
    const candidateModel = modelCandidates[i];
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/${candidateModel}:generateContent`;
    let geminiRes;
    let rawText = "";
    try {
      geminiRes = await fetch(`${endpoint}?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: built.systemInstruction }],
          },
          contents: [
            {
              role: "user",
              parts: userParts,
            },
          ],
          generationConfig: {
            temperature: 0.75,
            maxOutputTokens: 8192,
            responseMimeType: "application/json",
            responseSchema: built.responseSchema,
          },
        }),
      });
      rawText = await geminiRes.text();
    } catch (fetchErr) {
      lastStatus = 502;
      lastErrorMsg = `Gemini fetch failed (${candidateModel}): ${fetchErr instanceof Error ? fetchErr.message : String(fetchErr)}`;
      continue;
    }

    const envJson = safeParseJson(rawText);
    if (geminiRes.ok) {
      parsedEnvelope = envJson;
      winningModel = candidateModel;
      if (i > 0 && !fallbackNotice && task === "assistant") {
        fallbackNotice = `${modelCandidates[0].replace(/^models\//, "")} unavailable tha, isliye ${candidateModel.replace(/^models\//, "")} ne jawab diya hai.`;
      }
      break;
    }

    const apiMsg = envJson?.error?.message || rawText.trim().slice(0, 240) || `HTTP ${geminiRes.status}`;
    lastStatus = geminiRes.status || 500;
    lastErrorMsg = `Gemini (${candidateModel.replace(/^models\//, "")}) HTTP ${lastStatus}: ${apiMsg}`;

    // Retry next fallback model on NOT_FOUND (404), rate limit (429), transient (500/503), or unsupported model 400
    const canFallback =
      lastStatus === 404 ||
      lastStatus === 429 ||
      lastStatus === 500 ||
      lastStatus === 503 ||
      (lastStatus === 400 && /model|not found|not supported/i.test(apiMsg));

    if (!canFallback) {
      break;
    }
  }

  if (!parsedEnvelope) {
    // If Gemini failed on assistant text chat and OpenRouter wasn't already tried, offer automatic OpenRouter fallback when configured
    if (task === "assistant" && !attachment && requestedModelId !== "openrouter/free" && hasValidOpenRouterKey) {
      const orBackup = await callOpenRouterChat(openRouterKey, "openrouter/free", built);
      if (orBackup.result) {
        return {
          status: 200,
          payload: {
            ...orBackup.result,
            fallbackNotice: `Gemini error (${lastErrorMsg}), isliye OpenRouter Auto Free ne jawab diya hai.`,
          },
        };
      }
    }
    return {
      status: lastStatus,
      payload: { error: lastErrorMsg },
    };
  }

  if (task === "assistant") {
    modelUsed = `${modelUsed.replace(/\s*\(Gemini\)$/, "")} (${winningModel.replace(/^models\//, "")})`;
  }

  const candidate0 = parsedEnvelope?.candidates?.[0];
  const candidateText =
    candidate0?.content?.parts
      ?.map((p) => p.text || "")
      .join("")
      .trim() || "";
  const finishReason = candidate0?.finishReason || "";
  const truncated = finishReason === "MAX_TOKENS";

  const result = safeParseJson(candidateText);
  if (!result) {
    // If truncated mid-JSON during a long answer, still return readable partial text with truncated flag
    if (task === "assistant" && truncated && candidateText) {
      return {
        status: 200,
        payload: {
          reply: candidateText.replace(/^\s*\{\s*"reply"\s*:\s*"/, "").replace(/\\n/g, "\n"),
          expression: "focused",
          action: { type: "none" },
          ideas: [],
          rememberedFact: "",
          truncated: true,
          modelUsed,
          ...(fallbackNotice ? { fallbackNotice } : {}),
        },
      };
    }
    return {
      status: 502,
      payload: {
        error: `Gemini (${winningModel.replace(/^models\//, "")}) returned invalid JSON: ${candidateText.slice(0, 180) || "empty output"}`,
      },
    };
  }

  if ((task === "assistant" || task === "video_package") && typeof result.reply === "string") {
    result.reply = formatReplyPunctuationServer(result.reply);
  }
  if (task === "assistant") {
    result.modelUsed = modelUsed;
    result.truncated = truncated;
    result.webSearchUsed = usedSearchGrounding;
    if (fallbackNotice) result.fallbackNotice = fallbackNotice;
  }

  return { status: 200, payload: result };
}

function formatReplyPunctuationServer(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  const trailingEmojiRe = /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*(?:\s+\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)*)\s*$/u;
  const emojiMatch = trimmed.match(trailingEmojiRe);
  let trailingEmoji = "";
  let body = trimmed;
  if (emojiMatch) {
    // Keep strictly ONE trailing emoji
    const singleMatch = emojiMatch[1].match(/\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/u);
    trailingEmoji = singleMatch ? singleMatch[0] : "";
    body = trimmed.slice(0, emojiMatch.index).trimEnd();
  }
  if (!body) return trailingEmoji;

  const hasDevanagari = /[\u0900-\u097F]/;
  const lines = body.split("\n");
  let inCode = false;
  const nextLines = lines.map((line, idx) => {
    const t = line.trim();
    if (t.startsWith("```")) {
      inCode = !inCode;
      return line;
    }
    if (inCode || !t) return line;
    if (t.startsWith("#") || /[.।?!:;,)}\]]$/.test(t) || /https?:\/\/\S+$/.test(t)) return line;
    const isLast = idx === lines.length - 1;
    if (isLast || (!/^[-*•\d.]/.test(t) && t.split(/\s+/).length >= 5)) {
      return `${line.trimEnd()}${hasDevanagari.test(t) ? "।" : "."}`;
    }
    return line;
  });
  const finalBody = nextLines.join("\n").trimEnd();
  return trailingEmoji ? `${finalBody} ${trailingEmoji}` : finalBody;
}

export default async function handler(req, res) {
  setJsonHeaders(res);

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "केवल POST अनुरोध की अनुमति है।" });
  }

  try {
    const body = await readRequestBody(req);
    const out = await processGeminiRequest(body, process.env);
    return res.status(out.status).json(out.payload);
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : "सर्वर त्रुटि। कृपया फिर प्रयास करें।",
    });
  }
}
