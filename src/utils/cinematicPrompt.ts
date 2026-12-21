import { PhotoQuality, PhotoStylePreset } from "../types/studio";

export interface PhotoStylePresetOption {
  id: PhotoStylePreset;
  label: string;
  shortDesc: string;
  promptSuffix: string;
  accentHex: string;
}

export const PHOTO_STYLE_PRESETS: PhotoStylePresetOption[] = [
  {
    id: "hollywood",
    label: "Hollywood Cinematic",
    shortDesc: "Teal & orange, anamorphic film look",
    promptSuffix:
      "Hollywood blockbuster cinematography, balanced teal-and-orange color grading, anamorphic widescreen lens flare, dynamic wide hero framing, crisp 35mm film grain",
    accentHex: "#38BDF8",
  },
  {
    id: "moody-neon",
    label: "Moody Neon",
    shortDesc: "Cyber rain reflections, glowing rim light",
    promptSuffix:
      "moody neon cyberpunk atmosphere, vibrant cyan and magenta rim lighting, glossy rain-slicked reflections, atmospheric volumetric haze, dramatic low-angle framing",
    accentHex: "#C084FC",
  },
  {
    id: "golden-hour",
    label: "Golden Hour",
    shortDesc: "Warm sunset rays, creamy bokeh",
    promptSuffix:
      "warm golden hour sunlight, soft glowing backlight haze, rich amber highlights and cool soft shadows, shallow depth of field creamy bokeh, serene editorial framing",
    accentHex: "#F59E0B",
  },
  {
    id: "dramatic-dark",
    label: "Dramatic Dark",
    shortDesc: "High contrast noir, chiaroscuro shadows",
    promptSuffix:
      "dramatic chiaroscuro studio lighting, deep rich shadows, crisp sculpted rim light, moody desaturated tone with bold specular highlights, intense close-up hero composition",
    accentHex: "#EF4444",
  },
  {
    id: "epic-fantasy",
    label: "Epic Fantasy",
    shortDesc: "Mythic scale, volumetric god rays",
    promptSuffix:
      "epic fantasy concept art realism, towering volumetric god rays piercing clouds, ethereal atmospheric depth, sweeping cinematic vista, luminous magical particles",
    accentHex: "#10B981",
  },
  {
    id: "clean-anime",
    label: "Clean 2D/Anime",
    shortDesc: "Crisp cel-shading, Makoto-style skies",
    promptSuffix:
      "clean modern Japanese anime feature film aesthetic, crisp linework, vibrant cel-shaded colors, luminous painted sky gradients, cinematic framing, zero clutter",
    accentHex: "#F472B6",
  },
];

const CINEMATIC_CORE =
  "dramatic volumetric lighting, crisp rim light, rich shadows, shallow depth of field with natural bokeh, subtle film grain, balanced cinematic color grading, dynamic camera framing, ultra-sharp micro-textures, no text, no watermark, no logo";

export function enhanceCinematicPrompt(
  rawPrompt: string,
  quality: PhotoQuality,
  preset: PhotoStylePreset,
  cinematicOn: boolean
): string {
  const clean = rawPrompt.trim().slice(0, 900);
  const presetObj =
    PHOTO_STYLE_PRESETS.find((p) => p.id === preset) || PHOTO_STYLE_PRESETS[0];

  const qualityTag =
    quality === "2d"
      ? "2D illustration, crisp studio art quality, clean vibrant colors"
      : quality === "3k"
      ? "3K high definition photography, crisp sharp details, natural micro-contrast"
      : "4K ultra HD photorealistic render, ultra-detailed textures, global illumination";

  if (!cinematicOn) {
    if (preset === "clean-anime") {
      return `${clean}. ${qualityTag}, ${presetObj.promptSuffix}, no text, no watermark.`;
    }
    return `${clean}. ${qualityTag}, no text, no watermark.`;
  }

  return `${clean}. ${presetObj.promptSuffix}. ${CINEMATIC_CORE}. ${qualityTag}.`;
}

export function buildPollinationsUrl(
  enhancedPrompt: string,
  aspectRatio: "16:9" | "9:16" | "1:1",
  seed?: number
): string {
  const dims =
    aspectRatio === "9:16"
      ? { w: 720, h: 1280 }
      : aspectRatio === "1:1"
      ? { w: 1024, h: 1024 }
      : { w: 1280, h: 720 };
  const safeSeed = seed ?? Math.floor(Math.random() * 999999);
  const encoded = encodeURIComponent(enhancedPrompt.slice(0, 1200));
  return `https://image.pollinations.ai/prompt/${encoded}?width=${dims.w}&height=${dims.h}&seed=${safeSeed}&model=flux&nologo=true&enhance=false`;
}
