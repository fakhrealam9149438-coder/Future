import React, { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Compass,
  Folder,
  Globe,
  Languages,
  Share2,
  Star,
  Swords,
  ArrowRight,
  Box,
  Brain,
  Check,
  Clapperboard,
  Code2,
  Copy,
  Download,
  FileText,
  Flame,
  GraduationCap,
  History,
  Mic,
  MicOff,
  Minimize2,
  Maximize2,
  PanelLeftClose,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Undo2,
  UserCheck,
  Volume2,
  VolumeX,
  Wand2,
  X,
  Youtube,
} from "lucide-react";
import {
  AssistantAction,
  ChatAttachment,
  ChatFolderId,
  ChatMessage,
  ChatModelId,
  ChatPersonaId,
  ChatSession,
  CompanionMood,
  HistoryItem,
  MemoryFact,
  MemoryVaultData,
  RememberMeProfile,
  ReplyLengthMode,
  StudioLanguage,
  StudioSettings,
  VideoPackage,
  VoiceEffectId,
  VoiceGender,
} from "../types/studio";
import { incrementUserStat } from "../utils/badgesStore";
import {
  createNewSession,
  deriveSessionTitle,
  exportChatSessionAsTxt,
  loadActiveSessionId,
  loadChatSessions,
  loadRememberMeProfile,
  saveActiveSessionId,
  saveChatSessions,
  saveRememberMeProfile,
} from "../utils/chatSessionsStore";
import { useLiveDevConfig } from "../utils/devConfigStore";
import {
  askFutureVerseAssistant,
  callOpenRouterDirect,
  generateVideoPackageDirect,
} from "../utils/geminiClient";
import {
  formatVoiceOptionLabel,
  loadVoiceEffect,
  resolveVoicePlaybackConfig,
  saveVoiceEffect,
  sortVoicesForSelector,
  speakWithStudioVoice,
  stopStudioVoice,
  VOICE_EFFECT_PRESETS,
} from "../utils/hindiVoice";
import { extractLocalUserHints } from "../utils/memoryVault";
import { formatReplyPunctuation } from "../utils/replyFormatter";
import { generateAndDownloadShareCard } from "../utils/shareCard";
import { useSpeechToText } from "../utils/speechToText";
import { playUiClick, playUiSuccess } from "../utils/uiSound";
import { useDailyUsage } from "../utils/usageLimits";
import { detectPhotoIntent, detectVideoIntent } from "../utils/videoIntent";
import { useWorkspaceStore } from "../utils/workspaceStore";
import { CodeBlockWithPlayground } from "./CodeBlockWithPlayground";
import { CompanionFace } from "./CompanionFace";
import { FutureVerseAvatar } from "./FutureVerseAvatar";
import { LiveRgbWaveform } from "./LiveRgbWaveform";

interface VoiceAssistantViewProps {
  settings: StudioSettings;
  memoryVault: MemoryVaultData;
  onUpdateMemoryVault: (updater: (prev: MemoryVaultData) => MemoryVaultData) => void;
  onOpenMemoryVault: () => void;
  onOpenExtras?: (mode: "quiz" | "story" | "profile" | "whatsnew") => void;
  onChangeLanguage: (lang: StudioLanguage) => void;
  onChangeVoiceName: (voiceName: string) => void;
  onChangeVoiceGender: (gender: VoiceGender) => void;
  onSendVideoPackageTo4D: (pkg: VideoPackage) => void;
  onExecuteAction: (action: AssistantAction) => void;
  onSaveHistory?: (entry: Omit<HistoryItem, "id" | "createdAt">) => void;
  onSpeakingChange?: (speaking: boolean) => void;
  onTranslateText?: (text: string) => void;
}

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
    length: number;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
}

const LANGUAGE_LABELS: Record<StudioLanguage, string> = {
  Hindi: "हिंदी",
  Hinglish: "हिंग्लिश",
  English: "इंग्लिश",
};

const QUICK_COMMANDS: Array<{ label: string; prompt: string; lang?: StudioLanguage }> = [
  {
    label: "भविष्य के शहर पर वीडियो बनाओ",
    prompt: "भविष्य के मुंबई शहर में बारिश की रात पर एक 3D YouTube Short वीडियो बनाना है",
    lang: "Hindi",
  },
  {
    label: "AI टूल्स पर टाइटल और स्क्रिप्ट",
    prompt: "सोलो यूट्यूबर्स के लिए 5 मुफ्त AI टूल्स पर वायरल टाइटल और स्क्रिप्ट तैयार करो",
    lang: "Hindi",
  },
  {
    label: "फोटो जनरेटर खोलो",
    prompt: "4K फोटो जनरेटर खोलो",
    lang: "Hindi",
  },
  {
    label: "3 वायरल Shorts आइडिया बताओ",
    prompt: "मुझे हिंदी YouTube Shorts के लिए 3 तेज़ वायरल होने वाले आइडिया बताओ",
    lang: "Hindi",
  },
];

const PERSONA_OPTIONS: Array<{
  id: Exclude<ChatPersonaId, "default">;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}> = [
  { id: "teacher", label: "Teacher Mode", icon: GraduationCap, accent: "text-amber-300 border-amber-400/45 bg-amber-500/15" },
  { id: "coder", label: "Coder Mode", icon: Code2, accent: "text-cyan-300 border-cyan-400/45 bg-cyan-500/15" },
  { id: "creator", label: "YouTube Creator", icon: Youtube, accent: "text-rose-300 border-rose-400/45 bg-rose-500/15" },
  { id: "roast", label: "Roast / Fun", icon: Flame, accent: "text-fuchsia-300 border-fuchsia-400/45 bg-fuchsia-500/15" },
];

const SPEED_OPTIONS = [1, 1.25, 1.5] as const;

const TAB_LABELS_HI: Record<string, string> = {
  assistant: "वॉइस असिस्टेंट",
  code: "Code Studio",
  photo: "फोटो जनरेटर",
  seo: "YouTube SEO",
  metadata: "टाइटल और स्क्रिप्ट",
  video: "वीडियो मेकर",
  scene4d: "20s 3D/4D स्टूडियो",
  thumbnail: "थंबनेल स्टूडियो",
  planner: "प्लानर और एक्सपोर्ट हब",
  memory: "मेमोरी वॉल्ट (Memory)",
};

const MODEL_OPTIONS: Array<{ id: ChatModelId; label: string; badge: string }> = [
  { id: "gemini", label: "Gemini 3.5 Flash Lite (Default)", badge: "Gemini" },
  { id: "openrouter/free", label: "OpenRouter Auto Free", badge: "OpenRouter Free" },
];

const ATTACHMENT_QUICK_CHIPS = [
  "Ise Solve Karo",
  "Aasan Bhasha Mein Samjhao",
  "Summary Banao",
];

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const HANDS_FREE_KEY = "fv_hands_free_voice_v1";
const SPEECH_SPEED_KEY = "fv_tts_speed_v1";
const DRAFT_KEY = "fv_chat_draft_v3";

function safeSourceUrl(raw: string): string {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "";
  } catch {
    return "";
  }
}

export const VoiceAssistantView: React.FC<VoiceAssistantViewProps> = ({
  settings,
  memoryVault,
  onUpdateMemoryVault,
  onOpenMemoryVault,
  onOpenExtras,
  onChangeLanguage,
  onChangeVoiceName,
  onChangeVoiceGender,
  onSendVideoPackageTo4D,
  onExecuteAction,
  onSaveHistory,
  onSpeakingChange,
  onTranslateText,
}) => {
  const { isDevMode } = useDailyUsage();
  const { config: liveConfig } = useLiveDevConfig();
  const { templates, favorites, addTemplate, deleteTemplate, toggleFavorite } = useWorkspaceStore();

  const [folderFilter, setFolderFilter] = useState<ChatFolderId | "all">("all");
  const [addingTemplate, setAddingTemplate] = useState(false);
  const [tplLabel, setTplLabel] = useState("");
  const [tplPrompt, setTplPrompt] = useState("");
  const [improvingPrompt, setImprovingPrompt] = useState(false);

  // Multi-session Chat History (localStorage)
  const [sessions, setSessions] = useState<ChatSession[]>(() =>
    loadChatSessions(memoryVault.chatHistory)
  );
  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    const initialList = loadChatSessions(memoryVault.chatHistory);
    const savedId = loadActiveSessionId(initialList[0].id);
    return initialList.some((s) => s.id === savedId) ? savedId : initialList[0].id;
  });
  const [historySidebarOpen, setHistorySidebarOpen] = useState(false);

  const activeSession = sessions.find((s) => s.id === activeSessionId) || sessions[0];
  const messages = activeSession?.messages || memoryVault.chatHistory;

  // Remember Me Personal Profile
  const [rememberMe, setRememberMe] = useState<RememberMeProfile>(() => {
    const loaded = loadRememberMeProfile();
    return {
      userName: loaded.userName,
      channelName: loaded.channelName || settings.channelName || "",
      preferredLanguage: loaded.preferredLanguage || settings.language || "Hindi",
    };
  });
  const [rememberDrawerOpen, setRememberDrawerOpen] = useState(false);
  const [rememberSavedToast, setRememberSavedToast] = useState(false);

  // Persona / Mood & Hands-Free & TTS Speed
  const [persona, setPersona] = useState<ChatPersonaId>("default");
  const [handsFree, setHandsFree] = useState<boolean>(() => {
    try {
      return localStorage.getItem(HANDS_FREE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const [speechSpeed, setSpeechSpeed] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(SPEECH_SPEED_KEY));
      return SPEED_OPTIONS.includes(saved as (typeof SPEED_OPTIONS)[number]) ? saved : 1;
    } catch {
      return 1;
    }
  });

  const [inputText, setInputText] = useState<string>(() => {
    try {
      return localStorage.getItem(DRAFT_KEY) || "";
    } catch {
      return "";
    }
  });
  const [toneLevel, setToneLevel] = useState<0 | 1 | 2>(1); // 0=Short, 1=Medium, 2=Detailed
  const [webSearchEnabled, setWebSearchEnabled] = useState(false);
  const [battleMode, setBattleMode] = useState(false);
  const [voiceEffect, setVoiceEffect] = useState<VoiceEffectId>(() => loadVoiceEffect());
  const [textDoc, setTextDoc] = useState<{ name: string; content: string; sizeBytes: number } | null>(null);
  const [sharingMsgId, setSharingMsgId] = useState<string | null>(null);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [thinkingMode, setThinkingMode] = useState<"chat" | "video">("chat");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const promptInputRef = useRef<HTMLInputElement>(null);
  const lastFailedPromptRef = useRef<string>("");

  useEffect(() => {
    onSpeakingChange?.(isSpeaking);
  }, [isSpeaking, onSpeakingChange]);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [speechLevel, setSpeechLevel] = useState(0.75);
  const [mood, setMood] = useState<CompanionMood>("neutral");
  const [muted, setMuted] = useState(!settings.autoSpeak || !liveConfig.features.voiceOutput);
  const [errorMsg, setErrorMsg] = useState("");
  const [speechSupported, setSpeechSupported] = useState(true);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<ChatModelId>(liveConfig.defaultModel || "gemini");
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const speakTimerRef = useRef<number | null>(null);
  const baseInputBeforeDictationRef = useRef("");
  const latestInlineTranscriptRef = useRef("");
  const wasInlineListeningRef = useRef(false);
  const sendMessageRef = useRef<(text: string, opts?: { overrideLang?: StudioLanguage; replyLength?: ReplyLengthMode; forceSpeak?: boolean }) => Promise<void>>(async () => {});

  const inlineMic = useSpeechToText({
    initialLang: "hi-IN",
    onResult: (transcript) => {
      const prefix = baseInputBeforeDictationRef.current
        ? `${baseInputBeforeDictationRef.current} `
        : "";
      const combined = `${prefix}${transcript}`.trim();
      latestInlineTranscriptRef.current = combined;
      setInputText(combined);
    },
  });

  // Sync live dev default model when updated in Dev Panel
  useEffect(() => {
    setSelectedModel(liveConfig.defaultModel || "gemini");
  }, [liveConfig.defaultModel]);

  useEffect(() => {
    setMuted(!settings.autoSpeak || !liveConfig.features.voiceOutput);
  }, [settings.autoSpeak, liveConfig.features.voiceOutput]);

  useEffect(() => {
    saveChatSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    if (activeSessionId) {
      saveActiveSessionId(activeSessionId);
    }
  }, [activeSessionId]);

  useEffect(() => {
    try {
      localStorage.setItem(HANDS_FREE_KEY, handsFree ? "true" : "false");
    } catch {
      // ignore
    }
  }, [handsFree]);

  useEffect(() => {
    try {
      localStorage.setItem(SPEECH_SPEED_KEY, String(speechSpeed));
    } catch {
      // ignore
    }
  }, [speechSpeed]);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, inputText);
    } catch {
      // ignore
    }
  }, [inputText]);

  useEffect(() => {
    saveVoiceEffect(voiceEffect);
  }, [voiceEffect]);

  // Hands-free auto-send when inline mic finishes listening
  useEffect(() => {
    if (wasInlineListeningRef.current && !inlineMic.isListening && handsFree) {
      const captured = latestInlineTranscriptRef.current.trim();
      if (captured) {
        latestInlineTranscriptRef.current = "";
        void sendMessageRef.current(captured, { forceSpeak: true });
      }
    }
    wasInlineListeningRef.current = inlineMic.isListening;
  }, [inlineMic.isListening, handsFree]);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    if (!win.SpeechRecognition && !win.webkitSpeechRecognition) {
      setSpeechSupported(false);
    }
    const loadVoices = () => {
      if ("speechSynthesis" in window) {
        setAvailableVoices(window.speechSynthesis.getVoices());
      }
    };
    loadVoices();
    if ("speechSynthesis" in window) {
      window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    }
    return () => {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
      }
      stopStudioVoice();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (speakTimerRef.current) {
        window.clearInterval(speakTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isThinking, activeSessionId]);

  const stopSpeaking = () => {
    stopStudioVoice();
    if (speakTimerRef.current) {
      window.clearInterval(speakTimerRef.current);
      speakTimerRef.current = null;
    }
    setIsSpeaking(false);
    setSpeakingMsgId(null);
  };

  const speakText = (text: string, lang: StudioLanguage, msgId?: string, force = false) => {
    if (!liveConfig.features.voiceOutput && !force) return;
    if (muted && !force) return;
    stopSpeaking();

    speakWithStudioVoice({
      text,
      settings,
      language: lang,
      speedMultiplier: speechSpeed,
      voiceEffect,
      onStart: () => {
        setIsSpeaking(true);
        setSpeakingMsgId(msgId || null);
        speakTimerRef.current = window.setInterval(() => {
          setSpeechLevel(0.5 + Math.random() * 0.5);
        }, 105);
      },
      onBoundary: () => {
        setSpeechLevel(0.68 + Math.random() * 0.32);
      },
      onEnd: () => {
        stopSpeaking();
      },
      onError: () => {
        stopSpeaking();
      },
    });
  };

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1600);
    } catch {
      // ignore clipboard error
    }
  };

  const updateActiveSessionMessages = (
    updater: (prev: ChatMessage[]) => ChatMessage[]
  ) => {
    setSessions((prev) =>
      prev.map((sess) => {
        if (sess.id !== activeSessionId) return sess;
        const nextMsgs = updater(sess.messages);
        return {
          ...sess,
          title: deriveSessionTitle(nextMsgs),
          messages: nextMsgs,
          updatedAt: new Date().toISOString(),
        };
      })
    );
  };

  const handleNewChat = () => {
    stopSpeaking();
    const fresh = createNewSession(liveConfig.welcomeMessage || undefined);
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
    setHistorySidebarOpen(false);
    setErrorMsg("");
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (remaining.length === 0) {
        const fresh = createNewSession(liveConfig.welcomeMessage || undefined);
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (id === activeSessionId) {
        setActiveSessionId(remaining[0].id);
      }
      return remaining;
    });
  };

  const handleSaveRememberMe = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: RememberMeProfile = {
      userName: rememberMe.userName.trim(),
      channelName: rememberMe.channelName.trim(),
      preferredLanguage: rememberMe.preferredLanguage,
    };
    setRememberMe(cleaned);
    saveRememberMeProfile(cleaned);

    const factsToAdd: MemoryFact[] = [];
    if (cleaned.userName) {
      factsToAdd.push({
        id: `rm-name-${Date.now()}`,
        text: `User ka naam ${cleaned.userName} hai.`,
        category: "संदर्भ",
        createdAt: new Date().toISOString().slice(0, 10),
      });
    }
    if (cleaned.channelName) {
      factsToAdd.push({
        id: `rm-ch-${Date.now() + 1}`,
        text: `User ke channel ka naam "${cleaned.channelName}" hai.`,
        category: "चैनल तथ्य",
        createdAt: new Date().toISOString().slice(0, 10),
      });
    }
    if (cleaned.preferredLanguage) {
      onChangeLanguage(cleaned.preferredLanguage);
    }

    if (factsToAdd.length > 0) {
      onUpdateMemoryVault((prev) => {
        const existingLower = new Set(prev.facts.map((f) => f.text.toLowerCase()));
        const unique = factsToAdd.filter((f) => !existingLower.has(f.text.toLowerCase()));
        if (unique.length === 0) return prev;
        return {
          ...prev,
          facts: [...unique, ...prev.facts],
          updatedAt: new Date().toISOString(),
        };
      });
    }
    setRememberSavedToast(true);
    window.setTimeout(() => {
      setRememberSavedToast(false);
      setRememberDrawerOpen(false);
    }, 800);
  };

  const handlePickAttachment = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const isTextDoc =
      file.type === "text/plain" ||
      file.type === "text/markdown" ||
      /\.(txt|md|csv|json|log)$/i.test(file.name);

    if (isTextDoc) {
      if (file.size > 2 * 1024 * 1024) {
        setErrorMsg("Notes/TXT file 2MB se chhoti honi chahiye.");
        return;
      }
      setErrorMsg("");
      const reader = new FileReader();
      reader.onload = () => {
        const content = typeof reader.result === "string" ? reader.result : "";
        setTextDoc({ name: file.name, content: content.slice(0, 18000), sizeBytes: file.size });
        setAttachment(null);
      };
      reader.readAsText(file);
      return;
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setErrorMsg("Sirf .jpg, .png, .webp, .pdf, .txt ya .md file upload karein.");
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setErrorMsg("File 5MB se chhoti honi chahiye.");
      return;
    }
    setErrorMsg("");
    setTextDoc(null);
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      const dataBase64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
      setAttachment({
        name: file.name,
        mimeType: file.type,
        dataBase64,
        previewUrl: file.type.startsWith("image/") ? result : undefined,
        sizeBytes: file.size,
      });
    };
    reader.onerror = () => {
      setErrorMsg("File read nahi ho payi. Dobara try karein.");
    };
    reader.readAsDataURL(file);
  };

  const sendMessage = async (
    textToSend: string,
    opts?: {
      overrideLang?: StudioLanguage;
      replyLength?: ReplyLengthMode;
      forceSpeak?: boolean;
      skipUserBubble?: boolean;
      continueFrom?: string;
    }
  ) => {
    const currentAttachment = opts?.skipUserBubble ? null : attachment;
    const currentDoc = opts?.skipUserBubble ? null : textDoc;
    const trimmed =
      textToSend.trim() ||
      (currentAttachment || currentDoc ? "Ise step-by-step solve aur explain karo." : "");
    if (!trimmed && !opts?.continueFrom) return;
    if (isThinking) return;

    const activeLang = opts?.overrideLang ?? settings.language;
    if (opts?.overrideLang && opts.overrideLang !== settings.language) {
      onChangeLanguage(opts.overrideLang);
    }

    const isPhotoRequest = !opts?.replyLength && !currentAttachment && detectPhotoIntent(trimmed);
    const isVideoRequest =
      !opts?.replyLength && !currentAttachment && !isPhotoRequest && detectVideoIntent(trimmed);

    setErrorMsg("");
    setInputText("");
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
    baseInputBeforeDictationRef.current = "";
    latestInlineTranscriptRef.current = "";
    setInterimTranscript("");
    if (!opts?.skipUserBubble) {
      setAttachment(null);
      setTextDoc(null);
    }
    stopSpeaking();

    const nowLabel = new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" });
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
      timestamp: nowLabel,
      attachmentName: currentAttachment?.name,
      attachmentPreview: currentAttachment?.previewUrl,
      attachmentMime: currentAttachment?.mimeType,
    };

    const localHints = opts?.skipUserBubble ? [] : extractLocalUserHints(trimmed);
    const mergedNewFacts: MemoryFact[] = localHints
      .filter(
        (h) => !memoryVault.facts.some((f) => f.text.trim().toLowerCase() === h.text.trim().toLowerCase())
      )
      .map((h, idx) => ({
        id: `fact-auto-${Date.now()}-${idx}`,
        text: h.text,
        category: h.category,
        createdAt: new Date().toISOString().slice(0, 10),
      }));

    const nextFacts = mergedNewFacts.length > 0 ? [...mergedNewFacts, ...memoryVault.facts] : memoryVault.facts;
    const nextHistory = opts?.skipUserBubble ? messages : [...messages, userMsg];

    if (!opts?.skipUserBubble) {
      updateActiveSessionMessages((prev) => [...prev, userMsg]);
      onUpdateMemoryVault((prev) => {
        const uniqueNew = mergedNewFacts.filter(
          (nf) => !prev.facts.some((f) => f.text.trim().toLowerCase() === nf.text.trim().toLowerCase())
        );
        return {
          ...prev,
          facts: uniqueNew.length > 0 ? [...uniqueNew, ...prev.facts] : prev.facts,
          chatHistory: [...prev.chatHistory, userMsg],
          updatedAt: new Date().toISOString(),
        };
      });
    }

    setIsThinking(true);
    setThinkingMode(isVideoRequest ? "video" : "chat");
    setMood("thinking");

    try {
      const vaultForRequest: MemoryVaultData = {
        ...memoryVault,
        facts: nextFacts,
        chatHistory: nextHistory,
      };

      if (isVideoRequest) {
        const videoData = await generateVideoPackageDirect({
          message: trimmed,
          language: activeLang,
          channelName: rememberMe.channelName || settings.channelName,
          niche: settings.channelNiche,
          defaultAspect: settings.defaultAspect,
          history: nextHistory.slice(-10).map((m) => ({ role: m.role, text: m.text })),
          memoryVault: vaultForRequest,
        });

        const remembered =
          typeof videoData.rememberedFact === "string" ? videoData.rememberedFact.trim() : "";

        const formattedVideoReply = formatReplyPunctuation(
          videoData.reply ||
            `आपका पूरा वीडियो पैकेज तैयार है: "${videoData.videoPackage.title}"। नीचे सीन प्रॉम्प्ट्स और हिंदी वॉइसओवर स्क्रिप्ट देखें। 🚀`
        );

        const botMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: formattedVideoReply,
          timestamp: new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" }),
          savedFactNote: remembered || undefined,
          videoPackage: videoData.videoPackage,
        };

        updateActiveSessionMessages((prev) => [...prev, botMsg]);
        onUpdateMemoryVault((prev) => {
          const alreadyHas =
            remembered &&
            prev.facts.some((f) => f.text.trim().toLowerCase() === remembered.toLowerCase());
          const newFact: MemoryFact | null =
            remembered && !alreadyHas
              ? {
                  id: `fact-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  text: remembered,
                  category: "संदर्भ",
                  createdAt: new Date().toISOString().slice(0, 10),
                }
              : null;

          return {
            ...prev,
            facts: newFact ? [newFact, ...prev.facts] : prev.facts,
            chatHistory: [...prev.chatHistory, botMsg],
            updatedAt: new Date().toISOString(),
          };
        });

        if (onSaveHistory) {
          onSaveHistory({
            category: "script",
            title: videoData.videoPackage.title || trimmed.slice(0, 48),
            subtitle: `Video Package · ${videoData.videoPackage.totalDuration}`,
            content: videoData.videoPackage.hindiVoiceoverScript || videoData.reply,
          });
        }

        setMood("excited");
        speakText(botMsg.text, activeLang, botMsg.id, Boolean(opts?.forceSpeak));
        return;
      }

      if (isPhotoRequest) {
        const botMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: "Bilkul! Photo Generator (4K / 3K / 2D) khol raha hoon — apna prompt daalo aur mast image banao ✨",
          timestamp: new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" }),
          actionLabel: "खोला गया: फोटो जनरेटर",
        };
        updateActiveSessionMessages((prev) => [...prev, botMsg]);
        onUpdateMemoryVault((prev) => ({
          ...prev,
          chatHistory: [...prev.chatHistory, botMsg],
          updatedAt: new Date().toISOString(),
        }));
        setMood("excited");
        speakText(botMsg.text, activeLang, botMsg.id, Boolean(opts?.forceSpeak));
        setTimeout(() => {
          onExecuteAction({ type: "open_tab", tab: "photo" });
        }, 600);
        return;
      }

      const toneLabel: "short" | "medium" | "detailed" =
        opts?.replyLength === "short"
          ? "short"
          : opts?.replyLength === "detailed"
          ? "detailed"
          : toneLevel === 0
          ? "short"
          : toneLevel === 2
          ? "detailed"
          : "medium";

      incrementUserStat("totalChats", 1);

      // Battle Mode: send simultaneously to Gemini & OpenRouter Free for side-by-side comparison
      if (battleMode && !currentAttachment && !opts?.continueFrom) {
        const [gemRes, orRes] = await Promise.allSettled([
          askFutureVerseAssistant({
            message: trimmed,
            language: activeLang,
            channelName: rememberMe.channelName || settings.channelName,
            niche: settings.channelNiche,
            history: nextHistory.slice(-10).map((m) => ({ role: m.role, text: m.text })),
            memoryVault: vaultForRequest,
            modelId: "gemini",
            persona,
            tone: toneLabel,
            webSearch: webSearchEnabled && liveConfig.features.webSearch,
            documentText: currentDoc?.content,
            documentName: currentDoc?.name,
            customSystemInstruction: liveConfig.customSystemInstruction,
            rememberMe,
          }),
          callOpenRouterDirect({
            prompt: trimmed,
            systemPrompt: `You are Future Verse AI developed by Ayan. Match the user's language (${activeLang}). Current date/time: ${new Date().toLocaleString("en-IN")}.`,
          }),
        ]);

        const geminiText = gemRes.status === "fulfilled" ? gemRes.value.reply : "";
        const geminiErr = gemRes.status === "rejected" ? (gemRes.reason instanceof Error ? gemRes.reason.message : "Gemini failed") : undefined;
        const orText = orRes.status === "fulfilled" ? orRes.value.reply : "";
        const orErr = orRes.status === "rejected" ? (orRes.reason instanceof Error ? orRes.reason.message : "OpenRouter failed") : undefined;

        const botMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: geminiText || orText || "Dono models se jawab nahi mila.",
          timestamp: new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" }),
          modelBadge: "Battle Mode (Gemini vs OpenRouter)",
          promptRef: trimmed,
          sources: gemRes.status === "fulfilled" ? gemRes.value.sources : undefined,
          battleReply: {
            gemini: geminiText,
            geminiModel: gemRes.status === "fulfilled" ? gemRes.value.modelUsed : "Gemini",
            geminiError: geminiErr,
            openrouter: orText,
            openrouterModel: orRes.status === "fulfilled" ? orRes.value.modelUsed : "OpenRouter Free",
            openrouterError: orErr,
          },
        };
        updateActiveSessionMessages((prev) => [...prev, botMsg]);
        setMood("excited");
        return;
      }

      const data = await askFutureVerseAssistant({
        message: trimmed,
        language: activeLang,
        channelName: rememberMe.channelName || settings.channelName,
        niche: settings.channelNiche,
        history: nextHistory.slice(-10).map((m) => ({ role: m.role, text: m.text })),
        memoryVault: vaultForRequest,
        modelId: selectedModel,
        attachment: currentAttachment || undefined,
        persona,
        replyLength: opts?.replyLength || "normal",
        tone: toneLabel,
        webSearch: webSearchEnabled && liveConfig.features.webSearch,
        continueFrom: opts?.continueFrom,
        documentText: currentDoc?.content,
        documentName: currentDoc?.name,
        customSystemInstruction: liveConfig.customSystemInstruction,
        rememberMe,
      });

      const formattedReply = formatReplyPunctuation(data.reply);

      const actionLabel =
        data.action && data.action.type !== "none"
          ? data.action.type === "generate_metadata"
            ? `${data.action.topic ? data.action.topic : "Metadata"}`
            : `${TAB_LABELS_HI[data.action.tab || ""] || data.action.tab || ""}`
          : undefined;

      const remembered = typeof data.rememberedFact === "string" ? data.rememberedFact.trim() : "";

      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: formattedReply,
        timestamp: new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" }),
        ideas: Array.isArray(data.ideas) ? data.ideas : [],
        actionLabel,
        savedFactNote: remembered || undefined,
        modelBadge: data.modelUsed,
        fallbackNotice: data.fallbackNotice,
        truncated: Boolean(data.truncated),
        sources: Array.isArray(data.sources) ? data.sources : undefined,
        promptRef: trimmed,
      };

      updateActiveSessionMessages((prev) => [...prev, botMsg]);
      onUpdateMemoryVault((prev) => {
        const alreadyHas =
          remembered &&
          prev.facts.some((f) => f.text.trim().toLowerCase() === remembered.toLowerCase());
        const newFact: MemoryFact | null =
          remembered && !alreadyHas
            ? {
                id: `fact-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                text: remembered,
                category: "संदर्भ",
                createdAt: new Date().toISOString().slice(0, 10),
              }
            : null;

        return {
          ...prev,
          facts: newFact ? [newFact, ...prev.facts] : prev.facts,
          chatHistory: [...prev.chatHistory, botMsg],
          updatedAt: new Date().toISOString(),
        };
      });

      if (onSaveHistory && trimmed.length >= 10 && data.reply.length >= 60) {
        onSaveHistory({
          category: "chat",
          title: trimmed.slice(0, 52),
          subtitle: "Future Verse AI Q&A",
          content: data.reply,
        });
      }

      setMood(data.expression || "happy");
      speakText(data.reply, activeLang, botMsg.id, Boolean(opts?.forceSpeak));

      if (data.action && data.action.type !== "none") {
        setTimeout(() => {
          onExecuteAction(data.action!);
        }, 750);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Future Verse AI से जुड़ने में त्रुटि हुई।";
      lastFailedPromptRef.current = findLatestUserText();
      setErrorMsg(msg);
      setMood("neutral");
    } finally {
      setIsThinking(false);
    }
  };

  const findLatestUserText = (): string => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i]?.role === "user" && messages[i].text.trim()) {
        return messages[i].text.trim();
      }
    }
    return inputText.trim();
  };

  const handleUndoTurn = (msgIndex: number) => {
    if (isThinking) return;
    playUiClick();
    const removeFrom = msgIndex > 0 && messages[msgIndex - 1]?.role === "user" ? msgIndex - 1 : msgIndex;
    const trimmed = messages.slice(0, removeFrom);
    setSessions((prev) => {
      const next = prev.map((s) =>
        s.id === activeSessionId
          ? { ...s, messages: trimmed, updatedAt: new Date().toISOString() }
          : s
      );
      saveChatSessions(next);
      return next;
    });
    onUpdateMemoryVault((prev) => ({
      ...prev,
      chatHistory: trimmed,
      updatedAt: new Date().toISOString(),
    }));
  };

  sendMessageRef.current = sendMessage;

  const findPrecedingUserPrompt = (msgIndex: number): string => {
    for (let i = msgIndex - 1; i >= 0; i--) {
      if (messages[i]?.role === "user" && messages[i].text.trim()) {
        return messages[i].text.trim();
      }
    }
    return "";
  };

  const handleQuickReplyAction = (
    msgIndex: number,
    mode: "regenerate" | "short" | "detailed"
  ) => {
    if (isThinking) return;
    const prompt = findPrecedingUserPrompt(msgIndex);
    if (!prompt) return;
    playUiClick();
    if (mode === "regenerate") {
      void sendMessage(prompt, { skipUserBubble: true, replyLength: "normal" });
    } else if (mode === "short") {
      void sendMessage(`${prompt}\n(Give a short, crisp answer.)`, {
        skipUserBubble: true,
        replyLength: "short",
      });
    } else {
      void sendMessage(`${prompt}\n(Give a deep, detailed answer with examples.)`, {
        skipUserBubble: true,
        replyLength: "detailed",
      });
    }
  };

  const handleRewriteReplyInLang = (msgIndex: number, targetLang: StudioLanguage) => {
    if (isThinking) return;
    const prompt = findPrecedingUserPrompt(msgIndex);
    const replyText = messages[msgIndex]?.text || "";
    if (!prompt && !replyText) return;
    playUiClick();
    onChangeLanguage(targetLang);
    void sendMessage(
      `Rewrite the following answer cleanly in ${targetLang} (keep every helpful detail):\n\n${replyText}`,
      { skipUserBubble: true }
    );
  };

  const handleMagicImprovePrompt = async () => {
    const raw = inputText.trim();
    if (!raw || improvingPrompt || isThinking) return;
    playUiClick();
    setImprovingPrompt(true);
    try {
      const res = await askFutureVerseAssistant({
        message: `Rewrite this rough prompt into ONE sharp, detailed, high-quality AI prompt that produces amazing results. Return ONLY the improved prompt text with no quotes or preamble:\n\n${raw}`,
        language: settings.language,
        channelName: settings.channelName,
        niche: settings.channelNiche,
        history: [],
        memoryVault,
      });
      if (res.reply?.trim()) {
        setInputText(res.reply.trim());
        promptInputRef.current?.focus();
      }
    } catch {
      // keep original text silently
    } finally {
      setImprovingPrompt(false);
    }
  };

  const handleSetSessionFolder = (sessionId: string, folder: ChatFolderId) => {
    setSessions((prev) => {
      const next = prev.map((s) => (s.id === sessionId ? { ...s, folder } : s));
      saveChatSessions(next);
      return next;
    });
  };

  const toggleListening = () => {
    setErrorMsg("");
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMsg("इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है। कृपया नीचे टाइप करके पूछें।");
      return;
    }

    stopSpeaking();
    const recognition = new SpeechRec();
    recognition.lang = settings.language === "English" ? "en-US" : "hi-IN";
    recognition.interimResults = true;
    recognition.continuous = false;

    let finalTranscript = "";

    recognition.onstart = () => {
      setIsListening(true);
      setMood("listening");
      setInterimTranscript("");
    };

    recognition.onresult = (event) => {
      let interim = "";
      for (let i = 0; i < event.results.length; i++) {
        const chunk = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += chunk;
        } else {
          interim += chunk;
        }
      }
      setInterimTranscript(finalTranscript || interim);
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      setMood("neutral");
      if (event.error === "not-allowed") {
        setErrorMsg("माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया माइक की अनुमति दें या नीचे टाइप करें।");
      } else if (event.error !== "aborted") {
        setErrorMsg(`वॉइस इनपुट त्रुटि: ${event.error}। कृपया दोबारा बोलें या लिखकर पूछें।`);
      }
    };

    recognition.onend = () => {
      setIsListening(false);
      if (finalTranscript.trim()) {
        void sendMessage(finalTranscript.trim(), { forceSpeak: handsFree });
      } else {
        setMood("neutral");
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setErrorMsg("माइक्रोफ़ोन शुरू नहीं हो सका। कृपया फिर से प्रयास करें।");
      setIsListening(false);
    }
  };

  const statusText = isListening
    ? "Listening..."
    : isThinking
    ? thinkingMode === "video"
      ? "Creating video..."
      : "Thinking..."
    : isSpeaking
    ? "Speaking..."
    : "Ready";

  const voiceConfig = resolveVoicePlaybackConfig(
    availableVoices,
    settings,
    settings.language,
    speechSpeed,
    voiceEffect
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
      {/* बायाँ फ्यूचरिस्टिक AI फेस स्टेज */}
      <div className="xl:col-span-5 rounded-xl bg-[#13161C] border border-white/[0.08] p-6 flex flex-col justify-between gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">Future Verse AI</h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">{statusText}</p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B0D11] border border-white/[0.06]">
            {(["Hindi", "Hinglish", "English"] as StudioLanguage[]).map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => onChangeLanguage(lang)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  settings.language === lang
                    ? "bg-[#191D26] text-[#22D3EE]"
                    : "text-[#94A3B8] hover:text-white"
                }`}
              >
                {LANGUAGE_LABELS[lang]}
              </button>
            ))}
          </div>
        </div>

        <div className="py-2 flex flex-col items-center justify-center">
          <CompanionFace
            mood={mood}
            isSpeaking={isSpeaking}
            isListening={isListening}
            isThinking={isThinking}
            speechLevel={speechLevel}
          />
          {interimTranscript && (
            <p className="mt-3 text-sm text-center text-[#E2E8F0] max-w-xs">
              “{interimTranscript}”
            </p>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={toggleListening}
              disabled={!speechSupported || isThinking}
              className={`px-5 py-3 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                isListening
                  ? "bg-[#F43F5E] text-white shadow-lg shadow-[#F43F5E]/30"
                  : "bg-gradient-to-r from-[#06B6D4] via-[#6366F1] to-[#A855F7] hover:brightness-110 text-white shadow-lg shadow-[#6366F1]/25"
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="w-4 h-4" />
                  <span>सुनना बंद करें</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4" />
                  <span>बोलकर पूछें ({LANGUAGE_LABELS[settings.language]})</span>
                </>
              )}
            </button>

            {isSpeaking ? (
              <button
                type="button"
                onClick={stopSpeaking}
                aria-label="Stop Speaking"
                className="px-3.5 py-3 rounded-lg bg-rose-500/20 border border-rose-400/50 text-rose-200 hover:bg-rose-500/30 transition-colors cursor-pointer flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop Speaking</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? "आवाज़ चालू करें" : "आवाज़ बंद करें"}
                className="p-3 rounded-lg bg-[#191D26] border border-white/[0.1] text-[#CBD5E1] hover:text-white hover:bg-[#222836] transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            )}
          </div>

          {/* Hands-Free Auto-Send + Speed Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={() => setHandsFree((h) => !h)}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                handsFree
                  ? "bg-emerald-500/15 border-emerald-400/45 text-emerald-200"
                  : "bg-[#0B0D11] border-white/[0.08] text-[#94A3B8] hover:text-white"
              }`}
            >
              <Mic className="w-3 h-3" />
              <span>Hands-Free: {handsFree ? "ON" : "OFF"}</span>
            </button>

            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#0B0D11] border border-white/[0.08]">
              <span className="text-[10px] text-[#64748B] px-1.5">Speed</span>
              {SPEED_OPTIONS.map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setSpeechSpeed(spd)}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono font-medium cursor-pointer transition-colors ${
                    speechSpeed === spd
                      ? "bg-cyan-500/20 text-cyan-200"
                      : "text-[#94A3B8] hover:text-white"
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>

          {/* आवाज़ का लिंग (Male / Female), Test Voice और Voice Selector */}
          <div className="pt-3 border-t border-white/[0.07] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#0B0D11] border border-white/[0.08]">
                {(["male", "female"] as VoiceGender[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => onChangeVoiceGender(g)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      settings.voiceGender === g
                        ? "bg-[#191D26] text-[#22D3EE]"
                        : "text-[#94A3B8] hover:text-white"
                    }`}
                  >
                    {g === "male" ? "Male (पुरुष)" : "Female (महिला)"}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  speakText(
                    settings.voiceGender === "male"
                      ? "नमस्ते क्रिएटर! मैं Future Verse AI हूँ, आपकी गहरी पुरुष आवाज़ में तैयार।"
                      : "नमस्ते क्रिएटर! मैं Future Verse AI हूँ, महिला आवाज़ में तैयार।",
                    settings.language,
                    undefined,
                    true
                  )
                }
                className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-[11px] font-medium text-cyan-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Volume2 className="w-3 h-3" />
                <span>Test Voice</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2">
              <label htmlFor="assistant-voice-selector" className="text-[11px] text-[#94A3B8]">
                Pitch {voiceConfig.pitch.toFixed(2)} · Rate {voiceConfig.rate.toFixed(2)}x
                {voiceConfig.fallbackTuningActive && settings.voiceGender === "male"
                  ? " (Deep Male)"
                  : ""}
              </label>
            </div>
            <select
              id="assistant-voice-selector"
              value={settings.voiceName}
              onChange={(e) => onChangeVoiceName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.08] text-xs text-white focus:border-[#22D3EE] focus:outline-none"
            >
              <option value="">
                {settings.voiceGender === "male"
                  ? "ऑटो (पुरुष हिंदी/इंग्लिश · Madhur / Hemant / Rishi)"
                  : "ऑटो (महिला हिंदी/इंग्लिश · Swara / Kalpana / Neerja)"}
              </option>
              {sortVoicesForSelector(availableVoices, settings.voiceGender, settings.language).map(
                (v) => (
                  <option key={`${v.name}-${v.lang}`} value={v.name}>
                    {formatVoiceOptionLabel(v)}
                  </option>
                )
              )}
            </select>

            {/* Voice Effect Presets */}
            <div className="pt-1 flex flex-wrap gap-1">
              {VOICE_EFFECT_PRESETS.map((eff) => (
                <button
                  key={eff.id}
                  type="button"
                  onClick={() => setVoiceEffect(eff.id)}
                  title={eff.description}
                  className={`px-2 py-1 rounded-md border text-[10px] font-medium cursor-pointer transition-colors ${
                    voiceEffect === eff.id
                      ? "bg-violet-500/20 border-violet-400/50 text-violet-200"
                      : "bg-[#0B0D11] border-white/[0.07] text-[#94A3B8] hover:text-white"
                  }`}
                >
                  {eff.label}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-white/[0.07]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd.label}
                  type="button"
                  onClick={() => sendMessage(cmd.prompt, { overrideLang: cmd.lang })}
                  disabled={isThinking}
                  className="text-left px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.07] hover:border-[#22D3EE]/45 text-xs text-[#CBD5E1] hover:text-white transition-colors truncate cursor-pointer"
                >
                  {cmd.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* दायाँ बातचीत पैनल + Collapsible History Sidebar + Personas + Remember Me */}
      <div className="xl:col-span-7 rounded-xl bg-[#13161C] border border-white/[0.08] flex flex-col min-h-[560px] max-h-[760px] relative overflow-hidden">
        {/* Collapsible Chat History Drawer inside Chat */}
        {historySidebarOpen && (
          <div className="absolute inset-0 z-20 flex">
            <div
              className="fixed sm:absolute inset-0 bg-black/65 backdrop-blur-xs"
              onClick={() => setHistorySidebarOpen(false)}
            />
            <aside className="relative z-10 w-[260px] max-w-[85%] h-full bg-[#080D19] border-r border-white/[0.1] p-3.5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <History className="w-4 h-4 text-cyan-300" />
                  <span>Chat History</span>
                </div>
                <button
                  type="button"
                  onClick={() => setHistorySidebarOpen(false)}
                  aria-label="Close history"
                  className="p-1 rounded-lg text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  <PanelLeftClose className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleNewChat}
                className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-cyan-500/25 to-violet-600/25 border border-cyan-400/35 text-xs font-semibold text-white flex items-center justify-center gap-1.5 hover:brightness-110 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ New Chat</span>
              </button>

              {/* Chat Folders Filter */}
              <div className="flex flex-wrap gap-1">
                {(["all", "YouTube", "Coding", "Study", "General"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFolderFilter(f)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-medium border cursor-pointer flex items-center gap-1 ${
                      folderFilter === f
                        ? "bg-cyan-500/20 border-cyan-400/50 text-cyan-200"
                        : "bg-white/[0.03] border-white/[0.08] text-[#94A3B8] hover:text-white"
                    }`}
                  >
                    {f !== "all" && <Folder className="w-2.5 h-2.5" />}
                    <span>{f === "all" ? "All" : f}</span>
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
                {sessions
                  .filter((sess) =>
                    folderFilter === "all" ? true : (sess.folder || "General") === folderFilter
                  )
                  .map((sess) => {
                    const active = sess.id === activeSessionId;
                    return (
                      <div
                        key={sess.id}
                        className={`group rounded-lg border transition-colors p-2 space-y-1 ${
                          active
                            ? "bg-cyan-500/15 border-cyan-400/40 text-white"
                            : "bg-white/[0.02] border-transparent text-[#CBD5E1] hover:bg-white/[0.05]"
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveSessionId(sess.id);
                              setHistorySidebarOpen(false);
                            }}
                            className="flex-1 min-w-0 text-left text-xs truncate cursor-pointer"
                          >
                            {sess.title}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSession(sess.id)}
                            title="Delete chat"
                            aria-label="Delete chat"
                            className="p-1 text-[#64748B] hover:text-rose-300 shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <select
                            aria-label="Chat folder"
                            value={sess.folder || "General"}
                            onChange={(e) => handleSetSessionFolder(sess.id, e.target.value as ChatFolderId)}
                            className="bg-black/40 border border-white/10 rounded px-1.5 py-0.5 text-[9px] text-[#94A3B8] focus:outline-none"
                          >
                            <option value="General">General</option>
                            <option value="YouTube">YouTube</option>
                            <option value="Coding">Coding</option>
                            <option value="Study">Study</option>
                          </select>
                        </div>
                      </div>
                    );
                  })}
              </div>

              <button
                type="button"
                onClick={() => exportChatSessionAsTxt(activeSession.title, messages)}
                className="w-full py-2 px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-[#E2E8F0] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-cyan-300" />
                <span>Download Chat (.txt)</span>
              </button>
            </aside>
          </div>
        )}

        {/* Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setHistorySidebarOpen(true)}
              title="Chat History"
              aria-label="Open chat history"
              className="p-1.5 rounded-lg bg-[#060A14] hover:bg-white/10 border border-white/[0.08] text-[#CBD5E1] hover:text-white cursor-pointer shrink-0"
            >
              <History className="w-4 h-4" />
            </button>
            <FutureVerseAvatar size={30} isSpeaking={isSpeaking} isThinking={isThinking} />
            <h3 className="font-display text-sm sm:text-base font-semibold text-white truncate">
              Future Verse AI
            </h3>
          </div>
          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={handleNewChat}
              title="New Chat"
              className="px-2 py-1 rounded-lg bg-[#060A14] hover:bg-white/10 border border-white/[0.08] text-[11px] text-[#CBD5E1] hover:text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3 h-3 text-cyan-300" />
              <span className="hidden sm:inline">New</span>
            </button>
            <button
              type="button"
              onClick={() => exportChatSessionAsTxt(activeSession.title, messages)}
              title="Download Chat (.txt)"
              aria-label="Download Chat"
              className="p-1.5 rounded-lg bg-[#060A14] hover:bg-white/10 border border-white/[0.08] text-[#CBD5E1] hover:text-cyan-200 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setRememberDrawerOpen((v) => !v)}
              className={`px-2 py-1 rounded-lg border text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                rememberDrawerOpen || rememberMe.userName
                  ? "bg-violet-500/15 border-violet-400/40 text-violet-200"
                  : "bg-[#060A14] border-white/[0.08] text-[#CBD5E1] hover:text-white"
              }`}
            >
              <UserCheck className="w-3 h-3" />
              <span className="hidden sm:inline">
                {rememberMe.userName ? rememberMe.userName : "Remember Me"}
              </span>
            </button>
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-mono border whitespace-nowrap ${
                isDevMode
                  ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-200"
                  : "bg-cyan-500/10 border-cyan-400/25 text-cyan-200"
              }`}
            >
              {isDevMode ? "Unlimited (Dev Mode)" : "Unlimited Chat"}
            </span>
            <button
              type="button"
              onClick={onOpenMemoryVault}
              className="px-2 py-1 rounded-lg bg-[#060A14] hover:bg-white/10 border border-white/[0.08] text-[11px] text-[#CBD5E1] hover:text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Brain className="w-3 h-3 text-cyan-400" />
              <span>{memoryVault.facts.length}</span>
            </button>
          </div>
        </div>

        {/* Compact Remember Me Card */}
        {rememberDrawerOpen && (
          <form
            onSubmit={handleSaveRememberMe}
            className="px-4 py-3 bg-[#090E1C] border-b border-violet-400/25 space-y-2"
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold text-violet-200 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Smart Memory — Remember Me (Saved in localStorage)</span>
              </p>
              <button
                type="button"
                onClick={() => setRememberDrawerOpen(false)}
                className="text-[#64748B] hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={rememberMe.userName}
                onChange={(e) => setRememberMe((p) => ({ ...p, userName: e.target.value }))}
                placeholder="Your Name..."
                className="px-2.5 py-1.5 rounded-lg bg-[#050811] border border-white/10 text-xs text-white placeholder:text-[#64748B] focus:border-violet-400 focus:outline-none"
              />
              <input
                type="text"
                value={rememberMe.channelName}
                onChange={(e) => setRememberMe((p) => ({ ...p, channelName: e.target.value }))}
                placeholder="Channel Name..."
                className="px-2.5 py-1.5 rounded-lg bg-[#050811] border border-white/10 text-xs text-white placeholder:text-[#64748B] focus:border-violet-400 focus:outline-none"
              />
              <div className="flex gap-1.5">
                <select
                  value={rememberMe.preferredLanguage}
                  onChange={(e) =>
                    setRememberMe((p) => ({
                      ...p,
                      preferredLanguage: e.target.value as StudioLanguage,
                    }))
                  }
                  className="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-[#050811] border border-white/10 text-xs text-white focus:border-violet-400 focus:outline-none"
                >
                  <option value="Hindi">Hindi</option>
                  <option value="Hinglish">Hinglish</option>
                  <option value="English">English</option>
                </select>
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg bg-violet-500 hover:bg-violet-400 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  {rememberSavedToast ? "Saved!" : "Save"}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* AI Personas / Moods + Interactive Quiz/Story Quick Pills */}
        <div className="px-4 py-2 border-b border-white/[0.06] bg-[#0B0F1A]/60 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {PERSONA_OPTIONS.map((p) => {
            const Icon = p.icon;
            const active = persona === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setPersona((curr) => (curr === p.id ? "default" : p.id))}
                className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? p.accent
                    : "bg-white/[0.03] border-white/[0.08] text-[#94A3B8] hover:text-white hover:border-white/20"
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{p.label}</span>
              </button>
            );
          })}
          {onOpenExtras && (
            <>
              <button
                type="button"
                onClick={() => onOpenExtras("quiz")}
                className="px-2.5 py-1 rounded-lg border border-emerald-400/35 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20 text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookOpen className="w-3 h-3" />
                <span>Quiz Master</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenExtras("story")}
                className="px-2.5 py-1 rounded-lg border border-violet-400/35 bg-violet-500/10 text-violet-200 hover:bg-violet-500/20 text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Compass className="w-3 h-3" />
                <span>Story Game</span>
              </button>
            </>
          )}
        </div>

        {/* Chat Messages */}
        <div className="fv-chat-scroll flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {messages.map((msg, msgIdx) => {
            const isBot = msg.role === "assistant";
            const msgSpeaking = isSpeaking && speakingMsgId === msg.id;
            const hasUserPrompt = isBot && Boolean(findPrecedingUserPrompt(msgIdx));

            return (
              <div
                key={msg.id}
                className={`flex gap-3 ${isBot ? "items-start" : "flex-row-reverse items-start"}`}
              >
                {isBot && (
                  <FutureVerseAvatar
                    size={30}
                    isSpeaking={msgSpeaking}
                    className="mt-5"
                  />
                )}

                <div
                  className={`flex flex-col min-w-0 max-w-[92%] ${
                    isBot ? "items-start" : "items-end"
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs text-[#64748B] mb-1.5">
                    <span>{isBot ? "Future Verse AI" : rememberMe.userName || settings.channelName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{msg.timestamp}</span>
                    {isBot && msg.text && (
                      <button
                        type="button"
                        onClick={() => {
                          if (msgSpeaking) {
                            stopSpeaking();
                          } else {
                            speakText(msg.text, settings.language, msg.id, true);
                          }
                        }}
                        aria-label={msgSpeaking ? "आवाज़ रोकें" : "यह जवाब बोलकर सुनें"}
                        title={msgSpeaking ? "Stop" : "Listen"}
                        className={`ml-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          msgSpeaking
                            ? "bg-rose-500/20 border-rose-400/50 text-rose-200 hover:bg-rose-500/30"
                            : "bg-white/[0.04] border-white/[0.1] text-cyan-200 hover:bg-cyan-500/15 hover:border-cyan-400/40"
                        }`}
                      >
                        {msgSpeaking ? (
                          <>
                            <Square className="w-2.5 h-2.5 fill-current" />
                            <span>Stop</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3 h-3" />
                            <span>Listen</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <div
                    className={`fv-chat-bubble rounded-xl px-4 py-3 text-sm leading-relaxed w-full ${
                      isBot
                        ? "bg-[#191D26] border border-white/[0.08] text-[#E2E8F0]"
                        : "bg-gradient-to-r from-[#0891B2] to-[#7C3AED] text-white"
                    }`}
                  >
                    {msg.attachmentPreview && (
                      <img
                        src={msg.attachmentPreview}
                        alt={msg.attachmentName || "Attached photo"}
                        className="mb-2.5 max-h-44 rounded-lg border border-white/20 object-cover"
                      />
                    )}
                    {!msg.attachmentPreview && msg.attachmentName && (
                      <div className="mb-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/25 text-xs">
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate max-w-[200px]">{msg.attachmentName}</span>
                      </div>
                    )}
                    {msg.battleReply ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full">
                        <div className="rounded-xl bg-[#090E1C] border border-cyan-400/30 p-3 space-y-1.5">
                          <div className="text-[10px] font-mono font-semibold text-cyan-300">
                            {msg.battleReply.geminiModel || "Gemini"}
                          </div>
                          {msg.battleReply.gemini ? (
                            <CodeBlockWithPlayground text={msg.battleReply.gemini} />
                          ) : (
                            <p className="text-xs text-rose-300">{msg.battleReply.geminiError || "No reply"}</p>
                          )}
                        </div>
                        <div className="rounded-xl bg-[#090E1C] border border-fuchsia-400/30 p-3 space-y-1.5">
                          <div className="text-[10px] font-mono font-semibold text-fuchsia-300">
                            {msg.battleReply.openrouterModel || "OpenRouter Auto Free"}
                          </div>
                          {msg.battleReply.openrouter ? (
                            <CodeBlockWithPlayground text={msg.battleReply.openrouter} />
                          ) : (
                            <p className="text-xs text-rose-300">{msg.battleReply.openrouterError || "No reply"}</p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <CodeBlockWithPlayground text={msg.text} />
                    )}

                    {/* Web Search Grounding Source Chips */}
                    {isBot && msg.sources && msg.sources.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-white/[0.08] flex flex-wrap gap-1.5">
                        {msg.sources.map((src, sIdx) => {
                          const safeHref = safeSourceUrl(src.uri);
                          if (!safeHref) return null;
                          return (
                            <a
                              key={sIdx}
                              href={safeHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-400/30 text-[10px] text-cyan-200 hover:bg-cyan-500/20"
                            >
                              <Globe className="w-2.5 h-2.5" />
                              <span className="truncate max-w-[160px]">{src.title}</span>
                            </a>
                          );
                        })}
                      </div>
                    )}

                    {/* Continue Answer button when truncated */}
                    {isBot && msg.truncated && (
                      <button
                        type="button"
                        disabled={isThinking}
                        onClick={() =>
                          void sendMessage(msg.promptRef || findPrecedingUserPrompt(msgIdx), {
                            skipUserBubble: true,
                            continueFrom: msg.text,
                          })
                        }
                        className="mt-3 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/45 text-amber-100 text-xs font-semibold cursor-pointer"
                      >
                        Continue Answer / जारी रखें →
                      </button>
                    )}

                    {isBot && (msg.modelBadge || msg.fallbackNotice) && (
                      <div className="mt-2 pt-2 border-t border-white/[0.06] space-y-1">
                        {msg.fallbackNotice && (
                          <p className="text-[11px] text-amber-300/90">{msg.fallbackNotice}</p>
                        )}
                        {msg.modelBadge && (
                          <p className="text-[10px] font-mono text-[#64748B]">{msg.modelBadge}</p>
                        )}
                      </div>
                    )}

                    {/* Auto Video Creation Mode Structured Package */}
                    {msg.videoPackage && (
                      <div className="mt-4 pt-4 border-t border-white/[0.1] space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <p className="text-xs font-medium text-[#22D3EE] flex items-center gap-1.5">
                              <Clapperboard className="w-3.5 h-3.5 shrink-0" />
                              <span>ऑटो वीडियो मोड · तैयार वीडियो पैकेज</span>
                            </p>
                            <h4 className="font-display text-base font-semibold text-white">
                              {msg.videoPackage.title}
                            </h4>
                            <p className="text-xs text-[#94A3B8] font-mono tabular-nums">
                              {msg.videoPackage.totalDuration} · {msg.videoPackage.aspectRatio} ·{" "}
                              {msg.videoPackage.scenes?.length || 0} सीन
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => onSendVideoPackageTo4D(msg.videoPackage!)}
                            className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-[#06B6D4] to-[#A855F7] hover:brightness-110 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Box className="w-3.5 h-3.5" />
                            <span>4D सीन बिल्डर में भेजें</span>
                          </button>
                        </div>

                        <div className="rounded-lg bg-[#0B0D11] border border-white/[0.07] p-3 space-y-1">
                          <span className="text-[11px] font-medium text-[#C084FC]">
                            शुरुआती हुक (0–3s Hook)
                          </span>
                          <p className="text-xs text-white leading-relaxed">
                            {msg.videoPackage.hook}
                          </p>
                        </div>

                        <div className="space-y-2.5">
                          <p className="text-xs font-medium text-white">
                            दृश्य-दर-दृश्य विज़ुअल प्रॉम्प्ट्स
                          </p>
                          {msg.videoPackage.scenes?.map((sc, sIdx) => {
                            const sceneCopyKey = `vp-${msg.id}-${sIdx}`;
                            const fullPrompt = `${sc.visualPrompt} | Camera: ${sc.cameraAngle} | Lighting: ${sc.lighting}`;
                            return (
                              <div
                                key={`${msg.id}-sc-${sIdx}`}
                                className="rounded-lg bg-[#0B0D11] border border-white/[0.07] p-3 space-y-2"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="text-xs font-medium text-white">
                                    सीन {sc.sceneNumber || sIdx + 1}: {sc.titleHi}
                                    <span className="text-[#64748B] font-mono ml-2">
                                      · {sc.durationSec}s
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => copyText(sceneCopyKey, fullPrompt)}
                                    className="text-[11px] text-[#94A3B8] hover:text-[#22D3EE] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                  >
                                    {copiedKey === sceneCopyKey ? (
                                      <Check className="w-3 h-3 text-[#10B981]" />
                                    ) : (
                                      <Copy className="w-3 h-3" />
                                    )}
                                    <span>{copiedKey === sceneCopyKey ? "Copied!" : "Copy"}</span>
                                  </button>
                                </div>
                                <p className="text-[11px] text-[#94A3B8]">
                                  Camera: <span className="text-[#CBD5E1]">{sc.cameraAngle}</span>{" "}
                                  · Lighting: <span className="text-[#CBD5E1]">{sc.lighting}</span>
                                </p>
                                <p className="text-xs text-[#E2E8F0] leading-relaxed">
                                  {sc.visualPrompt}
                                </p>
                                {sc.narrationHi && (
                                  <p className="text-xs text-[#67E8F9] pt-1 border-t border-white/[0.06]">
                                    वॉइसओवर: {sc.narrationHi}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {msg.savedFactNote && (
                      <p className="mt-2 pt-2 border-t border-white/[0.08] text-xs text-[#6EE7B7]">
                        मेमोरी वॉल्ट में सेव: {msg.savedFactNote}
                      </p>
                    )}

                    {msg.actionLabel && (
                      <p className="mt-2 pt-2 border-t border-white/[0.08] text-xs font-mono text-[#67E8F9]">
                        एक्शन: {msg.actionLabel}
                      </p>
                    )}

                    {msg.ideas && msg.ideas.length > 0 && (
                      <div className="mt-3 pt-3 border-t border-white/[0.08] space-y-2">
                        {msg.ideas.map((idea) => (
                          <button
                            key={idea}
                            type="button"
                            onClick={() =>
                              onExecuteAction({
                                type: "generate_metadata",
                                tab: "metadata",
                                topic: idea,
                                format: "short",
                              })
                            }
                            className="w-full text-left px-3 py-2 rounded-lg bg-[#0B0D11] hover:bg-[#13161C] border border-white/[0.07] hover:border-[#22D3EE]/60 text-xs text-white flex items-center justify-between gap-2 transition-colors cursor-pointer"
                          >
                            <span className="line-clamp-2">{idea}</span>
                            <ArrowRight className="w-3.5 h-3.5 text-[#22D3EE] shrink-0" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Compact Quick Actions under EVERY AI reply */}
                  {isBot && msg.text && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => copyText(`msg-${msg.id}`, msg.text)}
                        className="px-2 py-0.5 rounded-md bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[10px] font-medium text-[#CBD5E1] hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        {copiedKey === `msg-${msg.id}` ? (
                          <Check className="w-2.5 h-2.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-2.5 h-2.5" />
                        )}
                        <span>{copiedKey === `msg-${msg.id}` ? "Copied!" : "Copy"}</span>
                      </button>

                      {hasUserPrompt && (
                        <>
                          <button
                            type="button"
                            disabled={isThinking}
                            onClick={() => handleQuickReplyAction(msgIdx, "regenerate")}
                            className="px-2 py-0.5 rounded-md bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[10px] font-medium text-[#CBD5E1] hover:text-cyan-200 flex items-center gap-1 cursor-pointer disabled:opacity-40 transition-colors"
                          >
                            <RefreshCw className="w-2.5 h-2.5" />
                            <span>Regenerate</span>
                          </button>
                          <button
                            type="button"
                            disabled={isThinking}
                            onClick={() => handleQuickReplyAction(msgIdx, "short")}
                            className="px-2 py-0.5 rounded-md bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[10px] font-medium text-[#CBD5E1] hover:text-cyan-200 flex items-center gap-1 cursor-pointer disabled:opacity-40 transition-colors"
                          >
                            <Minimize2 className="w-2.5 h-2.5" />
                            <span>Short</span>
                          </button>
                          <button
                            type="button"
                            disabled={isThinking}
                            onClick={() => handleQuickReplyAction(msgIdx, "detailed")}
                            className="px-2 py-0.5 rounded-md bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[10px] font-medium text-[#CBD5E1] hover:text-cyan-200 flex items-center gap-1 cursor-pointer disabled:opacity-40 transition-colors fv-tactile"
                          >
                            <Maximize2 className="w-2.5 h-2.5" />
                            <span>Detailed</span>
                          </button>
                          <button
                            type="button"
                            disabled={isThinking}
                            onClick={() => handleUndoTurn(msgIdx)}
                            title="Undo this turn"
                            className="px-2 py-0.5 rounded-md bg-white/[0.04] hover:bg-rose-500/15 border border-white/[0.08] text-[10px] font-medium text-[#CBD5E1] hover:text-rose-200 flex items-center gap-1 cursor-pointer disabled:opacity-40 transition-colors fv-tactile"
                          >
                            <Undo2 className="w-2.5 h-2.5" />
                            <span>Undo</span>
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          playUiClick();
                          toggleFavorite(msg.text, activeSession?.title || "Chat Reply");
                        }}
                        title="Star / Save to Favorites Vault"
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-medium flex items-center gap-1 cursor-pointer transition-colors ${
                          favorites.some((f) => f.text === msg.text.trim())
                            ? "bg-amber-500/20 border-amber-400/50 text-amber-200"
                            : "bg-white/[0.04] hover:bg-amber-500/12 border-white/[0.08] text-[#CBD5E1] hover:text-amber-200"
                        }`}
                      >
                        <Star
                          className={`w-2.5 h-2.5 ${
                            favorites.some((f) => f.text === msg.text.trim()) ? "fill-amber-300 text-amber-300" : ""
                          }`}
                        />
                        <span>{favorites.some((f) => f.text === msg.text.trim()) ? "Saved" : "Star"}</span>
                      </button>

                      {onTranslateText && (
                        <button
                          type="button"
                          onClick={() => {
                            playUiClick();
                            onTranslateText(msg.text);
                          }}
                          className="px-2 py-0.5 rounded-md bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-400/30 text-[10px] font-medium text-cyan-200 flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Languages className="w-2.5 h-2.5" />
                          <span>Translate</span>
                        </button>
                      )}

                      {/* Instant Language Switcher */}
                      <div className="inline-flex items-center rounded-md border border-white/[0.08] bg-black/30 overflow-hidden">
                        {(["Hindi", "Hinglish", "English"] as const).map((lng) => (
                          <button
                            key={lng}
                            type="button"
                            disabled={isThinking}
                            onClick={() => handleRewriteReplyInLang(msgIdx, lng)}
                            className="px-1.5 py-0.5 text-[9.5px] font-medium text-[#CBD5E1] hover:bg-cyan-500/20 hover:text-white cursor-pointer disabled:opacity-40"
                          >
                            {lng === "Hindi" ? "हिंदी" : lng}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        disabled={sharingMsgId === msg.id}
                        onClick={async () => {
                          setSharingMsgId(msg.id);
                          try {
                            await generateAndDownloadShareCard(msg.text);
                          } catch {
                            // ignore
                          } finally {
                            setSharingMsgId(null);
                          }
                        }}
                        className="px-2 py-0.5 rounded-md bg-violet-500/10 hover:bg-violet-500/20 border border-violet-400/30 text-[10px] font-medium text-violet-200 flex items-center gap-1 cursor-pointer transition-colors"
                      >
                        <Share2 className="w-2.5 h-2.5" />
                        <span>{sharingMsgId === msg.id ? "Creating..." : "Share as Card"}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {isThinking && (
            <div className="flex items-start gap-3">
              <FutureVerseAvatar size={30} isThinking />
              <div className="rounded-xl px-4 py-3 bg-[#191D26] border border-[#22D3EE]/30 text-sm text-[#CBD5E1]">
                {thinkingMode === "video"
                  ? "ऑटो वीडियो मोड सक्रिय — टाइटल, हुक, सीन प्रॉम्प्ट और हिंदी वॉइसओवर पैकेज बन रहा है..."
                  : "Future Verse AI जवाब तैयार कर रहा है..."}
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              className="rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/35 px-4 py-3 text-xs text-[#FCA5A5] flex flex-wrap items-center justify-between gap-2.5"
              role="alert"
            >
              <span className="flex-1 min-w-[180px]">{errorMsg}</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={isThinking}
                  onClick={() => {
                    playUiClick();
                    const retryText = lastFailedPromptRef.current || inputText.trim();
                    if (retryText) {
                      setErrorMsg("");
                      void sendMessage(retryText, { skipUserBubble: true });
                    } else {
                      setErrorMsg("");
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-rose-100 font-semibold flex items-center gap-1 cursor-pointer fv-tactile"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Retry</span>
                </button>
                <button
                  type="button"
                  onClick={() => setErrorMsg("")}
                  aria-label="Dismiss error"
                  className="p-1 text-rose-200/70 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <div className="p-4 pt-3 border-t border-white/[0.08] space-y-2.5">
          {/* Free Multi-Model Switcher + Web Search + Battle Mode + Dictation Lang */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <select
                id="chat-model-switcher"
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value as ChatModelId)}
                className="px-2 py-1 rounded-lg bg-[#060A14] border border-white/[0.1] text-[11px] text-cyan-100 focus:border-cyan-400 focus:outline-none max-w-[190px]"
              >
                {MODEL_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {liveConfig.features.webSearch && (
                <button
                  type="button"
                  onClick={() => setWebSearchEnabled((v) => !v)}
                  className={`px-2 py-1 rounded-lg border text-[10px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                    webSearchEnabled
                      ? "bg-cyan-500/20 border-cyan-400/55 text-cyan-100"
                      : "bg-[#060A14] border-white/[0.1] text-[#94A3B8] hover:text-white"
                  }`}
                >
                  <Globe className="w-3 h-3" />
                  <span>Search {webSearchEnabled ? "ON" : "OFF"}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setBattleMode((v) => !v)}
                className={`px-2 py-1 rounded-lg border text-[10px] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  battleMode
                    ? "bg-fuchsia-500/20 border-fuchsia-400/55 text-fuchsia-100"
                    : "bg-[#060A14] border-white/[0.1] text-[#94A3B8] hover:text-white"
                }`}
              >
                <Swords className="w-3 h-3" />
                <span>Battle {battleMode ? "ON" : "OFF"}</span>
              </button>
            </div>

            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#060A14] border border-white/[0.08]">
              {(["hi-IN", "en-IN"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => inlineMic.setLang(code)}
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                    inlineMic.lang === code
                      ? "bg-cyan-500/25 text-cyan-200"
                      : "text-[#64748B] hover:text-white"
                  }`}
                >
                  {code === "hi-IN" ? "HI" : "EN"}
                </button>
              ))}
            </div>
          </div>

          {/* Response Tone Slider */}
          <div className="flex items-center justify-between gap-3 px-1">
            <span className="text-[10px] text-[#94A3B8] whitespace-nowrap">Tone:</span>
            <input
              type="range"
              min={0}
              max={2}
              step={1}
              value={toneLevel}
              onChange={(e) => setToneLevel(Number(e.target.value) as 0 | 1 | 2)}
              className="flex-1 accent-cyan-400 cursor-pointer h-1.5"
            />
            <span className="text-[10px] font-mono text-cyan-300 w-[86px] text-right whitespace-nowrap">
              {toneLevel === 0 ? "Short (1 line)" : toneLevel === 1 ? "Medium" : "Detailed (Pro)"}
            </span>
          </div>

          {/* Staged Attachment Preview & Quick Chips */}
          {attachment && (
            <div className="rounded-xl bg-[#060A14] border border-cyan-400/30 p-2.5 space-y-2">
              <div className="flex items-center gap-2.5">
                {attachment.previewUrl ? (
                  <img
                    src={attachment.previewUrl}
                    alt={attachment.name}
                    className="w-12 h-12 rounded-lg object-cover border border-white/15 shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-lg bg-rose-500/15 border border-rose-400/30 flex items-center justify-center text-rose-200 shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-white truncate">{attachment.name}</p>
                  <p className="text-[11px] text-[#94A3B8]">
                    {(attachment.sizeBytes / 1024).toFixed(0)} KB · Vision AI ready
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  aria-label="Remove attachment"
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-[#94A3B8] hover:text-rose-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ATTACHMENT_QUICK_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={isThinking}
                    onClick={() => void sendMessage(chip)}
                    className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/30 text-[11px] font-medium text-cyan-100 cursor-pointer"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </div>
          )}

          <LiveRgbWaveform
            active={inlineMic.isListening}
            label={
              handsFree
                ? "Hands-Free ON — bolkar rukte hi auto-send hoga..."
                : inlineMic.lang === "hi-IN"
                ? "Hindi voice sun raha hoon..."
                : "Listening (English)..."
            }
          />

          {inlineMic.error && (
            <p className="text-[11px] text-amber-300 px-1">{inlineMic.error}</p>
          )}

          {textDoc && (
            <div className="rounded-xl bg-[#060A14] border border-emerald-400/30 p-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-emerald-300 shrink-0" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white truncate">{textDoc.name}</p>
                  <p className="text-[10px] text-[#94A3B8]">
                    {(textDoc.sizeBytes / 1024).toFixed(1)} KB · Document Reader Ready
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTextDoc(null)}
                aria-label="Remove document"
                className="p-1 text-[#94A3B8] hover:text-rose-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf,.txt,.md,.csv,image/jpeg,image/png,image/webp,application/pdf,text/plain,text/markdown"
            onChange={handlePickAttachment}
            className="hidden"
          />

          {/* Quick Prompts / Saved Templates Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {templates.map((tpl) => (
                <div key={tpl.id} className="inline-flex items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      playUiClick();
                      setInputText(tpl.prompt);
                      promptInputRef.current?.focus();
                    }}
                    className="px-2 py-0.5 rounded-l-md bg-violet-500/12 hover:bg-violet-500/25 border border-violet-400/30 text-[10px] font-medium text-violet-200 whitespace-nowrap cursor-pointer"
                  >
                    {tpl.label}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteTemplate(tpl.id)}
                    aria-label={`Remove ${tpl.label}`}
                    className="px-1 py-0.5 rounded-r-md bg-violet-500/12 hover:bg-rose-500/25 border border-l-0 border-violet-400/30 text-[10px] text-violet-300 hover:text-rose-200 cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() => setAddingTemplate((v) => !v)}
                className="px-2 py-0.5 rounded-md bg-white/[0.04] hover:bg-cyan-500/15 border border-dashed border-white/20 text-[10px] font-medium text-[#CBD5E1] hover:text-cyan-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                + Add Template
              </button>
            </div>
            {addingTemplate && (
              <div className="rounded-lg bg-[#060A14] border border-cyan-400/30 p-2 flex flex-wrap gap-1.5">
                <input
                  type="text"
                  value={tplLabel}
                  onChange={(e) => setTplLabel(e.target.value)}
                  placeholder="Short name"
                  className="w-28 px-2 py-1 rounded bg-black/50 border border-white/10 text-[11px] text-white focus:outline-none"
                />
                <input
                  type="text"
                  value={tplPrompt}
                  onChange={(e) => setTplPrompt(e.target.value)}
                  placeholder="Prompt text..."
                  className="flex-1 min-w-[140px] px-2 py-1 rounded bg-black/50 border border-white/10 text-[11px] text-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (tplLabel.trim() && tplPrompt.trim()) {
                      addTemplate(tplLabel, tplPrompt);
                      setTplLabel("");
                      setTplPrompt("");
                      setAddingTemplate(false);
                    }
                  }}
                  className="px-2.5 py-1 rounded bg-cyan-500 text-slate-950 text-[10px] font-bold cursor-pointer"
                >
                  Save
                </button>
              </div>
            )}
          </div>

          {/* AI-Native Prompt Bar Action Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {[
              { label: "Script", prefix: "YouTube voiceover script likho topic: " },
              { label: "3D Scene", prefix: "Google Flow / Veo 3.1 3D scene prompts banao: " },
              { label: "Code", prefix: "Single-file HTML/CSS/JS code banao: " },
              { label: "Recap", prefix: "Suspenseful movie recap script likho: " },
              { label: "Translate", prefix: "Ise Hindi aur English mein cleanly translate karo: " },
              { label: "Idea", prefix: "5 viral YouTube video ideas do niche: " },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => {
                  playUiClick();
                  setInputText((curr) =>
                    curr.trim().startsWith(chip.prefix) ? curr : `${chip.prefix}${curr.trim()}`
                  );
                  promptInputRef.current?.focus();
                }}
                className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-cyan-500/18 border border-white/[0.09] hover:border-cyan-400/45 text-[11px] font-medium text-[#CBD5E1] hover:text-cyan-100 whitespace-nowrap shrink-0 cursor-pointer fv-tactile"
              >
                {chip.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              playUiSuccess();
              void sendMessage(inputText);
            }}
            className="flex items-center gap-2"
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isThinking}
              title="Add Photo / Screenshot / PDF (Max 5MB)"
              aria-label="Add photo or PDF"
              className="p-2.5 rounded-xl bg-[#060A14] border border-white/[0.1] hover:border-cyan-400/60 text-[#CBD5E1] hover:text-cyan-200 transition-colors cursor-pointer shrink-0 disabled:opacity-45 fv-tactile"
            >
              <Plus className="w-4 h-4" />
            </button>

            <input
              ref={promptInputRef}
              type="text"
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                baseInputBeforeDictationRef.current = e.target.value;
              }}
              placeholder={attachment ? "Photo/PDF ke baare mein puchho..." : "Kuch bhi puchho..."}
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#060A14] border border-white/[0.1] text-sm text-white placeholder:text-[#64748B] focus:border-cyan-400 focus:outline-none"
            />

            <button
              type="button"
              onClick={() => void handleMagicImprovePrompt()}
              disabled={!inputText.trim() || improvingPrompt || isThinking}
              title="Magic Prompt Improver — rewrite draft into a sharp prompt"
              aria-label="Improve prompt"
              className="p-2.5 rounded-xl bg-[#060A14] border border-violet-400/35 hover:border-violet-400 text-violet-300 hover:text-white transition-colors cursor-pointer shrink-0 disabled:opacity-40 fv-tactile"
            >
              <Wand2 className={`w-4 h-4 ${improvingPrompt ? "animate-spin" : ""}`} />
            </button>

            <button
              type="button"
              onClick={() => {
                baseInputBeforeDictationRef.current = inputText.trim();
                latestInlineTranscriptRef.current = "";
                inlineMic.toggleListening();
              }}
              disabled={isThinking}
              aria-label={inlineMic.isListening ? "Stop mic" : "Bolkar likhein"}
              title={
                handsFree
                  ? "Hands-Free Mic (auto-send on stop)"
                  : inlineMic.isListening
                  ? "Sun raha hai..."
                  : "Bolkar likhein"
              }
              className={`p-2.5 rounded-xl border transition-all cursor-pointer shrink-0 ${
                inlineMic.isListening
                  ? "bg-rose-500/25 border-rose-400 text-rose-200 shadow-lg shadow-rose-500/30 animate-pulse"
                  : handsFree
                  ? "bg-emerald-500/15 border-emerald-400/45 text-emerald-200 hover:bg-emerald-500/25"
                  : "bg-[#060A14] border-white/[0.1] text-[#CBD5E1] hover:text-cyan-200 hover:border-cyan-400/60"
              }`}
            >
              {inlineMic.isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <button
              type="submit"
              disabled={(!inputText.trim() && !attachment && !textDoc) || isThinking}
              aria-label="संदेश भेजें"
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 hover:brightness-110 disabled:opacity-45 text-white text-sm font-medium transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">भेजें</span>
            </button>
          </form>
          <p className="text-center text-[11px] sm:text-xs text-[#64748B] leading-snug select-none">
            Future Verse AI hai, isse galtiyan ho sakti hain. Zaroori jaankari khud check karein.
          </p>
        </div>
      </div>
    </div>
  );
};
