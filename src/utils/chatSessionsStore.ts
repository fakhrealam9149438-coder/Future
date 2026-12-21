import { ChatMessage, ChatSession, RememberMeProfile } from "../types/studio";
import { WELCOME_MESSAGE } from "./memoryVault";

const SESSIONS_KEY = "fv_chat_sessions_v1";
const ACTIVE_SESSION_KEY = "fv_active_chat_session_v1";
const REMEMBER_ME_KEY = "fv_remember_me_v1";

export function createNewSession(welcomeText?: string): ChatSession {
  const now = new Date();
  const ts = now.toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" });
  const greeting: ChatMessage = {
    id: `welcome-${Date.now()}`,
    role: "assistant",
    text: welcomeText?.trim() || WELCOME_MESSAGE.text,
    timestamp: ts,
  };
  return {
    id: `sess-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: "New Chat",
    messages: [greeting],
    updatedAt: now.toISOString(),
  };
}

export function deriveSessionTitle(messages: ChatMessage[]): string {
  const firstUser = messages.find((m) => m.role === "user" && m.text.trim());
  if (!firstUser) return "New Chat";
  const clean = firstUser.text.replace(/\s+/g, " ").trim();
  return clean.length > 36 ? `${clean.slice(0, 36)}…` : clean;
}

export function loadChatSessions(seedMessages?: ChatMessage[]): ChatSession[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ChatSession[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.filter(
          (s) => s && typeof s.id === "string" && Array.isArray(s.messages)
        );
      }
    }
  } catch {
    // fallback below
  }
  const initialMsgs =
    seedMessages && seedMessages.length > 0 ? seedMessages : [WELCOME_MESSAGE];
  return [
    {
      id: "sess-initial",
      title: deriveSessionTitle(initialMsgs),
      messages: initialMsgs,
      updatedAt: new Date().toISOString(),
    },
  ];
}

export function saveChatSessions(sessions: ChatSession[]): void {
  try {
    // Strip heavy base64 image previews to keep localStorage lightweight on 4GB RAM Android
    const compact = sessions.slice(0, 30).map((s) => ({
      ...s,
      messages: s.messages.slice(-80).map((m) => ({
        ...m,
        attachmentPreview: undefined,
      })),
    }));
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(compact));
  } catch {
    try {
      const smaller = sessions.slice(0, 12).map((s) => ({
        ...s,
        messages: s.messages.slice(-40).map((m) => ({
          ...m,
          attachmentPreview: undefined,
        })),
      }));
      localStorage.setItem(SESSIONS_KEY, JSON.stringify(smaller));
    } catch {
      // ignore quota error
    }
  }
}

export function loadActiveSessionId(fallbackId: string): string {
  try {
    const saved = localStorage.getItem(ACTIVE_SESSION_KEY);
    return saved || fallbackId;
  } catch {
    return fallbackId;
  }
}

export function saveActiveSessionId(id: string): void {
  try {
    localStorage.setItem(ACTIVE_SESSION_KEY, id);
  } catch {
    // ignore
  }
}

export function exportChatSessionAsTxt(title: string, messages: ChatMessage[]): void {
  const header = [
    "Future Verse AI — Chat Export",
    `Title: ${title}`,
    `Date: ${new Date().toLocaleString("en-IN")}`,
    "=".repeat(42),
    "",
  ].join("\n");

  const body = messages
    .map((m) => {
      const who = m.role === "assistant" ? "Future Verse AI" : "You";
      const time = m.timestamp ? ` (${m.timestamp})` : "";
      return `[${who}${time}]\n${m.text}\n`;
    })
    .join("\n");

  const blob = new Blob([header + body], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  const safeName = title
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "future-verse-chat";
  a.href = url;
  a.download = `${safeName}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

export function loadRememberMeProfile(): RememberMeProfile {
  try {
    const raw = localStorage.getItem(REMEMBER_ME_KEY);
    if (!raw) {
      return { userName: "", channelName: "", preferredLanguage: "Hindi" };
    }
    const parsed = JSON.parse(raw) as Partial<RememberMeProfile>;
    return {
      userName: typeof parsed.userName === "string" ? parsed.userName : "",
      channelName: typeof parsed.channelName === "string" ? parsed.channelName : "",
      preferredLanguage:
        parsed.preferredLanguage === "English" ||
        parsed.preferredLanguage === "Hinglish" ||
        parsed.preferredLanguage === "Hindi"
          ? parsed.preferredLanguage
          : "Hindi",
    };
  } catch {
    return { userName: "", channelName: "", preferredLanguage: "Hindi" };
  }
}

export function saveRememberMeProfile(profile: RememberMeProfile): void {
  try {
    localStorage.setItem(REMEMBER_ME_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}
