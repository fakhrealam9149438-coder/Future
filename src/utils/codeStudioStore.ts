import { CodeStudioResult } from "../types/studio";

const CODE_STUDIO_KEY = "future_verse_code_studio_v1";

export interface CodeStudioSavedState {
  current: CodeStudioResult | null;
  history: CodeStudioResult[];
  lastPrompt: string;
}

export function loadCodeStudioState(): CodeStudioSavedState {
  try {
    const raw = localStorage.getItem(CODE_STUDIO_KEY);
    if (!raw) return { current: null, history: [], lastPrompt: "" };
    const parsed = JSON.parse(raw) as Partial<CodeStudioSavedState>;
    return {
      current: parsed.current && typeof parsed.current.code === "string" ? parsed.current : null,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 8) : [],
      lastPrompt: typeof parsed.lastPrompt === "string" ? parsed.lastPrompt : "",
    };
  } catch {
    return { current: null, history: [], lastPrompt: "" };
  }
}

export function saveCodeStudioState(state: CodeStudioSavedState): void {
  try {
    localStorage.setItem(
      CODE_STUDIO_KEY,
      JSON.stringify({
        current: state.current,
        history: state.history.slice(0, 8),
        lastPrompt: state.lastPrompt,
      })
    );
  } catch {
    // ignore storage quota errors on mobile devices
  }
}

export function clearCodeStudioState(): void {
  try {
    localStorage.removeItem(CODE_STUDIO_KEY);
  } catch {
    // ignore
  }
}
