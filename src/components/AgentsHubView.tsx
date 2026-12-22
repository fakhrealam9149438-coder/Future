import React, { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  BookOpen,
  Bug,
  Check,
  CheckCircle2,
  Clapperboard,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Film,
  Image as ImageIcon,
  Lightbulb,
  Loader2,
  MessageSquareHeart,
  Music,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Square,
  Stethoscope,
  Trash2,
  TrendingUp,
  Trophy,
  Wand2,
  X,
  XCircle,
} from "lucide-react";
import {
  HistoryItem,
  MemoryVaultData,
  QuizQuestion,
  StudioLanguage,
} from "../types/studio";
import { incrementUserStat, recordQuizResult } from "../utils/badgesStore";
import {
  askFutureVerseAssistant,
  generateQuizQuestions,
} from "../utils/geminiClient";
import { playUiClick, playUiSuccess, playUiWhoosh } from "../utils/uiSound";
import {
  addCustomAgent,
  addPipelineHistory,
  CustomAgentDef,
  deleteCustomAgent,
  loadCustomAgents,
  loadPipelineHistory,
  PipelineHistoryEntry,
} from "../utils/workspaceStore";
import { SectionCurveDivider } from "./ParticleBackground";

type AgentId =
  | "yt-script"
  | "scene-3d"
  | "movie-recap"
  | "thumbnail-prompt"
  | "title-hashtag"
  | "web-coder"
  | "bug-fixer"
  | "song-lyricist"
  | "study-quiz"
  | "idea-brainstorm"
  | "smart-summarizer"
  | "viral-hook-doctor"
  | "sfx-bgm-director"
  | "comment-manager"
  | "pro-prompt-enhancer"
  | `custom-${string}`;

interface AgentSpec {
  id: AgentId;
  title: string;
  subtitle: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
  emoji?: string;
  placeholder: string;
  promptTemplate: (input: string, lang: StudioLanguage) => string;
  isCodePreview?: boolean;
  isQuiz?: boolean;
  isCustom?: boolean;
  customId?: string;
  spanWide?: boolean;
}

const CORE_15_AGENTS: AgentSpec[] = [
  {
    id: "yt-script",
    title: "YouTube Script Agent",
    subtitle: "Retention-tuned Hindi/English voiceover script with hook and pacing cues",
    group: "Video Pipeline",
    icon: FileText,
    placeholder: "e.g., Sheru Bhai 3D comedy video about morning alarm",
    spanWide: true,
    promptTemplate: (input, lang) =>
      `Act as an expert YouTube Scriptwriter. Write a high-retention voiceover script in ${lang} for: "${input}". Include: 1) Strong 3-second Hook, 2) Section-by-section narration with timecodes, 3) On-screen text cues, 4) Punchy ending CTA.`,
  },
  {
    id: "scene-3d",
    title: "3D Scene Director",
    subtitle: "Numbered Google Flow / Veo 3.1 storyboard cards with camera angles & Hindi dialogue",
    group: "Video Pipeline",
    icon: Clapperboard,
    placeholder: "e.g., Sheru Bhai chasing chai cup on futuristic rooftop",
    promptTemplate: (input, lang) =>
      `Act as a 3D/4D Cinematic Scene Director for Google Flow / Veo 3.1. Design 4 numbered storyboard scenes for: "${input}". For EACH scene give: Scene #, Duration, Camera Angle, Lighting, Character Motion, Exact ${lang} Dialogue, Sound Effects, and a ready-to-copy English Veo 3.1 video prompt.`,
  },
  {
    id: "viral-hook-doctor",
    title: "Viral Hook Doctor",
    subtitle: "Scores your opening 3 seconds out of 10 and rewrites 5 scroll-stopping hooks",
    group: "Ultra v2.0",
    icon: Stethoscope,
    placeholder: "Paste your current opening line or video topic...",
    promptTemplate: (input, lang) =>
      `Act as a Viral Hook Doctor. In ${lang}, analyze this opening/topic: "${input}". 1) Give an honest Retention Score (out of 10) and explain what weakens or strengthens it. 2) Rewrite 5 ultra-punchy 3-second scroll-stopping hooks (curiosity, shock, humor, relatable, bold claim).`,
  },
  {
    id: "sfx-bgm-director",
    title: "SFX & BGM Director",
    subtitle: "Maps sound effects, swooshes, risers & music mood timestamps onto any script",
    group: "Ultra v2.0",
    icon: AudioLines,
    placeholder: "Paste your script or describe your video scene mood...",
    promptTemplate: (input, lang) =>
      `Act as a Cinema SFX & BGM Director. For this script/concept in ${lang}: "${input}", map out a timestamped audio blueprint: Background Music mood & tempo shifts, Whoosh/Riser/Boom/Laugh SFX placement cues, silence drops for punchlines, and mixing volume levels.`,
  },
  {
    id: "comment-manager",
    title: "Comment Reply Manager",
    subtitle: "5 witty pinned comments and Hinglish community replies to boost engagement",
    group: "Ultra v2.0",
    icon: MessageSquareHeart,
    placeholder: "e.g., My new comedy short about exams got 5k views",
    promptTemplate: (input, lang) =>
      `Act as a YouTube Community Manager. For this video topic/comment in ${lang}: "${input}", write: 1) A witty Pinned Comment that triggers replies, and 2) 5 natural, funny, creator-style Hinglish reply templates (appreciation, question, joke, troll-defuse, CTA).`,
  },
  {
    id: "pro-prompt-enhancer",
    title: "Pro Prompt Enhancer",
    subtitle: "Transforms rough ideas into cinematic Google Flow / Veo 3.1 prompts",
    group: "Ultra v2.0",
    icon: Wand2,
    placeholder: "e.g., lion drinking tea on neon moon",
    promptTemplate: (input) =>
      `Transform this rough idea into 3 pro-grade cinematic video/image prompts for Google Flow / Veo 3.1: "${input}". Include lens spec (35mm/85mm), camera move, volumetric lighting, color palette, character motion, texture detail, and aspect ratio tips.`,
  },
  {
    id: "movie-recap",
    title: "Movie Recap Agent",
    subtitle: "Suspenseful storyteller explainer with dramatic cliffhangers",
    group: "Story",
    icon: Film,
    placeholder: "e.g., Sci-fi time loop thriller movie name or plot",
    promptTemplate: (input, lang) =>
      `Write an engaging movie explainer/recap script in ${lang} for: "${input}". Open with a dramatic hook, summarize key plot twists cleanly without fluff, add voiceover emotion cues, and finish with a memorable takeaway.`,
  },
  {
    id: "thumbnail-prompt",
    title: "Thumbnail Prompt Agent",
    subtitle: "High-CTR thumbnail composition, 3-word text hook & AI image prompt",
    group: "Packaging",
    icon: ImageIcon,
    placeholder: "e.g., Free AI tools for YouTube growth 2026",
    promptTemplate: (input, lang) =>
      `Design 3 high-CTR YouTube thumbnail concepts in ${lang} for: "${input}". For each concept include: Bold 2–4 word text overlay, subject composition, contrast color palette, and a ready-to-use English AI image generation prompt.`,
  },
  {
    id: "title-hashtag",
    title: "Title & Hashtag Agent",
    subtitle: "SEO-ready viral titles, description outline, tags & hashtags",
    group: "Packaging",
    icon: TrendingUp,
    placeholder: "e.g., Budget editing setup on Android phone",
    promptTemplate: (input, lang) =>
      `Generate a complete viral YouTube SEO pack in ${lang} for: "${input}". Include: 7 high-CTR titles, a punchy SEO description with timestamps outline, 12 comma-separated search tags, and 8 trending hashtags.`,
  },
  {
    id: "web-coder",
    title: "Web / Game Coder",
    subtitle: "Single-file HTML/CSS/JS app or mini-game with live sandbox preview",
    group: "Engineering",
    icon: Code2,
    placeholder: "e.g., Neon Catch-the-Star mini game with score counter",
    isCodePreview: true,
    spanWide: true,
    promptTemplate: (input) =>
      `Build a complete, self-contained single-file HTML5 app or mini-game (with inline CSS and JS inside one \`\`\`html code block) for: "${input}". Make it dark-themed, responsive for mobile touch screens, smooth, and fun to interact with immediately.`,
  },
  {
    id: "bug-fixer",
    title: "Bug Fixer Agent",
    subtitle: "Find root causes fast and output clean working replacement code",
    group: "Engineering",
    icon: Bug,
    placeholder: "Paste broken code or error message here...",
    promptTemplate: (input, lang) =>
      `Debug this code/error thoroughly in ${lang}. Explain the exact root cause in 2–3 clear lines, then provide the clean fixed code block and one quick prevention tip:\n\n${input}`,
  },
  {
    id: "song-lyricist",
    title: "Song Lyricist Agent",
    subtitle: "Original rhyme-checked lyrics with Verse, Chorus & Bridge",
    group: "Music",
    icon: Music,
    placeholder: "e.g., Motivational late-night hustle rap song",
    promptTemplate: (input, lang) =>
      `Write an original song in ${lang} about: "${input}". Include tempo/beat vibe suggestion, Verse 1, Chorus (catchy hook), Verse 2, Bridge, and Outro. Keep rhythm and rhyme natural.`,
  },
  {
    id: "study-quiz",
    title: "Study & Quiz Agent",
    subtitle: "Interactive 4-option MCQs with instant explanations and score tracking",
    group: "Learning",
    icon: BookOpen,
    placeholder: "e.g., Indian History, Physics Class 10, JavaScript Basics",
    isQuiz: true,
    promptTemplate: (input) => input,
  },
  {
    id: "idea-brainstorm",
    title: "Idea Brainstorm Agent",
    subtitle: "10 fresh viral video concepts with audience hooks and angles",
    group: "Strategy",
    icon: Lightbulb,
    placeholder: "e.g., Faceless Hindi tech & AI shorts channel",
    promptTemplate: (input, lang) =>
      `Brainstorm 10 high-potential viral video ideas in ${lang} for niche/topic: "${input}". For each idea include: Concept title, Opening 3-second hook, and Why viewers will watch to the end.`,
  },
  {
    id: "smart-summarizer",
    title: "Smart Summarizer",
    subtitle: "Crisp TL;DR, key takeaways and action checklist from long text",
    group: "Productivity",
    icon: Sparkles,
    placeholder: "Paste long article, notes, or transcript to summarize...",
    promptTemplate: (input, lang) =>
      `Summarize the following text clearly in ${lang}. Provide: 1) Two-line TL;DR, 2) 5–7 key bullet takeaways, 3) Practical next action steps:\n\n${input}`,
  },
];

interface PipelineStepSpec {
  id: string;
  label: string;
  buildPrompt: (topic: string, prevOutputs: string[], lang: StudioLanguage) => string;
}

const ULTRA_PIPELINE_6: PipelineStepSpec[] = [
  {
    id: "idea-hook",
    label: "1. Idea & Viral Hook Doctor",
    buildPrompt: (topic, _prev, lang) =>
      `Step 1 — Idea & Viral Hook Doctor. For topic "${topic}", write in ${lang}: a viral core angle, retention score estimate for the premise, and 3 scroll-stopping 3-second opening hooks.`,
  },
  {
    id: "script",
    label: "2. Hindi Voiceover Script",
    buildPrompt: (topic, prev, lang) =>
      `Step 2 — Voiceover Script Agent. Chain context from Step 1:\n${(prev[0] || "").slice(0, 900)}\n\nWrite a complete retention-focused ${lang} voiceover script (45–75s) for "${topic}" with scene beats and ending CTA.`,
  },
  {
    id: "sfx-bgm",
    label: "3. SFX & BGM Director",
    buildPrompt: (topic, prev, lang) =>
      `Step 3 — SFX & BGM Director. Chain context from Script:\n${(prev[1] || "").slice(0, 950)}\n\nMap timestamped SFX cues (whoosh, riser, laugh, punch) and BGM mood shifts in ${lang} for "${topic}".`,
  },
  {
    id: "scenes",
    label: "4. 3D Scene Director (Storyboard Cards)",
    buildPrompt: (topic, prev, lang) =>
      `Step 4 — 3D Scene Director. Chain context from Script:\n${(prev[1] || "").slice(0, 950)}\n\nCreate 4 numbered 3D storyboard scenes for "${topic}" with Duration, Camera Angle, Lighting, Character Action, exact ${lang} Dialogue, and ready-to-copy English Google Flow / Veo 3.1 prompt.`,
  },
  {
    id: "thumbnail",
    label: "5. Thumbnail Concept & Text",
    buildPrompt: (topic, prev, lang) =>
      `Step 5 — Thumbnail Concept Agent. Context:\n${(prev[0] || "").slice(0, 450)}\n\nDesign 2 high-CTR thumbnail concepts in ${lang} for "${topic}" with exact bold 2–4 word text overlay, subject layout, contrast colors, and an English AI image prompt.`,
  },
  {
    id: "seo-comment",
    label: "6. Viral Title, Description, Hashtags & Pinned Comment",
    buildPrompt: (topic, prev, lang) =>
      `Step 6 — Viral SEO & Community Pack. Context:\n${(prev[1] || "").slice(0, 500)}\n\nFor "${topic}" in ${lang}, deliver: 5 high-CTR viral titles, a clean SEO description, 12 tags, 8 hashtags, and 1 witty Pinned Comment to boost replies.`,
  },
];

function extractHtmlBlock(text: string): string {
  const htmlMatch = text.match(/```(?:html|htm)\s*([\s\S]*?)```/i);
  if (htmlMatch?.[1]?.trim()) return htmlMatch[1].trim();
  const anyBlock = text.match(/```\s*(<!doctype[\s\S]*?)```/i);
  if (anyBlock?.[1]?.trim()) return anyBlock[1].trim();
  if (text.includes("<html") || text.includes("<!DOCTYPE")) return text.trim();
  return "";
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

interface AgentsHubViewProps {
  language: StudioLanguage;
  channelName: string;
  niche: string;
  memoryVault: MemoryVaultData;
  onSaveHistory?: (entry: Omit<HistoryItem, "id" | "createdAt">) => void;
  onSendToThumbnail?: (headline: string, subline: string, previewTitle: string) => void;
}

export const AgentsHubView: React.FC<AgentsHubViewProps> = ({
  language,
  channelName,
  niche,
  memoryVault,
  onSaveHistory,
  onSendToThumbnail,
}) => {
  // Custom Agents Builder State
  const [customAgents, setCustomAgents] = useState<CustomAgentDef[]>(() => loadCustomAgents());
  const [builderOpen, setBuilderOpen] = useState(false);
  const [cName, setCName] = useState("");
  const [cEmoji, setCEmoji] = useState("🤖");
  const [cRole, setCRole] = useState("");
  const [cPrompt, setCPrompt] = useState("");

  // Auto-Pilot 6-Step Pipeline State
  const [pilotTopic, setPilotTopic] = useState("");
  const [pilotLang, setPilotLang] = useState<StudioLanguage>(language);
  const [pilotRunning, setPilotRunning] = useState(false);
  const [pilotPaused, setPilotPaused] = useState(false);
  const [pilotStepIdx, setPilotStepIdx] = useState<number>(-1);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [pilotOutputs, setPilotOutputs] = useState<
    Array<{ label: string; text: string; status: "pending" | "running" | "done" | "error" | "stopped" }>
  >([]);
  const [pilotError, setPilotError] = useState("");
  const [pipelineHistory, setPipelineHistory] = useState<PipelineHistoryEntry[]>(() =>
    loadPipelineHistory()
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const cancelRef = useRef(false);
  const pausedRef = useRef(false);

  // Active Specialist Agent Modal
  const [activeAgent, setActiveAgent] = useState<AgentSpec | null>(null);
  const [agentInput, setAgentInput] = useState("");
  const [agentLoading, setAgentLoading] = useState(false);
  const [agentOutput, setAgentOutput] = useState("");
  const [agentError, setAgentError] = useState("");

  // Quiz State
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  useEffect(() => {
    if (!pilotRunning || pilotPaused) return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [pilotRunning, pilotPaused]);

  const allAgents: AgentSpec[] = [
    ...CORE_15_AGENTS,
    ...customAgents.map((ca) => ({
      id: `custom-${ca.id}` as AgentId,
      customId: ca.id,
      title: ca.name,
      subtitle: ca.role,
      group: "Custom Agent",
      icon: Sparkles,
      emoji: ca.emoji,
      isCustom: true,
      placeholder: `Ask ${ca.name}...`,
      promptTemplate: (input: string, lang: StudioLanguage) =>
        `${ca.systemPrompt}\n\nRespond in ${lang} to:\n${input}`,
    })),
  ];

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      playUiSuccess();
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore
    }
  };

  const buildFullPackageText = () =>
    [
      "Future Verse AI — Ultra 6-Stage Pipeline Full Report",
      `Topic: ${pilotTopic.trim()}`,
      `Language: ${pilotLang}`,
      `Elapsed: ${formatTimer(elapsedSec)}`,
      `Generated: ${new Date().toLocaleString("en-IN")}`,
      "",
      ...pilotOutputs
        .filter((s) => s.text)
        .map(
          (s) =>
            `==============================\n${s.label}\n==============================\n${s.text}\n`
        ),
    ].join("\n");

  const downloadFile = (filename: string, content: string, type = "text/plain;charset=utf-8") => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    playUiSuccess();
  };

  const waitIfPaused = async () => {
    while (pausedRef.current && !cancelRef.current) {
      await new Promise((r) => setTimeout(r, 200));
    }
  };

  const runUltraPipeline = async () => {
    const clean = pilotTopic.trim();
    if (!clean || pilotRunning) return;
    playUiWhoosh();
    cancelRef.current = false;
    pausedRef.current = false;
    setPilotPaused(false);
    setElapsedSec(0);
    setPilotError("");
    setPilotRunning(true);

    setPilotOutputs(
      ULTRA_PIPELINE_6.map((s) => ({
        label: s.label,
        text: "",
        status: "pending",
      }))
    );

    const collectedTexts: string[] = [];
    for (let i = 0; i < ULTRA_PIPELINE_6.length; i++) {
      await waitIfPaused();
      if (cancelRef.current) {
        setPilotOutputs((prev) =>
          prev.map((item, idx) =>
            idx >= i && item.status === "pending" ? { ...item, status: "stopped" } : item
          )
        );
        break;
      }

      setPilotStepIdx(i);
      setPilotOutputs((prev) =>
        prev.map((item, idx) => (idx === i ? { ...item, status: "running" } : item))
      );

      try {
        const res = await askFutureVerseAssistant({
          message: ULTRA_PIPELINE_6[i].buildPrompt(clean, collectedTexts, pilotLang),
          language: pilotLang,
          channelName,
          niche,
          history: [],
          memoryVault,
          tone: "detailed",
        });

        if (cancelRef.current) {
          setPilotOutputs((prev) =>
            prev.map((item, idx) => (idx >= i ? { ...item, status: "stopped" } : item))
          );
          break;
        }

        collectedTexts.push(res.reply);
        setPilotOutputs((prev) =>
          prev.map((item, idx) =>
            idx === i ? { ...item, status: "done", text: res.reply } : item
          )
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Pipeline step failed";
        setPilotOutputs((prev) =>
          prev.map((item, idx) =>
            idx === i ? { ...item, status: "error", text: msg } : item
          )
        );
        setPilotError(`${ULTRA_PIPELINE_6[i].label} failed: ${msg}`);
        break;
      }
    }

    setPilotRunning(false);
    setPilotPaused(false);
    setPilotStepIdx(-1);

    if (!cancelRef.current && collectedTexts.length > 0) {
      playUiSuccess();
      const fullReport = collectedTexts.join("\n\n---\n\n");
      setPipelineHistory(
        addPipelineHistory({
          topic: clean,
          language: pilotLang,
          completedCount: collectedTexts.length,
          fullText: fullReport,
        })
      );
      incrementUserStat("totalChats");
      onSaveHistory?.({
        category: "script",
        title: `Ultra Pipeline: ${clean.slice(0, 48)}`,
        subtitle: `${collectedTexts.length}/6 Agents · ${pilotLang}`,
        content: fullReport,
      });
    }
  };

  const regenerateStep = async (stepIndex: number) => {
    const clean = pilotTopic.trim();
    if (!clean || pilotRunning) return;
    playUiClick();
    setPilotOutputs((prev) =>
      prev.map((item, idx) => (idx === stepIndex ? { ...item, status: "running" } : item))
    );
    const prevTexts = pilotOutputs.map((o) => o.text);
    try {
      const res = await askFutureVerseAssistant({
        message: ULTRA_PIPELINE_6[stepIndex].buildPrompt(clean, prevTexts, pilotLang),
        language: pilotLang,
        channelName,
        niche,
        history: [],
        memoryVault,
        tone: "detailed",
      });
      setPilotOutputs((prev) =>
        prev.map((item, idx) =>
          idx === stepIndex ? { ...item, status: "done", text: res.reply } : item
        )
      );
      playUiSuccess();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to regenerate step";
      setPilotOutputs((prev) =>
        prev.map((item, idx) =>
          idx === stepIndex ? { ...item, status: "error", text: msg } : item
        )
      );
    }
  };

  const togglePause = () => {
    playUiClick();
    const next = !pilotPaused;
    pausedRef.current = next;
    setPilotPaused(next);
  };

  const stopOrResetPilot = () => {
    playUiClick();
    if (pilotRunning) {
      cancelRef.current = true;
      pausedRef.current = false;
      setPilotPaused(false);
    } else {
      setPilotOutputs([]);
      setPilotError("");
      setPilotStepIdx(-1);
      setElapsedSec(0);
    }
  };

  const handleSaveCustomAgent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim() || !cPrompt.trim()) return;
    const next = addCustomAgent({
      name: cName.trim(),
      emoji: cEmoji.trim() || "🤖",
      role: cRole.trim() || "Custom AI Specialist",
      systemPrompt: cPrompt.trim(),
    });
    setCustomAgents(next);
    setCName("");
    setCEmoji("🤖");
    setCRole("");
    setCPrompt("");
    setBuilderOpen(false);
    playUiSuccess();
  };

  const openAgent = (agent: AgentSpec) => {
    playUiClick();
    setActiveAgent(agent);
    setAgentInput("");
    setAgentOutput("");
    setAgentError("");
    setQuizQuestions([]);
    setQIndex(0);
    setSelectedOpt(null);
    setQuizScore(0);
    setQuizDone(false);
  };

  const runSpecialistAgent = async () => {
    if (!activeAgent) return;
    const clean = agentInput.trim();
    if (!clean || agentLoading) return;
    playUiWhoosh();
    setAgentLoading(true);
    setAgentError("");
    setAgentOutput("");

    try {
      if (activeAgent.isQuiz) {
        const data = await generateQuizQuestions({
          topic: clean,
          level: "medium",
          language: pilotLang,
        });
        setQuizQuestions(data.questions || []);
        setQIndex(0);
        setSelectedOpt(null);
        setQuizScore(0);
        setQuizDone(false);
        playUiSuccess();
      } else {
        const res = await askFutureVerseAssistant({
          message: activeAgent.promptTemplate(clean, pilotLang),
          language: pilotLang,
          channelName,
          niche,
          history: [],
          memoryVault,
          tone: "detailed",
        });
        setAgentOutput(res.reply);
        playUiSuccess();
        incrementUserStat("totalChats");
        onSaveHistory?.({
          category: activeAgent.isCodePreview ? "code" : "script",
          title: `${activeAgent.title}: ${clean.slice(0, 42)}`,
          subtitle: pilotLang,
          content: res.reply,
        });
      }
    } catch (err) {
      setAgentError(err instanceof Error ? err.message : "Agent request failed");
    } finally {
      setAgentLoading(false);
    }
  };

  const completedSteps = pilotOutputs.filter((s) => s.status === "done").length;
  const progressPct =
    pilotOutputs.length > 0 ? Math.round((completedSteps / ULTRA_PIPELINE_6.length) * 100) : 0;
  const previewHtml = activeAgent?.isCodePreview ? extractHtmlBlock(agentOutput) : "";

  return (
    <div className="space-y-6 fv-reveal">
      {/* Upgraded 6-Stage Auto-Pilot Pipeline Hero Card */}
      <section className="fv-bento-card p-5 sm:p-7 space-y-5 relative overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-[2px] fv-rgb-strip pointer-events-none" />
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <p className="text-xs font-medium text-cyan-600 dark:text-cyan-300">
              Ultra 15-Agent Autonomous Studio v2.0 · Chain Memory Pipeline
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--fv-text)]">
              One topic to full production suite
            </h2>
            <p className="text-sm text-[var(--fv-text-muted)] leading-relaxed">
              Chains 6 agents in order: Viral Hook Doctor → Voiceover Script → SFX &amp; BGM Director → 3D Storyboard → Thumbnail Concept → SEO &amp; Pinned Comment.
            </p>
          </div>
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[var(--fv-surface-2)] border border-[var(--fv-border)] self-start sm:self-auto shrink-0">
            {(["Hindi", "Hinglish", "English"] as StudioLanguage[]).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => {
                  playUiClick();
                  setPilotLang(lang);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer fv-tactile whitespace-nowrap ${
                  pilotLang === lang
                    ? "bg-cyan-500 text-slate-950 font-semibold"
                    : "text-[var(--fv-text-muted)] hover:text-[var(--fv-text)]"
                }`}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runUltraPipeline();
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            value={pilotTopic}
            onChange={(e) => setPilotTopic(e.target.value)}
            placeholder="e.g., Sheru Bhai 3D comedy video about cricket match"
            className="flex-1 min-w-0 px-4 py-3 rounded-xl bg-[var(--fv-surface-2)] border border-[var(--fv-border)] text-sm text-[var(--fv-text)] placeholder:text-[var(--fv-text-muted)] focus:border-cyan-400 focus:outline-none"
          />
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="submit"
              disabled={pilotRunning || !pilotTopic.trim()}
              className="flex-1 sm:flex-none px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:brightness-110 disabled:opacity-45 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer fv-tactile whitespace-nowrap min-h-[44px]"
            >
              {pilotRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              <span>{pilotRunning ? "Running..." : "RUN ALL ULTRA PIPELINE"}</span>
            </button>
            {pilotRunning && (
              <button
                type="button"
                onClick={togglePause}
                className="px-3.5 py-3 rounded-xl bg-[var(--fv-surface-2)] border border-[var(--fv-border)] text-sm font-medium text-[var(--fv-text)] flex items-center gap-1.5 cursor-pointer fv-tactile min-h-[44px]"
              >
                {pilotPaused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-400" />}
                <span>{pilotPaused ? "Resume" : "Pause"}</span>
              </button>
            )}
            {(pilotRunning || pilotOutputs.length > 0) && (
              <button
                type="button"
                onClick={stopOrResetPilot}
                className="px-3.5 py-3 rounded-xl bg-[var(--fv-surface-2)] border border-[var(--fv-border)] hover:border-rose-400/50 text-sm font-medium text-[var(--fv-text)] flex items-center gap-1.5 cursor-pointer fv-tactile whitespace-nowrap min-h-[44px]"
              >
                {pilotRunning ? <Square className="w-3.5 h-3.5 text-rose-400" /> : <RotateCcw className="w-3.5 h-3.5" />}
                <span>{pilotRunning ? "Stop" : "Reset"}</span>
              </button>
            )}
          </div>
        </form>

        {/* Live Progress Bar & Timer */}
        {pilotOutputs.length > 0 && (
          <div className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[var(--fv-text-muted)] tabular-nums">
                <span>
                  {pilotRunning
                    ? pilotPaused
                      ? `Paused at step ${Math.min(pilotStepIdx + 1, ULTRA_PIPELINE_6.length)}`
                      : `Step ${Math.min(pilotStepIdx + 1, ULTRA_PIPELINE_6.length)} of ${ULTRA_PIPELINE_6.length}`
                    : `${completedSteps} of ${ULTRA_PIPELINE_6.length} completed`}
                  {" · "}
                  <span className="font-mono">{formatTimer(elapsedSec)}</span>
                </span>
                <span className="font-mono font-semibold text-cyan-600 dark:text-cyan-300">
                  {progressPct}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[var(--fv-surface-2)] overflow-hidden">
                <div
                  className="h-full fv-rgb-strip transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {pilotError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-200 flex items-center justify-between gap-3"
              >
                <span>{pilotError}</span>
                <button
                  type="button"
                  onClick={() => void runUltraPipeline()}
                  className="px-3 py-1.5 rounded-lg bg-rose-500/20 font-semibold cursor-pointer whitespace-nowrap"
                >
                  Retry
                </button>
              </div>
            )}

            <div className="space-y-3">
              {pilotOutputs.map((step, idx) => (
                <div
                  key={ULTRA_PIPELINE_6[idx].id}
                  className="rounded-xl border border-[var(--fv-border)] bg-[var(--fv-surface-2)]/65 p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {step.status === "running" && (
                        <Loader2 className="w-4 h-4 text-cyan-500 animate-spin shrink-0" />
                      )}
                      {step.status === "done" && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      )}
                      {step.status === "error" && (
                        <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
                      )}
                      <h3 className="text-sm font-semibold text-[var(--fv-text)] truncate">
                        {step.label}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {!pilotRunning && (step.status === "done" || step.status === "error") && (
                        <button
                          type="button"
                          onClick={() => void regenerateStep(idx)}
                          className="px-2 py-1 rounded-lg bg-[var(--fv-surface)] border border-[var(--fv-border)] text-[11px] text-[var(--fv-text-muted)] hover:text-cyan-400 flex items-center gap-1 cursor-pointer fv-tactile"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Regenerate</span>
                        </button>
                      )}
                      {step.text && step.status === "done" && (
                        <button
                          type="button"
                          onClick={() => void copyText(`step-${idx}`, step.text)}
                          className="px-2.5 py-1 rounded-lg bg-[var(--fv-surface)] border border-[var(--fv-border)] text-[11px] font-medium text-[var(--fv-text-muted)] hover:text-[var(--fv-text)] flex items-center gap-1 cursor-pointer fv-tactile"
                        >
                          {copiedKey === `step-${idx}` ? (
                            <Check className="w-3 h-3 text-emerald-500" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedKey === `step-${idx}` ? "Copied" : "Copy"}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  {step.text && (
                    <pre className="whitespace-pre-wrap break-words font-sans text-xs sm:text-sm text-[var(--fv-text)] leading-relaxed">
                      {step.text}
                    </pre>
                  )}
                </div>
              ))}
            </div>

            {completedSteps > 0 && !pilotRunning && (
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => void copyText("full-pack", buildFullPackageText())}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer fv-tactile"
                >
                  {copiedKey === "full-pack" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedKey === "full-pack" ? "Copied Full Package!" : "Copy Full Package"}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(
                      `future-verse-ultra-report-${Date.now()}.txt`,
                      buildFullPackageText()
                    )
                  }
                  className="px-4 py-2.5 rounded-xl bg-[var(--fv-surface-2)] border border-[var(--fv-border)] hover:border-cyan-400/50 text-[var(--fv-text)] text-xs sm:text-sm font-medium flex items-center gap-2 cursor-pointer fv-tactile"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Full Report (.txt)</span>
                </button>
                {onSendToThumbnail && (
                  <button
                    type="button"
                    onClick={() => {
                      playUiClick();
                      onSendToThumbnail(
                        pilotTopic.trim().slice(0, 22).toUpperCase() || "VIRAL VIDEO",
                        "MUST WATCH 2026",
                        pilotTopic.trim()
                      );
                    }}
                    className="px-4 py-2.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-700 dark:text-amber-200 text-xs sm:text-sm font-medium flex items-center gap-2 cursor-pointer fv-tactile"
                  >
                    <ImageIcon className="w-4 h-4" />
                    <span>Send to Thumbnail Studio</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      <SectionCurveDivider />

      {/* 15 Specialist Agents + Custom Agent Builder */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 px-1">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--fv-text)]">
              15 Specialist Agents {customAgents.length > 0 ? `+ ${customAgents.length} Custom` : ""}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--fv-text-muted)]">
              Tap any card to launch its focused workspace or build your own agent
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              playUiClick();
              setBuilderOpen((v) => !v);
            }}
            className="px-3.5 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-xs font-semibold text-cyan-700 dark:text-cyan-200 flex items-center gap-1.5 cursor-pointer fv-tactile whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+ New Agent</span>
          </button>
        </div>

        {/* Custom Agent Builder Drawer */}
        {builderOpen && (
          <form
            onSubmit={handleSaveCustomAgent}
            className="fv-bento-card p-5 space-y-3 border-cyan-400/40 fv-reveal"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[var(--fv-text)]">
                Custom Agent Builder (Saved in localStorage)
              </h3>
              <button
                type="button"
                onClick={() => setBuilderOpen(false)}
                className="p-1 text-[var(--fv-text-muted)] hover:text-[var(--fv-text)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-[80px_1fr_1fr] gap-2.5">
              <input
                type="text"
                value={cEmoji}
                onChange={(e) => setCEmoji(e.target.value.slice(0, 4))}
                placeholder="🤖"
                className="px-3 py-2 rounded-xl bg-[var(--fv-surface-2)] border border-[var(--fv-border)] text-center text-lg focus:border-cyan-400 focus:outline-none"
              />
              <input
                type="text"
                required
                value={cName}
                onChange={(e) => setCName(e.target.value)}
                placeholder="Agent Name (e.g., Fitness Coach)"
                className="px-3 py-2 rounded-xl bg-[var(--fv-surface-2)] border border-[var(--fv-border)] text-sm text-[var(--fv-text)] focus:border-cyan-400 focus:outline-none"
              />
              <input
                type="text"
                value={cRole}
                onChange={(e) => setCRole(e.target.value)}
                placeholder="Short Role (e.g., Diet & Workout planner)"
                className="px-3 py-2 rounded-xl bg-[var(--fv-surface-2)] border border-[var(--fv-border)] text-sm text-[var(--fv-text)] focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <textarea
              rows={2}
              required
              value={cPrompt}
              onChange={(e) => setCPrompt(e.target.value)}
              placeholder="System Prompt: Describe how this custom agent should behave..."
              className="w-full px-3 py-2 rounded-xl bg-[var(--fv-surface-2)] border border-[var(--fv-border)] text-sm text-[var(--fv-text)] focus:border-cyan-400 focus:outline-none resize-none"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 text-white text-xs font-semibold cursor-pointer fv-tactile"
            >
              Save Custom Agent
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch">
          {allAgents.map((agent) => {
            const Icon = agent.icon;
            return (
              <div
                key={agent.id}
                className={`fv-bento-card fv-tactile relative p-5 flex flex-col justify-between gap-4 min-h-[140px] ${
                  agent.spanWide ? "sm:col-span-2 lg:col-span-2" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => openAgent(agent)}
                  className="text-left flex flex-col justify-between gap-4 flex-1 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3 w-full">
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/12 border border-cyan-400/25 flex items-center justify-center text-cyan-600 dark:text-cyan-300 shrink-0 text-lg">
                      {agent.isCustom ? agent.emoji : <Icon className="w-5 h-5" />}
                    </div>
                    <span className="text-[11px] font-medium text-[var(--fv-text-muted)]">
                      {agent.group}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-semibold text-[var(--fv-text)]">
                      {agent.title}
                    </h3>
                    <p className="text-xs text-[var(--fv-text-muted)] leading-relaxed">
                      {agent.subtitle}
                    </p>
                  </div>
                </button>
                {agent.isCustom && agent.customId && (
                  <button
                    type="button"
                    aria-label="Delete custom agent"
                    onClick={() => setCustomAgents(deleteCustomAgent(agent.customId!))}
                    className="absolute bottom-4 right-4 p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Local Pipeline Run History */}
      {pipelineHistory.length > 0 && (
        <section className="fv-bento-card p-5 space-y-3">
          <h3 className="font-display text-sm font-bold text-[var(--fv-text)]">
            Recent Pipeline Runs
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {pipelineHistory.slice(0, 6).map((h) => (
              <div
                key={h.id}
                className="rounded-xl border border-[var(--fv-border)] bg-[var(--fv-surface-2)]/60 p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--fv-text)] truncate">{h.topic}</p>
                  <p className="text-[10px] text-[var(--fv-text-muted)]">
                    {h.completedCount}/6 steps · {h.language}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText(`ph-${h.id}`, h.fullText)}
                  className="px-2 py-1 rounded-lg bg-[var(--fv-surface)] border border-[var(--fv-border)] text-[10px] text-[var(--fv-text)] cursor-pointer shrink-0"
                >
                  {copiedKey === `ph-${h.id}` ? "Copied" : "Copy"}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Specialist Agent Modal (Liquid Glass 2.0) */}
      {activeAgent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/65 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={activeAgent.title}
          onClick={() => setActiveAgent(null)}
        >
          <div
            className="fv-liquid-glass fv-reveal w-full max-w-3xl max-h-[88vh] rounded-2xl flex flex-col overflow-hidden text-[var(--fv-text)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[var(--fv-border)] flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="text-[11px] text-[var(--fv-text-muted)]">{activeAgent.group}</p>
                <h3 className="font-display text-lg font-bold text-[var(--fv-text)] truncate">
                  {activeAgent.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveAgent(null)}
                aria-label="Close agent"
                className="p-2 rounded-xl text-[var(--fv-text-muted)] hover:text-[var(--fv-text)] hover:bg-[var(--fv-surface-2)] cursor-pointer fv-tactile"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runSpecialistAgent();
                }}
                className="space-y-3"
              >
                <textarea
                  rows={3}
                  value={agentInput}
                  onChange={(e) => setAgentInput(e.target.value)}
                  placeholder={activeAgent.placeholder}
                  className="w-full px-4 py-3 rounded-xl bg-[var(--fv-surface-2)] border border-[var(--fv-border)] text-sm text-[var(--fv-text)] placeholder:text-[var(--fv-text-muted)] focus:border-cyan-400 focus:outline-none resize-none"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[var(--fv-text-muted)]">Language: {pilotLang}</span>
                  <button
                    type="submit"
                    disabled={agentLoading || !agentInput.trim()}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:brightness-110 disabled:opacity-45 text-white text-sm font-semibold flex items-center gap-2 cursor-pointer fv-tactile"
                  >
                    {agentLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                    <span>{agentLoading ? "Generating..." : "Run Agent"}</span>
                  </button>
                </div>
              </form>

              {agentError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-400/40 bg-rose-500/10 p-3.5 text-xs text-rose-700 dark:text-rose-200 flex items-center justify-between gap-3"
                >
                  <span>{agentError}</span>
                  <button
                    type="button"
                    onClick={() => void runSpecialistAgent()}
                    className="px-3 py-1 rounded-lg bg-rose-500/20 font-semibold cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {/* Interactive Quiz View */}
              {activeAgent.isQuiz && quizQuestions.length > 0 && !quizDone && (
                <div className="rounded-xl border border-[var(--fv-border)] bg-[var(--fv-surface-2)]/70 p-4 space-y-4">
                  <div className="flex items-center justify-between text-xs text-[var(--fv-text-muted)] tabular-nums">
                    <span>Question {qIndex + 1} / {quizQuestions.length}</span>
                    <span>Score: {quizScore}</span>
                  </div>
                  <p className="text-sm font-semibold text-[var(--fv-text)]">
                    {quizQuestions[qIndex].question}
                  </p>
                  <div className="space-y-2">
                    {quizQuestions[qIndex].options.map((opt, oi) => {
                      const answered = selectedOpt !== null;
                      const isCorrect = oi === quizQuestions[qIndex].correctIndex;
                      const isPicked = oi === selectedOpt;
                      let styleClass =
                        "bg-[var(--fv-surface)] border-[var(--fv-border)] text-[var(--fv-text)] hover:border-cyan-400/50";
                      if (answered) {
                        if (isCorrect)
                          styleClass =
                            "bg-emerald-500/18 border-emerald-400 text-emerald-700 dark:text-emerald-200";
                        else if (isPicked)
                          styleClass =
                            "bg-rose-500/18 border-rose-400 text-rose-700 dark:text-rose-200";
                      }
                      return (
                        <button
                          key={oi}
                          type="button"
                          disabled={answered}
                          onClick={() => {
                            playUiClick();
                            setSelectedOpt(oi);
                            if (oi === quizQuestions[qIndex].correctIndex) {
                              setQuizScore((s) => s + 1);
                              playUiSuccess();
                            }
                          }}
                          className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm transition-colors cursor-pointer ${styleClass}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {selectedOpt !== null && (
                    <div className="space-y-2.5 pt-1">
                      <p className="text-xs text-[var(--fv-text-muted)]">
                        {quizQuestions[qIndex].explanation}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          if (qIndex + 1 >= quizQuestions.length) {
                            setQuizDone(true);
                            recordQuizResult(quizScore);
                          } else {
                            setQIndex((i) => i + 1);
                            setSelectedOpt(null);
                          }
                        }}
                        className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 text-xs font-semibold cursor-pointer fv-tactile"
                      >
                        {qIndex + 1 >= quizQuestions.length ? "Finish Quiz" : "Next Question"}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {activeAgent.isQuiz && quizDone && (
                <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-5 text-center space-y-2">
                  <Trophy className="w-8 h-8 text-amber-400 mx-auto" />
                  <p className="text-base font-bold text-[var(--fv-text)]">
                    Score: {quizScore} / {quizQuestions.length}
                  </p>
                  <p className="text-xs text-[var(--fv-text-muted)]">
                    Saved to your Creator Profile &amp; Badges.
                  </p>
                </div>
              )}

              {/* Sandboxed Live HTML Preview */}
              {previewHtml && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-cyan-600 dark:text-cyan-300 flex items-center gap-1.5">
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Live Sandboxed Preview</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        downloadFile(
                          `future-verse-app-${Date.now()}.html`,
                          previewHtml,
                          "text/html;charset=utf-8"
                        )
                      }
                      className="px-3 py-1 rounded-lg bg-[var(--fv-surface-2)] border border-[var(--fv-border)] text-xs font-medium text-[var(--fv-text)] flex items-center gap-1 cursor-pointer fv-tactile"
                    >
                      <Download className="w-3 h-3" />
                      <span>Download .html</span>
                    </button>
                  </div>
                  <iframe
                    title={`${activeAgent.title} Live Preview`}
                    sandbox="allow-scripts"
                    srcDoc={previewHtml}
                    className="w-full h-[340px] rounded-xl border border-[var(--fv-border)] bg-white"
                  />
                </div>
              )}

              {agentOutput && (
                <div className="rounded-xl border border-[var(--fv-border)] bg-[var(--fv-surface-2)]/65 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--fv-text-muted)]">
                      Agent Output
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void copyText("agent-out", agentOutput)}
                        className="px-2.5 py-1 rounded-lg bg-[var(--fv-surface)] border border-[var(--fv-border)] text-[11px] font-medium text-[var(--fv-text)] flex items-center gap-1 cursor-pointer fv-tactile"
                      >
                        {copiedKey === "agent-out" ? (
                          <Check className="w-3 h-3 text-emerald-500" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedKey === "agent-out" ? "Copied" : "Copy"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadFile(`fv-${activeAgent.id}-${Date.now()}.txt`, agentOutput)
                        }
                        className="px-2.5 py-1 rounded-lg bg-[var(--fv-surface)] border border-[var(--fv-border)] text-[11px] font-medium text-[var(--fv-text)] flex items-center gap-1 cursor-pointer fv-tactile"
                      >
                        <Download className="w-3 h-3" />
                        <span>.txt</span>
                      </button>
                    </div>
                  </div>
                  <pre className="whitespace-pre-wrap break-words font-sans text-xs sm:text-sm text-[var(--fv-text)] leading-relaxed">
                    {agentOutput}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
