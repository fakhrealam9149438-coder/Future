import {
  DEFAULT_4D_FX,
  DEFAULT_FACE_LOCK,
  DEFAULT_SETTINGS,
  FaceLockProfile,
  INITIAL_4D_SCENES,
  INITIAL_SAVED_PROJECTS,
  SavedProject,
  Scene4DFxState,
  Scene4DItem,
  StudioSettings,
} from "../types/studio";

const SETTINGS_KEY = "creatorbot_studio_settings_public_v1";
const SETTINGS_MALE_VOICE_MIGRATED_KEY = "creatorbot_male_voice_v2";
const VOICE_GENDER_KEY = "fv_voice_gender";
const PROJECTS_KEY = "creatorbot_studio_projects_hi_v1";
const FACE_LOCK_KEY = "creatorbot_face_lock_v1";
const SCENES_4D_KEY = "creatorbot_scenes_4d_v1";
const FX_4D_KEY = "creatorbot_fx_4d_v1";

export function loadStudioSettings(): StudioSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    const savedGender = localStorage.getItem(VOICE_GENDER_KEY);
    const initialGender = savedGender === "female" ? "female" : savedGender === "male" ? "male" : null;
    if (!raw) {
      if (initialGender === "female") {
        return { ...DEFAULT_SETTINGS, voiceGender: "female", speechPitch: 1.05, speechRate: 1.0 };
      }
      return DEFAULT_SETTINGS;
    }
    const parsed = JSON.parse(raw);
    const migrated = localStorage.getItem(SETTINGS_MALE_VOICE_MIGRATED_KEY) === "1";
    const voiceGender =
      initialGender || (parsed.voiceGender === "female" ? "female" : "male");
    const resolvedPitch =
      !migrated && voiceGender === "male" && (parsed.speechPitch === undefined || parsed.speechPitch >= 0.8)
        ? 0.65
        : typeof parsed.speechPitch === "number"
        ? parsed.speechPitch
        : voiceGender === "male"
        ? 0.65
        : 1.05;
    const resolvedRate =
      !migrated && voiceGender === "male" && (parsed.speechRate === undefined || parsed.speechRate >= 0.96)
        ? 0.92
        : typeof parsed.speechRate === "number"
        ? parsed.speechRate
        : voiceGender === "male"
        ? 0.92
        : 1.0;
    if (!migrated) {
      localStorage.setItem(SETTINGS_MALE_VOICE_MIGRATED_KEY, "1");
    }
    const channelName =
      typeof parsed.channelName === "string" &&
      parsed.channelName.trim() &&
      parsed.channelName.trim() !== "CreatorBot Studio"
        ? parsed.channelName
        : "Future Verse AI";
    const { pin: _oldPin, lockOnStartup: _oldLock, ...cleanParsed } = parsed;
    void _oldPin;
    void _oldLock;
    return {
      ...DEFAULT_SETTINGS,
      ...cleanParsed,
      voiceGender,
      channelName,
      speechRate: resolvedRate,
      speechPitch: resolvedPitch,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveStudioSettings(settings: StudioSettings): void {
  try {
    localStorage.setItem(SETTINGS_MALE_VOICE_MIGRATED_KEY, "1");
    localStorage.setItem(VOICE_GENDER_KEY, settings.voiceGender);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // स्टोरेज एरर को सुरक्षित रूप से अनदेखा करें
  }
}

export function loadSavedProjects(): SavedProject[] {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    if (!raw) return INITIAL_SAVED_PROJECTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_SAVED_PROJECTS;
  } catch {
    return INITIAL_SAVED_PROJECTS;
  }
}

export function saveProjects(projects: SavedProject[]): void {
  try {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // स्टोरेज एरर को सुरक्षित रूप से अनदेखा करें
  }
}

export function loadFaceLock(): FaceLockProfile {
  try {
    const raw = localStorage.getItem(FACE_LOCK_KEY);
    if (!raw) return DEFAULT_FACE_LOCK;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_FACE_LOCK, ...parsed };
  } catch {
    return DEFAULT_FACE_LOCK;
  }
}

export function saveFaceLock(profile: FaceLockProfile): void {
  try {
    localStorage.setItem(FACE_LOCK_KEY, JSON.stringify(profile));
  } catch {
    // अनदेखा करें
  }
}

export function load4DScenes(): Scene4DItem[] {
  try {
    const raw = localStorage.getItem(SCENES_4D_KEY);
    if (!raw) return INITIAL_4D_SCENES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_4D_SCENES;
  } catch {
    return INITIAL_4D_SCENES;
  }
}

export function save4DScenes(scenes: Scene4DItem[]): void {
  try {
    localStorage.setItem(SCENES_4D_KEY, JSON.stringify(scenes));
  } catch {
    // अनदेखा करें
  }
}

export function load4DFx(): Scene4DFxState {
  try {
    const raw = localStorage.getItem(FX_4D_KEY);
    if (!raw) return DEFAULT_4D_FX;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_4D_FX, ...parsed };
  } catch {
    return DEFAULT_4D_FX;
  }
}

export function save4DFx(fx: Scene4DFxState): void {
  try {
    localStorage.setItem(FX_4D_KEY, JSON.stringify(fx));
  } catch {
    // अनदेखा करें
  }
}

export function resetStudioStorage(): void {
  try {
    localStorage.removeItem(SETTINGS_KEY);
    localStorage.removeItem(PROJECTS_KEY);
    localStorage.removeItem(FACE_LOCK_KEY);
    localStorage.removeItem(SCENES_4D_KEY);
    localStorage.removeItem(FX_4D_KEY);
  } catch {
    // अनदेखा करें
  }
}
