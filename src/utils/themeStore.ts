import { useEffect, useState } from "react";

export type StudioThemeId =
  | "rgb-neon-dark"
  | "classic-dark-glass"
  | "ocean-blue"
  | "sunset-glow";

export type StudioColorMode = "dark" | "light";
export type StudioFontSize = "small" | "medium" | "large";
export type StudioDensity = "compact" | "comfortable";
export type LogoVariant = "infinity" | "star";
export type NeonPaletteId = "cyber-blue" | "royal-gold" | "neon-red";

export interface NeonPaletteOption {
  id: NeonPaletteId;
  label: string;
  swatch: string;
  colors: [string, string, string];
}

export const NEON_PALETTES: NeonPaletteOption[] = [
  {
    id: "cyber-blue",
    label: "Cyber Blue",
    swatch: "linear-gradient(135deg, #00F5FF, #8B5CF6, #EC4899)",
    colors: ["#00F5FF", "#8B5CF6", "#EC4899"],
  },
  {
    id: "royal-gold",
    label: "Royal Gold",
    swatch: "linear-gradient(135deg, #FFD700, #FF9900, #FFF3B0)",
    colors: ["#FFD700", "#FF9900", "#FFF3B0"],
  },
  {
    id: "neon-red",
    label: "Neon Red",
    swatch: "linear-gradient(135deg, #FF1744, #FF5252, #FF9100)",
    colors: ["#FF1744", "#FF5252", "#FF9100"],
  },
];

export interface StudioThemeOption {
  id: StudioThemeId;
  label: string;
  swatch: string;
}

export const STUDIO_THEMES: StudioThemeOption[] = [
  {
    id: "rgb-neon-dark",
    label: "RGB Neon Dark",
    swatch: "linear-gradient(135deg, #00F5FF, #8B5CF6, #EC4899, #10b981)",
  },
  {
    id: "classic-dark-glass",
    label: "Classic Dark Glass",
    swatch: "linear-gradient(135deg, #475569, #1e293b)",
  },
  {
    id: "ocean-blue",
    label: "Ocean Blue",
    swatch: "linear-gradient(135deg, #0284c7, #06b6d4, #38bdf8)",
  },
  {
    id: "sunset-glow",
    label: "Sunset Glow",
    swatch: "linear-gradient(135deg, #f97316, #ec4899, #a855f7)",
  },
];

export const STUDIO_FONT_SIZES: Array<{ id: StudioFontSize; label: string }> = [
  { id: "small", label: "Small" },
  { id: "medium", label: "Medium" },
  { id: "large", label: "Large" },
];

export const STUDIO_DENSITIES: Array<{ id: StudioDensity; label: string }> = [
  { id: "compact", label: "Compact" },
  { id: "comfortable", label: "Comfortable" },
];

const THEME_STORAGE_KEY = "future_verse_theme";
const COLOR_MODE_KEY = "future_verse_color_mode";
const FONT_STORAGE_KEY = "future_verse_font_size";
const DENSITY_STORAGE_KEY = "future_verse_density";
const LOGO_VARIANT_KEY = "fv_logo_variant";
const NEON_PALETTE_KEY = "fv_neon_palette";
const LITE_MODE_KEY = "fv_lite_mode";
const UI_PREF_EVENT = "fv-theme-changed";

function mapLegacyTheme(raw: string | null): StudioThemeId {
  if (
    raw === "rgb-neon-dark" ||
    raw === "classic-dark-glass" ||
    raw === "ocean-blue" ||
    raw === "sunset-glow"
  ) {
    return raw;
  }
  if (raw === "rgb-flow") return "rgb-neon-dark";
  if (raw === "stealth-dark") return "classic-dark-glass";
  if (raw === "cyber-cyan") return "ocean-blue";
  if (raw === "neon-purple") return "sunset-glow";
  return "rgb-neon-dark";
}

export function loadLogoVariant(): LogoVariant {
  try {
    const raw = localStorage.getItem(LOGO_VARIANT_KEY);
    if (raw === "infinity" || raw === "star") return raw;
  } catch {
    // ignore
  }
  return "infinity";
}

export function applyLogoVariant(variant: LogoVariant): void {
  try {
    localStorage.setItem(LOGO_VARIANT_KEY, variant);
  } catch {
    // ignore
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(UI_PREF_EVENT));
  }
}

export function loadNeonPalette(): NeonPaletteId {
  try {
    const raw = localStorage.getItem(NEON_PALETTE_KEY);
    if (raw === "cyber-blue" || raw === "royal-gold" || raw === "neon-red") return raw;
  } catch {
    // ignore
  }
  return "cyber-blue";
}

export function applyNeonPalette(palette: NeonPaletteId): void {
  try {
    localStorage.setItem(NEON_PALETTE_KEY, palette);
  } catch {
    // ignore
  }
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-fv-palette", palette);
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(UI_PREF_EVENT));
  }
}

export function loadLiteMode(): boolean {
  try {
    return localStorage.getItem(LITE_MODE_KEY) === "true";
  } catch {
    return false;
  }
}

export function applyLiteMode(lite: boolean): void {
  try {
    localStorage.setItem(LITE_MODE_KEY, String(lite));
  } catch {
    // ignore
  }
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-fv-lite", String(lite));
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(UI_PREF_EVENT));
  }
}

export function loadStudioColorMode(): StudioColorMode {
  try {
    const raw = localStorage.getItem(COLOR_MODE_KEY);
    if (raw === "light" || raw === "dark") return raw;
  } catch {
    // ignore storage errors
  }
  return "dark";
}

export function applyStudioColorMode(mode: StudioColorMode): void {
  try {
    localStorage.setItem(COLOR_MODE_KEY, mode);
  } catch {
    // ignore storage errors
  }
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-fv-mode", mode);
    if (mode === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(UI_PREF_EVENT));
  }
}

export function loadStudioTheme(): StudioThemeId {
  try {
    return mapLegacyTheme(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "rgb-neon-dark";
  }
}

export function loadStudioFontSize(): StudioFontSize {
  try {
    const raw = localStorage.getItem(FONT_STORAGE_KEY);
    if (raw === "small" || raw === "medium" || raw === "large") return raw;
  } catch {
    // ignore storage errors
  }
  return "medium";
}

export function loadStudioDensity(): StudioDensity {
  try {
    const raw = localStorage.getItem(DENSITY_STORAGE_KEY);
    if (raw === "compact" || raw === "comfortable") return raw;
  } catch {
    // ignore storage errors
  }
  return "comfortable";
}

export function applyStudioTheme(theme: StudioThemeId): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-fv-theme", theme);
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(UI_PREF_EVENT));
  }
}

export function applyStudioFontSize(size: StudioFontSize): void {
  try {
    localStorage.setItem(FONT_STORAGE_KEY, size);
  } catch {
    // ignore storage errors
  }
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-fv-font", size);
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(UI_PREF_EVENT));
  }
}

export function applyStudioDensity(density: StudioDensity): void {
  try {
    localStorage.setItem(DENSITY_STORAGE_KEY, density);
  } catch {
    // ignore storage errors
  }
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-fv-density", density);
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(UI_PREF_EVENT));
  }
}

export function useStudioTheme() {
  const [theme, setThemeState] = useState<StudioThemeId>(() => loadStudioTheme());
  const [colorMode, setColorModeState] = useState<StudioColorMode>(() => loadStudioColorMode());
  const [fontSize, setFontSizeState] = useState<StudioFontSize>(() => loadStudioFontSize());
  const [density, setDensityState] = useState<StudioDensity>(() => loadStudioDensity());
  const [logoVariant, setLogoVariantState] = useState<LogoVariant>(() => loadLogoVariant());
  const [neonPalette, setNeonPaletteState] = useState<NeonPaletteId>(() => loadNeonPalette());
  const [liteMode, setLiteModeState] = useState<boolean>(() => loadLiteMode());

  useEffect(() => {
    document.documentElement.setAttribute("data-fv-theme", theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute("data-fv-palette", neonPalette);
  }, [neonPalette]);

  useEffect(() => {
    document.documentElement.setAttribute("data-fv-lite", String(liteMode));
  }, [liteMode]);

  useEffect(() => {
    document.documentElement.setAttribute("data-fv-mode", colorMode);
    if (colorMode === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [colorMode]);

  useEffect(() => {
    document.documentElement.setAttribute("data-fv-font", fontSize);
  }, [fontSize]);

  useEffect(() => {
    document.documentElement.setAttribute("data-fv-density", density);
  }, [density]);

  useEffect(() => {
    const sync = () => {
      setThemeState(loadStudioTheme());
      setColorModeState(loadStudioColorMode());
      setFontSizeState(loadStudioFontSize());
      setDensityState(loadStudioDensity());
      setLogoVariantState(loadLogoVariant());
      setNeonPaletteState(loadNeonPalette());
      setLiteModeState(loadLiteMode());
    };
    window.addEventListener(UI_PREF_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(UI_PREF_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const setTheme = (next: StudioThemeId) => {
    applyStudioTheme(next);
    setThemeState(next);
  };

  const setColorMode = (next: StudioColorMode) => {
    applyStudioColorMode(next);
    setColorModeState(next);
  };

  const toggleColorMode = () => {
    setColorMode(colorMode === "dark" ? "light" : "dark");
  };

  const setFontSize = (next: StudioFontSize) => {
    applyStudioFontSize(next);
    setFontSizeState(next);
  };

  const setDensity = (next: StudioDensity) => {
    applyStudioDensity(next);
    setDensityState(next);
  };

  const setLogoVariant = (next: LogoVariant) => {
    applyLogoVariant(next);
    setLogoVariantState(next);
  };

  const setNeonPalette = (next: NeonPaletteId) => {
    applyNeonPalette(next);
    setNeonPaletteState(next);
  };

  const setLiteMode = (next: boolean) => {
    applyLiteMode(next);
    setLiteModeState(next);
  };

  const toggleLiteMode = () => {
    setLiteMode(!liteMode);
  };

  const cycleTheme = () => {
    const idx = STUDIO_THEMES.findIndex((t) => t.id === theme);
    const next = STUDIO_THEMES[(idx + 1) % STUDIO_THEMES.length].id;
    setTheme(next);
  };

  return {
    theme,
    setTheme,
    cycleTheme,
    colorMode,
    setColorMode,
    toggleColorMode,
    fontSize,
    setFontSize,
    density,
    setDensity,
    logoVariant,
    setLogoVariant,
    neonPalette,
    setNeonPalette,
    liteMode,
    setLiteMode,
    toggleLiteMode,
  };
}
