import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Box,
  Brain,
  Check,
  Clapperboard,
  Copy,
  FileText,
  Mic,
  MicOff,
  Paperclip,
  Play,
  Send,
  Square,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  AssistantAction,
  ChatAttachment,
  ChatMessage,
  ChatModelId,
  CompanionMood,
  HistoryItem,
  MemoryFact,
  MemoryVaultData,
  StudioLanguage,
  StudioSettings,
  VideoPackage,
  VoiceGender,
} from "../types/studio";
import { askFutureVerseAssistant, generateVideoPackageDirect } from "../utils/geminiClient";
import {
  formatVoiceOptionLabel,
  resolveVoicePlaybackConfig,
  sortVoicesForSelector,
  speakWithStudioVoice,
  stopStudioVoice,
} from "../utils/hindiVoice";
import { extractLocalUserHints } from "../utils/memoryVault";
import { formatReplyPunctuation } from "../utils/replyFormatter";
import { useSpeechToText } from "../utils/speechToText";
import {
  canConsumeQuota,
  consumeQuota,
  DAILY_LIMITS,
  LIMIT_REACHED_MESSAGE,
  useDailyUsage,
} from "../utils/usageLimits";
import { detectPhotoIntent, detectVideoIntent } from "../utils/videoIntent";
import { CompanionFace } from "./CompanionFace";
import { FutureVerseAvatar } from "./FutureVerseAvatar";
import { LiveRgbWaveform } from "./LiveRgbWaveform";

interface VoiceAssistantViewProps {
  settings: StudioSettings;
  memoryVault: MemoryVaultData;
  onUpdateMemoryVault: (updater: (prev: MemoryVaultData) => MemoryVaultData) => void;
  onOpenMemoryVault: () => void;
  onChangeLanguage: (lang: StudioLanguage) => void;
  onChangeVoiceName: (voiceName: string) => void;
  onChangeVoiceGender: (gender: VoiceGender) => void;
  onSendVideoPackageTo4D: (pkg: VideoPackage) => void;
  onExecuteAction: (action: AssistantAction) => void;
  onSaveHistory?: (entry: Omit<HistoryItem, "id" | "createdAt">) => void;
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

export const VoiceAssistantView: React.FC<VoiceAssistantViewProps> = ({
  settings,
  memoryVault,
  onUpdateMemoryVault,
  onOpenMemoryVault,
  onChangeLanguage,
  onChangeVoiceName,
  onChangeVoiceGender,
  onSendVideoPackageTo4D,
  onExecuteAction,
  onSaveHistory,
}) => {
  const messages = memoryVault.chatHistory;
  const { remainingChat, isDevMode } = useDailyUsage();

  const [inputText, setInputText] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [thinkingMode, setThinkingMode] = useState<"chat" | "video">("chat");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [speechLevel, setSpeechLevel] = useState(0.75);
  const [mood, setMood] = useState<CompanionMood>("neutral");
  const [muted, setMuted] = useState(!settings.autoSpeak);
  const [errorMsg, setErrorMsg] = useState("");
  const [speechSupported, setSpeechSupported] = useState(true);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedModel, setSelectedModel] = useState<ChatModelId>("gemini");
  const [attachment, setAttachment] = useState<ChatAttachment | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const speakTimerRef = useRef<number | null>(null);
  const baseInputBeforeDictationRef = useRef("");

  const inlineMic = useSpeechToText({
    initialLang: "hi-IN",
    onResult: (transcript) => {
      const prefix = baseInputBeforeDictationRef.current
        ? `${baseInputBeforeDictationRef.current} `
        : "";
      setInputText(`${prefix}${transcript}`);
    },
  });

  useEffect(() => {
    setMuted(!settings.autoSpeak);
  }, [settings.autoSpeak]);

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
          // अनदेखा करें
        }
      }
      if (speakTimerRef.current) {
        window.clearInterval(speakTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isThinking]);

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
    if (muted && !force) return;
    stopSpeaking();

    speakWithStudioVoice({
      text,
      settings,
      language: lang,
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

  const handlePickAttachment = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setErrorMsg("Sirf .jpg, .png, .webp ya .pdf file upload karein.");
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      setErrorMsg("File 5MB se chhoti honi chahiye.");
      return;
    }
    setErrorMsg("");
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

  const sendMessage = async (textToSend: string, overrideLang?: StudioLanguage) => {
    const currentAttachment = attachment;
    const trimmed =
      textToSend.trim() ||
      (currentAttachment ? "Ise step-by-step solve aur explain karo." : "");
    if (!trimmed || isThinking) return;

    const activeLang = overrideLang ?? settings.language;
    if (overrideLang && overrideLang !== settings.language) {
      onChangeLanguage(overrideLang);
    }

    const isPhotoRequest = !currentAttachment && detectPhotoIntent(trimmed);
    const isVideoRequest = !currentAttachment && !isPhotoRequest && detectVideoIntent(trimmed);

    // #15 Daily free usage guard BEFORE hitting any Gemini API endpoint
    if (!isPhotoRequest) {
      const quotaType = isVideoRequest ? "video" : "chat";
      if (!canConsumeQuota(quotaType)) {
        setErrorMsg(LIMIT_REACHED_MESSAGE);
        setMood("neutral");
        return;
      }
    }

    setErrorMsg("");
    setInputText("");
    baseInputBeforeDictationRef.current = "";
    setInterimTranscript("");
    setAttachment(null);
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

    const localHints = extractLocalUserHints(trimmed);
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
    const nextHistory = [...messages, userMsg];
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
        consumeQuota("video");
        const videoData = await generateVideoPackageDirect({
          message: trimmed,
          language: activeLang,
          channelName: settings.channelName,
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
        speakText(botMsg.text, activeLang, botMsg.id);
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
        onUpdateMemoryVault((prev) => ({
          ...prev,
          chatHistory: [...prev.chatHistory, botMsg],
          updatedAt: new Date().toISOString(),
        }));
        setMood("excited");
        speakText(botMsg.text, activeLang, botMsg.id);
        setTimeout(() => {
          onExecuteAction({ type: "open_tab", tab: "photo" });
        }, 600);
        return;
      }

      consumeQuota("chat");
      const data = await askFutureVerseAssistant({
        message: trimmed,
        language: activeLang,
        channelName: settings.channelName,
        niche: settings.channelNiche,
        history: nextHistory.slice(-10).map((m) => ({ role: m.role, text: m.text })),
        memoryVault: vaultForRequest,
        modelId: selectedModel,
        attachment: currentAttachment || undefined,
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
      };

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
      speakText(data.reply, activeLang, botMsg.id);

      if (data.action && data.action.type !== "none") {
        setTimeout(() => {
          onExecuteAction(data.action!);
        }, 750);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Future Verse AI से जुड़ने में त्रुटि हुई।";
      setErrorMsg(msg);
      setMood("neutral");
    } finally {
      setIsThinking(false);
    }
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
        sendMessage(finalTranscript.trim());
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

  const voiceConfig = resolveVoicePlaybackConfig(availableVoices, settings, settings.language);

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
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={toggleListening}
              disabled={!speechSupported || isThinking}
              className={`px-6 py-3 rounded-lg text-sm font-semibold transition-all flex items-center gap-2.5 cursor-pointer whitespace-nowrap disabled:opacity-50 ${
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
                aria-label="बोलना रोकें"
                className="p-3 rounded-lg bg-[#191D26] border border-[#22D3EE]/40 text-[#22D3EE] hover:bg-[#222836] transition-colors cursor-pointer"
              >
                <Square className="w-4 h-4 fill-current" />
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

          {/* आवाज़ का लिंग (Male / Female) और Voice Selector */}
          <div className="pt-3 border-t border-white/[0.07] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#94A3B8]">Voice Gender · आवाज़</span>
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
            </div>

            <div className="flex items-center justify-between gap-2">
              <label htmlFor="assistant-voice-selector" className="text-xs text-[#94A3B8]">
                आवाज़ चुनें (Voice Selector) · पिच {voiceConfig.pitch.toFixed(2)} · गति {voiceConfig.rate.toFixed(2)}x
              </label>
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
                className="text-[11px] font-medium text-[#22D3EE] hover:text-white cursor-pointer whitespace-nowrap"
              >
                टेस्ट करें
              </button>
            </div>
            <select
              id="assistant-voice-selector"
              value={settings.voiceName}
              onChange={(e) => onChangeVoiceName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#0B0D11] border border-white/[0.08] text-xs text-white focus:border-[#22D3EE] focus:outline-none"
            >
              <option value="">
                {settings.voiceGender === "male"
                  ? "ऑटो (पुरुष हिंदी/इंग्लिश · hi-IN-Neural / Madhur / Hemant)"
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
            {voiceConfig.fallbackTuningActive && settings.voiceGender === "male" && (
              <p className="text-[11px] text-[#64748B]">
                Pitch {voiceConfig.pitch.toFixed(2)} · Rate {voiceConfig.rate.toFixed(2)}x
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-white/[0.07]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd.label}
                  type="button"
                  onClick={() => sendMessage(cmd.prompt, cmd.lang)}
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

      {/* दायाँ बातचीत पैनल + ऑटो वीडियो मोड पैकेज */}
      <div className="xl:col-span-7 rounded-xl bg-[#13161C] border border-white/[0.08] flex flex-col min-h-[540px] max-h-[720px]">
        <div className="px-5 sm:px-6 py-3.5 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <FutureVerseAvatar size={32} isSpeaking={isSpeaking} isThinking={isThinking} />
            <h3 className="font-display text-base font-semibold text-white truncate">
              Future Verse AI
            </h3>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-mono border whitespace-nowrap ${
                isDevMode
                  ? "bg-emerald-500/15 border-emerald-400/40 text-emerald-200"
                  : remainingChat === 0
                  ? "bg-rose-500/15 border-rose-400/35 text-rose-200"
                  : "bg-cyan-500/10 border-cyan-400/25 text-cyan-200"
              }`}
            >
              {isDevMode ? "DEV • Unlimited" : `${remainingChat}/${DAILY_LIMITS.chat} chats left`}
            </span>
            <button
              type="button"
              onClick={onOpenMemoryVault}
              className="px-2.5 py-1.5 rounded-lg bg-[#060A14] hover:bg-white/10 border border-white/[0.08] text-xs text-[#CBD5E1] hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Brain className="w-3.5 h-3.5 text-cyan-400" />
              <span>Memory ({memoryVault.facts.length})</span>
            </button>
          </div>
        </div>

        <div className="fv-chat-scroll flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {messages.map((msg) => {
            const isBot = msg.role === "assistant";
            const msgSpeaking = isSpeaking && speakingMsgId === msg.id;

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
                  className={`flex flex-col min-w-0 max-w-[90%] ${
                    isBot ? "items-start" : "items-end"
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs text-[#64748B] mb-1.5">
                    <span>{isBot ? "Future Verse AI" : settings.channelName}</span>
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
                    <p className="whitespace-pre-line">{msg.text}</p>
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

                        {/* Hook */}
                        <div className="rounded-lg bg-[#0B0D11] border border-white/[0.07] p-3 space-y-1">
                          <span className="text-[11px] font-medium text-[#C084FC]">
                            शुरुआती हुक (0–3s Hook)
                          </span>
                          <p className="text-xs text-white leading-relaxed">
                            {msg.videoPackage.hook}
                          </p>
                        </div>

                        {/* Scene-by-Scene Visual Prompts */}
                        <div className="space-y-2.5">
                          <p className="text-xs font-medium text-white">
                            दृश्य-दर-दृश्य विज़ुअल प्रॉम्प्ट्स (Scene-by-Scene Prompts)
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
                                    <span>{copiedKey === sceneCopyKey ? "कॉपी!" : "प्रॉम्प्ट"}</span>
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

                        {/* Full Hindi Voiceover Script */}
                        <div className="rounded-lg bg-[#0B0D11] border border-white/[0.07] p-3 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-medium text-[#22D3EE]">
                              पूरी हिंदी वॉइसओवर स्क्रिप्ट
                            </span>
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() =>
                                  speakText(
                                    msg.videoPackage!.hindiVoiceoverScript,
                                    "Hindi",
                                    msg.id,
                                    true
                                  )
                                }
                                className="text-[11px] text-[#22D3EE] hover:text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <Play className="w-3 h-3" />
                                <span>आवाज़ सुनें</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(
                                    `vo-${msg.id}`,
                                    msg.videoPackage!.hindiVoiceoverScript
                                  )
                                }
                                className="text-[11px] text-[#94A3B8] hover:text-white flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                {copiedKey === `vo-${msg.id}` ? (
                                  <Check className="w-3 h-3 text-[#10B981]" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                                <span>{copiedKey === `vo-${msg.id}` ? "कॉपी!" : "कॉपी"}</span>
                              </button>
                            </div>
                          </div>
                          <p className="text-xs text-[#E2E8F0] leading-relaxed whitespace-pre-line">
                            {msg.videoPackage.hindiVoiceoverScript}
                          </p>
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
              className="rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/30 px-4 py-3 text-xs text-[#FCA5A5]"
              role="alert"
            >
              {errorMsg}
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        <div className="p-4 pt-3 border-t border-white/[0.08] space-y-2.5">
          {/* #19 Free Multi-Model Switcher right above input */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <label htmlFor="chat-model-switcher" className="text-[11px] text-[#94A3B8] shrink-0">
                Model
              </label>
              <select
                id="chat-model-switcher"
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value as ChatModelId)}
                className="px-2.5 py-1 rounded-lg bg-[#060A14] border border-white/[0.1] text-[11px] text-cyan-100 focus:border-cyan-400 focus:outline-none max-w-[240px]"
              >
                {MODEL_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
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

          {/* #22 Staged Attachment Preview & Quick Chips */}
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
                    onClick={() => sendMessage(chip)}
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
            label={inlineMic.lang === "hi-IN" ? "Hindi voice sun raha hoon..." : "Listening (English)..."}
          />

          {inlineMic.error && (
            <p className="text-[11px] text-amber-300 px-1">{inlineMic.error}</p>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
            onChange={handlePickAttachment}
            className="hidden"
          />

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(inputText);
            }}
            className="flex items-center gap-2"
          >
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isThinking}
              title="Photo ya PDF attach karein (Max 5MB)"
              aria-label="Attach photo or PDF"
              className="p-2.5 rounded-xl bg-[#060A14] border border-white/[0.1] hover:border-cyan-400/60 text-[#CBD5E1] hover:text-cyan-200 transition-colors cursor-pointer shrink-0 disabled:opacity-45"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            <input
              type="text"
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                baseInputBeforeDictationRef.current = e.target.value;
              }}
              placeholder={attachment ? "Sawalo ke baare mein puchho..." : "Kuch bhi puchho..."}
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#060A14] border border-white/[0.1] text-sm text-white placeholder:text-[#64748B] focus:border-cyan-400 focus:outline-none"
            />

            <button
              type="button"
              onClick={() => {
                baseInputBeforeDictationRef.current = inputText.trim();
                inlineMic.toggleListening();
              }}
              disabled={isThinking}
              aria-label={inlineMic.isListening ? "Stop mic" : "Bolkar likhein"}
              title={inlineMic.isListening ? "Sun raha hai..." : "Bolkar likhein"}
              className={`p-2.5 rounded-xl border transition-all cursor-pointer shrink-0 ${
                inlineMic.isListening
                  ? "bg-rose-500/25 border-rose-400 text-rose-200 shadow-lg shadow-rose-500/30 animate-pulse"
                  : "bg-[#060A14] border-white/[0.1] text-[#CBD5E1] hover:text-cyan-200 hover:border-cyan-400/60"
              }`}
            >
              {inlineMic.isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <button
              type="submit"
              disabled={(!inputText.trim() && !attachment) || isThinking}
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
