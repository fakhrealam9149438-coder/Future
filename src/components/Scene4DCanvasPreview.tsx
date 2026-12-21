import React, { useEffect, useRef, useState } from "react";
import {
  Box,
  CloudFog,
  CloudRain,
  Download,
  Eye,
  EyeOff,
  Flame,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Smartphone,
  Sparkles,
  Square,
  Subtitles,
  Vibrate,
  Video,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import {
  DEFAULT_STUDIO_EDITOR,
  FaceLockProfile,
  Scene4DFxState,
  Scene4DItem,
  SceneVisualMode,
  SceneVisualTheme,
  StudioEditorState,
  StudioSettings,
} from "../types/studio";
import {
  MUSIC_PRESETS,
  MusicPresetId,
  SFX_OPTIONS,
  studioAudioMixer,
} from "../utils/audioMixer";
import {
  formatVoiceOptionLabel,
  sortVoicesForSelector,
  speakWithStudioVoice,
} from "../utils/hindiVoice";
import {
  createEngineState,
  detectVisualTheme,
  renderScene4DFrame,
  VISUAL_THEMES,
} from "../utils/scene4dVisualEngine";
import { LiveStudioEditor } from "./LiveStudioEditor";

interface Scene4DCanvasPreviewProps {
  scenes: Scene4DItem[];
  activeSceneIndex: number;
  faceLock: FaceLockProfile;
  fx: Scene4DFxState;
  settings: StudioSettings;
  visualMode: SceneVisualMode;
  onChangeVisualMode: (mode: SceneVisualMode) => void;
  onChangeSceneTheme: (sceneId: string, theme: SceneVisualTheme) => void;
  onChangeVoiceName: (voiceName: string) => void;
  onToggleFx: (key: keyof Scene4DFxState) => void;
  onSelectSceneIndex: (index: number) => void;
  onUpdateSceneSubtitle?: (sceneId: string, nextText: string) => void;
  onVideoRendered?: (blobUrl: string, filename: string) => void;
  autoPlaySignal?: number;
  recommendedMusic?: MusicPresetId;
}

const THEME_ORDER: SceneVisualTheme[] = [
  "cyber-city",
  "space-galaxy",
  "ai-lab",
  "fire-action",
  "ocean-storm",
  "nature-temple",
  "neon-cinematic",
];

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm}:${ss.toString().padStart(2, "0")}`;
}

export const Scene4DCanvasPreview: React.FC<Scene4DCanvasPreviewProps> = ({
  scenes,
  activeSceneIndex,
  faceLock,
  fx,
  settings,
  visualMode,
  onChangeVisualMode,
  onChangeSceneTheme,
  onChangeVoiceName,
  onToggleFx,
  onSelectSceneIndex,
  onUpdateSceneSubtitle,
  onVideoRendered,
  autoPlaySignal,
  recommendedMusic,
}) => {
  const [editorState, setEditorState] = useState<StudioEditorState>({
    ...DEFAULT_STUDIO_EDITOR,
    trimDurationSec: Math.max(20, scenes.length * 20),
  });
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isMixerOpen, setIsMixerOpen] = useState(false);
  const [musicPreset, setMusicPreset] = useState<MusicPresetId>("cinematic");
  const [musicVolume, setMusicVolume] = useState(0.45);
  const [voiceVolume, setVoiceVolume] = useState(0.95);
  const [isPlaying, setIsPlaying] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [showHud, setShowHud] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [currentTime, setCurrentTime] = useState(activeSceneIndex * 20);
  const [gyroActive, setGyroActive] = useState(false);
  const [gyroPromptNeeded, setGyroPromptNeeded] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatus, setExportStatus] = useState("");
  const [subtitleDraft, setSubtitleDraft] = useState("");
  const [recordedVideo, setRecordedVideo] = useState<{
    url: string;
    filename: string;
    ext: string;
    sizeMb: string;
  } | null>(null);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const tiltWrapperRef = useRef<HTMLDivElement | null>(null);
  const currentTimeRef = useRef<number>(activeSceneIndex * 20);
  const imageCacheRef = useRef<Record<string, HTMLImageElement>>({});
  const targetTiltRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const smoothTiltRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isDraggingRef = useRef(false);
  const lastSpokenSceneRef = useRef<number>(-1);
  const engineStateRef = useRef(createEngineState());
  const stopExportEarlyRef = useRef<(() => void) | null>(null);
  const recordedUrlRef = useRef<string | null>(null);

  const rawTotalDuration = Math.max(20, scenes.length * 20);
  const totalDuration = Math.min(rawTotalDuration, Math.max(5, editorState.trimDurationSec || rawTotalDuration));
  const activeScene = scenes[Math.min(scenes.length - 1, Math.max(0, activeSceneIndex))];
  const detectedThemeId: SceneVisualTheme = activeScene
    ? activeScene.visualTheme ||
      detectVisualTheme(
        `${activeScene.titleHi} ${activeScene.storyBeatHi} ${activeScene.promptPart1} ${faceLock.setting}`
      )
    : "neon-cinematic";

  // Keep trim ceiling synced when scene count increases
  useEffect(() => {
    setEditorState((prev) => ({
      ...prev,
      trimDurationSec: Math.max(prev.trimDurationSec, rawTotalDuration),
    }));
  }, [rawTotalDuration]);

  // Apply AI recommended music preset when a fresh blueprint is loaded
  useEffect(() => {
    if (recommendedMusic) {
      setMusicPreset(recommendedMusic);
      if (isPlaying && !isExporting && recommendedMusic !== "none") {
        studioAudioMixer.startMusic(recommendedMusic);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recommendedMusic]);

  // Sync music mixer volume
  useEffect(() => {
    studioAudioMixer.setMusicVolume(musicVolume);
  }, [musicVolume]);

  // Sync subtitle draft with active scene
  useEffect(() => {
    if (!activeScene) return;
    setSubtitleDraft(activeScene.hindiVoiceover || activeScene.storyBeatHi || "");
  }, [activeScene?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Stop background music cleanly on unmount
  useEffect(() => {
    return () => {
      studioAudioMixer.stopMusic();
    };
  }, []);

  // Jump playhead when a new prompt/blueprint triggers autoPlay
  useEffect(() => {
    if (!autoPlaySignal) return;
    const targetSec = Math.min(totalDuration - 0.1, activeSceneIndex * 20);
    currentTimeRef.current = Math.max(0, targetSec);
    setCurrentTime(Math.max(0, targetSec));
    setIsPlaying(true);
    lastSpokenSceneRef.current = -1;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlaySignal]);

  // Sync playhead when clicking another scene card while paused
  useEffect(() => {
    if (!isPlaying && !isExporting) {
      const nextT = Math.min(totalDuration, activeSceneIndex * 20);
      currentTimeRef.current = nextT;
      setCurrentTime(nextT);
    }
  }, [activeSceneIndex, isPlaying, isExporting, totalDuration]);

  // Preload Face Lock / custom scene images
  useEffect(() => {
    const urls = new Set<string>();
    if (faceLock.referenceImageUrl) urls.add(faceLock.referenceImageUrl);
    scenes.forEach((s) => {
      if (s.customImageUrl) urls.add(s.customImageUrl);
    });

    urls.forEach((url) => {
      if (imageCacheRef.current[url]) return;
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = url;
      img.onload = () => {
        imageCacheRef.current[url] = img;
      };
    });
  }, [scenes, faceLock.referenceImageUrl]);

  // Cleanup recorded object URL on unmount
  useEffect(() => {
    return () => {
      if (recordedUrlRef.current) {
        URL.revokeObjectURL(recordedUrlRef.current);
      }
    };
  }, []);

  // Device orientation tilt parallax
  useEffect(() => {
    const devOri = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<"granted" | "denied">;
    };
    if (typeof window !== "undefined" && "DeviceOrientationEvent" in window) {
      if (typeof devOri?.requestPermission === "function") {
        setGyroPromptNeeded(true);
      } else {
        const onOrientation = (e: DeviceOrientationEvent) => {
          if (e.gamma === null || e.beta === null) return;
          const nx = Math.max(-1, Math.min(1, e.gamma / 28));
          const ny = Math.max(-1, Math.min(1, (e.beta - 35) / 28));
          targetTiltRef.current = { x: nx, y: ny };
          setGyroActive(true);
        };
        window.addEventListener("deviceorientation", onOrientation, true);
        return () => window.removeEventListener("deviceorientation", onOrientation, true);
      }
    }
  }, []);

  const requestMobileGyro = async () => {
    const devOri = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<"granted" | "denied">;
    };
    if (typeof devOri?.requestPermission !== "function") return;
    try {
      const res = await devOri.requestPermission();
      if (res === "granted") {
        setGyroPromptNeeded(false);
        setGyroActive(true);
        window.addEventListener(
          "deviceorientation",
          (e: DeviceOrientationEvent) => {
            if (e.gamma === null || e.beta === null) return;
            targetTiltRef.current = {
              x: Math.max(-1, Math.min(1, e.gamma / 28)),
              y: Math.max(-1, Math.min(1, (e.beta - 35) / 28)),
            };
          },
          true
        );
      }
    } catch {
      // Ignore permission rejection
    }
  };

  const stopVoiceover = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    lastSpokenSceneRef.current = -1;
  };

  const speakSceneHindi = (scene: Scene4DItem, idx: number) => {
    if (!voiceEnabled) return;
    if (lastSpokenSceneRef.current === idx) return;
    lastSpokenSceneRef.current = idx;

    speakWithStudioVoice({
      text: scene.hindiVoiceover || scene.storyBeatHi,
      settings,
      language: "Hindi",
      volume: voiceVolume,
    });
  };

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const loadVoices = () => {
      setAvailableVoices(window.speechSynthesis.getVoices());
    };
    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
      stopVoiceover();
    };
  }, []);

  const drawCanvasAtTime = (timeSec: number, dtSec: number) => {
    const canvas = canvasRef.current;
    if (!canvas || scenes.length === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const sceneIdx = Math.min(scenes.length - 1, Math.max(0, Math.floor(timeSec / 20)));
    const scene = scenes[sceneIdx];

    // Smooth camera parallax
    const driftSpeed = visualMode === "4d" ? 0.95 : 0.45;
    const driftAmp = visualMode === "4d" ? 0.42 : 0.25;
    const autoX = isDraggingRef.current || gyroActive ? 0 : Math.sin(timeSec * driftSpeed) * driftAmp;
    const autoY =
      isDraggingRef.current || gyroActive ? 0 : Math.cos(timeSec * (driftSpeed * 0.72)) * (driftAmp * 0.65);

    const goalX = targetTiltRef.current.x + autoX;
    const goalY = targetTiltRef.current.y + autoY;
    smoothTiltRef.current.x += (goalX - smoothTiltRef.current.x) * 0.1;
    smoothTiltRef.current.y += (goalY - smoothTiltRef.current.y) * 0.1;

    const charImgUrl = scene.customImageUrl || faceLock.referenceImageUrl;
    const charImg = charImgUrl ? imageCacheRef.current[charImgUrl] : undefined;

    const overrideText =
      sceneIdx === activeSceneIndex && subtitleDraft !== (scene.hindiVoiceover || scene.storyBeatHi || "")
        ? subtitleDraft
        : undefined;

    renderScene4DFrame({
      ctx,
      width: canvas.width,
      height: canvas.height,
      state: engineStateRef.current,
      scene,
      sceneIndex: sceneIdx,
      totalDuration,
      timeSec,
      dtSec,
      aspect: editorState.aspect,
      visualMode,
      faceLock,
      fx,
      px: smoothTiltRef.current.x,
      py: smoothTiltRef.current.y,
      charImg,
      showHud,
      editor: editorState,
      subtitleOverrideText: overrideText,
    });
  };

  // Continuous live animation loop
  useEffect(() => {
    let rafId = 0;
    let lastNow = performance.now();
    let lastUiSync = 0;
    let idleClock = currentTimeRef.current;

    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      const dt = rawDt * Math.max(0.5, Math.min(2, editorState.speed || 1));
      lastNow = now;

      if (isPlaying && !isExporting) {
        let nextTime = currentTimeRef.current + dt;
        if (nextTime >= totalDuration) {
          nextTime = 0;
          lastSpokenSceneRef.current = -1;
        }
        currentTimeRef.current = nextTime;
        idleClock = nextTime;

        if (now - lastUiSync > 90) {
          lastUiSync = now;
          setCurrentTime(nextTime);
        }

        const playingIdx = Math.min(scenes.length - 1, Math.floor(nextTime / 20));
        if (playingIdx !== activeSceneIndex) {
          onSelectSceneIndex(playingIdx);
        }
        speakSceneHindi(scenes[playingIdx], playingIdx);
        drawCanvasAtTime(nextTime, dt);
      } else if (!isExporting) {
        idleClock += rawDt * 0.4;
        drawCanvasAtTime(currentTimeRef.current + Math.sin(idleClock) * 0.0001, rawDt * 0.35);
      }

      if (tiltWrapperRef.current) {
        const tx = smoothTiltRef.current.x;
        const ty = smoothTiltRef.current.y;
        const tiltDeg = visualMode === "4d" ? 6.5 : 3.5;
        tiltWrapperRef.current.style.transform = `rotateY(${(tx * tiltDeg).toFixed(2)}deg) rotateX(${(-ty * (tiltDeg * 0.8)).toFixed(2)}deg)`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isPlaying,
    isExporting,
    scenes,
    fx,
    faceLock,
    editorState,
    visualMode,
    showHud,
    totalDuration,
    voiceEnabled,
    voiceVolume,
    subtitleDraft,
    activeSceneIndex,
  ]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = stageContainerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    targetTiltRef.current = {
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
    };
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      stopVoiceover();
      studioAudioMixer.stopMusic();
    } else {
      if (currentTimeRef.current >= totalDuration - 0.2) {
        currentTimeRef.current = 0;
        setCurrentTime(0);
      }
      lastSpokenSceneRef.current = -1;
      setIsPlaying(true);
      if (musicPreset !== "none") {
        studioAudioMixer.startMusic(musicPreset);
      }
    }
  };

  const handleExportVideo = () => {
    const canvas = canvasRef.current;
    if (!canvas || isExporting) return;

    if (typeof MediaRecorder === "undefined" || !canvas.captureStream) {
      setExportStatus(
        "इस ब्राउज़र में वीडियो रिकॉर्डिंग उपलब्ध नहीं है। कृपया Chrome, Edge या नवीनतम Safari का उपयोग करें।"
      );
      return;
    }

    setIsPlaying(false);
    stopVoiceover();
    studioAudioMixer.stopMusic();
    setIsExporting(true);
    setExportProgress(0);
    setExportStatus(
      `${visualMode.toUpperCase()} वीडियो रिकॉर्ड हो रहा है${
        musicPreset !== "none" ? " (ऑडियो सहित)" : ""
      }... (चाहें तो कभी भी रोककर सेव करें)`
    );

    const videoStream = canvas.captureStream(30);
    let combinedStream: MediaStream = videoStream;

    if (musicPreset !== "none") {
      try {
        studioAudioMixer.setMusicVolume(musicVolume);
        studioAudioMixer.startMusic(musicPreset);
        const audioTracks = studioAudioMixer.getCaptureAudioTracks();
        if (audioTracks.length > 0) {
          combinedStream = new MediaStream([...videoStream.getVideoTracks(), ...audioTracks]);
        }
      } catch {
        // Gracefully fall back to video-only stream if audio capture fails on mobile
        combinedStream = videoStream;
      }
    }

    const mimeCandidates = [
      "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
      "video/mp4;codecs=avc1.42E01E",
      "video/mp4",
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm;codecs=vp9",
      "video/webm;codecs=vp8",
      "video/webm",
    ];
    const supportedMime =
      mimeCandidates.find((m) => {
        try {
          return MediaRecorder.isTypeSupported(m);
        } catch {
          return false;
        }
      }) || "";
    const isMp4 = supportedMime.startsWith("video/mp4");
    const ext = isMp4 ? "mp4" : "webm";

    const chunks: Blob[] = [];
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(
        combinedStream,
        supportedMime
          ? { mimeType: supportedMime, videoBitsPerSecond: 4200000 }
          : { videoBitsPerSecond: 3800000 }
      );
    } catch {
      recorder = new MediaRecorder(videoStream);
    }

    let cancelled = false;
    let recordedDurationSec = totalDuration;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    recorder.onstop = () => {
      stopExportEarlyRef.current = null;
      studioAudioMixer.stopMusic();
      videoStream.getTracks().forEach((t) => t.stop());

      if (chunks.length === 0) {
        setIsExporting(false);
        setExportStatus("रिकॉर्डिंग डेटा नहीं बन पाया। कृपया दोबारा प्रयास करें।");
        return;
      }

      const blobType = supportedMime || (isMp4 ? "video/mp4" : "video/webm");
      const blob = new Blob(chunks, { type: blobType });
      const url = URL.createObjectURL(blob);
      if (recordedUrlRef.current) {
        URL.revokeObjectURL(recordedUrlRef.current);
      }
      recordedUrlRef.current = url;

      const secsLabel = Math.max(1, Math.round(recordedDurationSec));
      const filename = `future-verse-ai-${visualMode}-${secsLabel}s-${Date.now()}.${ext}`;
      const sizeMb = (blob.size / (1024 * 1024)).toFixed(2);

      setRecordedVideo({ url, filename, ext: ext.toUpperCase(), sizeMb });
      if (onVideoRendered) onVideoRendered(url, filename);

      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      setIsExporting(false);
      setExportProgress(100);
      setExportStatus(`वीडियो तैयार है (${ext.toUpperCase()} · ${sizeMb} MB) — नीचे से चलाएँ या डाउनलोड करें।`);
    };

    stopExportEarlyRef.current = () => {
      if (cancelled) return;
      cancelled = true;
      if (recorder.state !== "inactive") {
        recorder.stop();
      }
    };

    recorder.start(200);
    const startMs = performance.now();
    let lastMs = startMs;
    const exportSpeed = Math.max(0.5, Math.min(2, editorState.speed || 1));

    const recordLoop = (now: number) => {
      if (cancelled || recorder.state === "inactive") return;
      const elapsed = (now - startMs) / 1000;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastMs) / 1000)) * exportSpeed;
      lastMs = now;
      const virtualTime = Math.min(totalDuration, elapsed * exportSpeed);
      recordedDurationSec = Math.min(totalDuration, elapsed);

      if (elapsed >= totalDuration) {
        drawCanvasAtTime(totalDuration, dt);
        setCurrentTime(totalDuration);
        setExportProgress(100);
        recorder.stop();
        return;
      }

      currentTimeRef.current = virtualTime;
      setCurrentTime(virtualTime);
      setExportProgress(Math.round((elapsed / totalDuration) * 100));
      drawCanvasAtTime(virtualTime, dt);
      requestAnimationFrame(recordLoop);
    };

    requestAnimationFrame(recordLoop);
  };

  const handleStopExportEarly = () => {
    if (stopExportEarlyRef.current) {
      stopExportEarlyRef.current();
    }
  };

  const handleSelectMusicPreset = (preset: MusicPresetId) => {
    setMusicPreset(preset);
    if (preset === "none") {
      studioAudioMixer.stopMusic();
    } else if (isPlaying && !isExporting) {
      studioAudioMixer.startMusic(preset);
    }
  };

  const canvasWidth =
    editorState.aspect === "9:16" ? 720 : editorState.aspect === "1:1" ? 960 : 1280;
  const canvasHeight =
    editorState.aspect === "9:16" ? 1280 : editorState.aspect === "1:1" ? 960 : 720;

  const fxButtons: Array<{
    key: keyof Scene4DFxState;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: "rain", label: "बारिश (Rain)", icon: CloudRain },
    { key: "sparks", label: "चिंगारियाँ (Sparks)", icon: Flame },
    { key: "fog", label: "कोहरा (Fog)", icon: CloudFog },
    { key: "flare", label: "लेंस फ़्लेयर", icon: Sparkles },
    { key: "shake", label: "कैमरा शेक", icon: Vibrate },
  ];

  return (
    <div className="rounded-2xl fv-glass p-4 sm:p-5 space-y-4 shadow-2xl shadow-cyan-950/20">
      {/* Top Bar: 3D / 4D Mode Switcher + Aspect + HUD Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 rounded-xl bg-[#060A14] border border-white/10">
            {(["3d", "4d"] as const).map((mode) => {
              const active = visualMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  disabled={isExporting}
                  onClick={() => onChangeVisualMode(mode)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold tracking-wide flex items-center gap-1.5 transition-all cursor-pointer ${
                    active
                      ? mode === "4d"
                        ? "bg-gradient-to-r from-cyan-500 to-violet-600 text-white shadow-lg shadow-cyan-500/25"
                        : "bg-cyan-500 text-slate-950 shadow-lg shadow-cyan-500/25"
                      : "text-[#94A3B8] hover:text-white"
                  }`}
                >
                  {mode === "4d" ? (
                    <Sparkles className="w-3.5 h-3.5" />
                  ) : (
                    <Box className="w-3.5 h-3.5" />
                  )}
                  <span>{mode.toUpperCase()}</span>
                </button>
              );
            })}
          </div>

          <div className="min-w-0">
            <p className="text-xs font-semibold text-white truncate">
              {activeScene?.titleHi || "लाइव विज़ुअल 3D/4D वीडियो"}
            </p>
            <p className="text-[11px] font-mono text-cyan-300/80 tabular-nums">
              {formatClock(currentTime)} / {formatClock(totalDuration)} · {VISUAL_THEMES[detectedThemeId].labelHi} · {editorState.speed.toFixed(1)}x
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isExporting}
            onClick={() => setShowHud((v) => !v)}
            title="वीडियो पर टेक्स्ट लेबल दिखाएँ या छिपाएँ"
            className="px-2.5 py-1.5 rounded-lg bg-[#060A14] border border-white/10 text-[11px] text-[#CBD5E1] hover:text-white flex items-center gap-1.5 cursor-pointer"
          >
            {showHud ? <Eye className="w-3.5 h-3.5 text-cyan-400" /> : <EyeOff className="w-3.5 h-3.5 text-[#64748B]" />}
            <span className="hidden sm:inline">{showHud ? "HUD चालू" : "साफ़ वीडियो"}</span>
          </button>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#060A14] border border-white/10">
            {(["16:9", "9:16", "1:1"] as const).map((ratio) => (
              <button
                key={ratio}
                type="button"
                disabled={isExporting}
                onClick={() => setEditorState((prev) => ({ ...prev, aspect: ratio }))}
                className={`px-2 py-1 rounded-md text-[11px] font-mono transition-colors cursor-pointer ${
                  editorState.aspect === ratio
                    ? "bg-violet-500/30 text-cyan-200 border border-cyan-400/35"
                    : "text-[#94A3B8] hover:text-white"
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? "प्रीव्यू छोटा करें" : "प्रीव्यू बड़ा करें"}
            className="p-2 rounded-lg bg-[#060A14] border border-white/10 text-[#94A3B8] hover:text-white cursor-pointer"
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Live Interactive 3D/4D Visual Video Stage */}
      <div
        ref={stageContainerRef}
        onPointerDown={() => {
          isDraggingRef.current = true;
        }}
        onPointerUp={() => {
          isDraggingRef.current = false;
        }}
        onPointerLeave={() => {
          isDraggingRef.current = false;
          targetTiltRef.current = { x: 0, y: 0 };
        }}
        onPointerMove={handlePointerMove}
        className={`relative rounded-xl bg-[#03050C] border border-white/10 p-2 sm:p-3 flex items-center justify-center overflow-hidden touch-none select-none cursor-grab active:cursor-grabbing ${
          expanded ? "min-h-[420px] sm:min-h-[540px]" : ""
        }`}
        style={{ perspective: "1200px" }}
      >
        <div
          ref={tiltWrapperRef}
          className="w-full flex items-center justify-center transition-transform duration-75 ease-out will-change-transform"
        >
          <canvas
            ref={canvasRef}
            width={canvasWidth}
            height={canvasHeight}
            className={`rounded-lg bg-black shadow-2xl shadow-cyan-500/10 ${
              editorState.aspect === "9:16"
                ? expanded
                  ? "w-full max-w-[340px] aspect-[9/16]"
                  : "w-full max-w-[280px] aspect-[9/16]"
                : editorState.aspect === "1:1"
                ? expanded
                  ? "w-full max-w-[460px] aspect-square"
                  : "w-full max-w-[390px] aspect-square"
                : expanded
                ? "w-full max-w-[980px] aspect-video"
                : "w-full max-w-[820px] aspect-video"
            }`}
          />
        </div>

        {isExporting && (
          <div className="absolute top-4 left-4 px-3 py-1.5 rounded-lg bg-rose-600/90 text-white text-xs font-semibold flex items-center gap-2 shadow-lg">
            <span className="w-2 h-2 rounded-full bg-white animate-ping" />
            <span>REC · {exportProgress}%</span>
          </div>
        )}
      </div>

      {/* #7 Primary Toggles directly below the canvas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        <button
          type="button"
          onClick={() => {
            if (voiceEnabled) stopVoiceover();
            setVoiceEnabled((v) => !v);
          }}
          className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
            voiceEnabled
              ? "bg-cyan-500/20 border-cyan-400/60 text-cyan-100"
              : "bg-[#060A14] border-white/10 text-[#94A3B8] hover:text-white"
          }`}
        >
          {voiceEnabled ? <Volume2 className="w-3.5 h-3.5 text-cyan-300" /> : <VolumeX className="w-3.5 h-3.5" />}
          <span>Hindi Voiceover ({voiceEnabled ? "On" : "Off"})</span>
        </button>

        <button
          type="button"
          onClick={() => onToggleFx("subtitles3d")}
          className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
            fx.subtitles3d
              ? "bg-violet-500/20 border-violet-400/60 text-violet-100"
              : "bg-[#060A14] border-white/10 text-[#94A3B8] hover:text-white"
          }`}
        >
          <Subtitles className={`w-3.5 h-3.5 ${fx.subtitles3d ? "text-violet-300" : ""}`} />
          <span>Animated Subtitles ({fx.subtitles3d ? "On" : "Off"})</span>
        </button>

        <button
          type="button"
          onClick={() => setIsMixerOpen((v) => !v)}
          className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
            isMixerOpen
              ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-100"
              : "bg-[#060A14] border-white/10 text-[#94A3B8] hover:text-white"
          }`}
        >
          <Music className={`w-3.5 h-3.5 ${isMixerOpen ? "text-emerald-300" : ""}`} />
          <span>Audio &amp; SFX Mixer</span>
        </button>

        <button
          type="button"
          onClick={() => setIsEditorOpen((v) => !v)}
          className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
            isEditorOpen
              ? "bg-gradient-to-r from-cyan-500/30 to-violet-600/30 border-cyan-400 text-white"
              : "bg-[#060A14] border-cyan-400/35 text-cyan-200 hover:text-white"
          }`}
        >
          <Sliders className="w-3.5 h-3.5 text-cyan-300" />
          <span>Edit in Studio</span>
        </button>
      </div>

      {/* #12 Offline Web Audio Music & SFX Mixer Panel */}
      {isMixerOpen && (
        <div className="rounded-xl bg-[#070B16] border border-emerald-400/25 p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Music className="w-3.5 h-3.5 text-emerald-300" />
                <span>बैकग्राउंड म्यूज़िक (Offline Synth · Export में जुड़ेगा)</span>
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {MUSIC_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectMusicPreset(preset.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border cursor-pointer truncate ${
                      musicPreset === preset.id
                        ? "bg-emerald-500/20 border-emerald-400 text-white"
                        : "bg-[#0B1020] border-white/[0.08] text-[#94A3B8] hover:text-white"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-cyan-300" />
                <span>एक-टैप साउंड इफेक्ट्स (SFX)</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SFX_OPTIONS.map((sfx) => (
                  <button
                    key={sfx.id}
                    type="button"
                    onClick={() => studioAudioMixer.playSfx(sfx.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#0B1020] hover:bg-cyan-500/20 border border-white/10 hover:border-cyan-400/50 text-[11px] font-medium text-[#E2E8F0] cursor-pointer"
                  >
                    {sfx.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/[0.07] text-[11px] text-[#94A3B8]">
            <label className="space-y-1">
              <div className="flex justify-between">
                <span>Music Volume</span>
                <span className="font-mono text-white">{Math.round(musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={musicVolume}
                onChange={(e) => setMusicVolume(Number(e.target.value))}
                className="w-full accent-emerald-400"
              />
            </label>

            <label className="space-y-1">
              <div className="flex justify-between">
                <span>Voiceover Volume</span>
                <span className="font-mono text-white">{Math.round(voiceVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={voiceVolume}
                onChange={(e) => setVoiceVolume(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </label>
          </div>
        </div>
      )}

      {/* #11 Built-in Live Studio Editor */}
      {isEditorOpen && (
        <LiveStudioEditor
          mode="video"
          state={editorState}
          activeSubtitleText={subtitleDraft}
          onChange={setEditorState}
          onChangeSubtitleText={(nextText) => {
            setSubtitleDraft(nextText);
            if (activeScene && onUpdateSceneSubtitle) {
              onUpdateSceneSubtitle(activeScene.id, nextText);
            }
          }}
          onClose={() => setIsEditorOpen(false)}
          onExportVideo={handleExportVideo}
        />
      )}

      {gyroPromptNeeded && (
        <button
          type="button"
          onClick={requestMobileGyro}
          className="w-full py-2 px-3 rounded-lg bg-[#060A14] border border-cyan-400/25 text-xs text-cyan-200 hover:text-white flex items-center justify-center gap-2 cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5 text-cyan-400" />
          <span>मोबाइल टिल्ट 4D पैरेलैक्स चालू करें</span>
        </button>
      )}

      {/* Video Player Timeline & Transport Bar */}
      <div className="rounded-xl bg-[#060A14] border border-white/[0.08] p-3 sm:p-3.5 space-y-3">
        <div className="space-y-1.5">
          <input
            type="range"
            min={0}
            max={totalDuration}
            step={0.1}
            value={Math.min(currentTime, totalDuration)}
            disabled={isExporting}
            onChange={(e) => {
              stopVoiceover();
              const val = Number(e.target.value);
              currentTimeRef.current = val;
              setCurrentTime(val);
              const targetSceneIdx = Math.min(scenes.length - 1, Math.floor(val / 20));
              onSelectSceneIndex(targetSceneIdx);
              if (isPlaying && voiceEnabled) {
                lastSpokenSceneRef.current = -1;
                speakSceneHindi(scenes[targetSceneIdx], targetSceneIdx);
              }
            }}
            aria-label="3D/4D वीडियो टाइमलाइन"
            className="w-full accent-cyan-400 cursor-pointer"
          />

          <div className="flex items-center justify-between text-[11px] font-mono text-[#94A3B8] tabular-nums">
            <span>{formatClock(currentTime)}</span>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {scenes.map((sc, i) => (
                <button
                  key={sc.id}
                  type="button"
                  disabled={isExporting}
                  onClick={() => {
                    stopVoiceover();
                    const jumpSec = Math.min(totalDuration - 0.1, i * 20);
                    currentTimeRef.current = Math.max(0, jumpSec);
                    setCurrentTime(Math.max(0, jumpSec));
                    onSelectSceneIndex(i);
                    if (isPlaying && voiceEnabled) {
                      lastSpokenSceneRef.current = -1;
                      speakSceneHindi(sc, i);
                    }
                  }}
                  className={`px-1.5 py-0.5 rounded text-[10px] transition-colors cursor-pointer whitespace-nowrap ${
                    i === activeSceneIndex
                      ? "bg-cyan-500/20 text-cyan-300 border border-cyan-400/30"
                      : "hover:text-white text-[#64748B]"
                  }`}
                >
                  सीन {i + 1} ({i * 20}s)
                </button>
              ))}
            </div>
            <span>{formatClock(totalDuration)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isExporting}
              onClick={handleTogglePlay}
              className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5 text-cyan-300" />
              ) : (
                <Play className="w-3.5 h-3.5 text-cyan-300" />
              )}
              <span>{isPlaying ? "रोकें (Pause)" : "चलाएँ (Play)"}</span>
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={() => {
                stopVoiceover();
                currentTimeRef.current = 0;
                setCurrentTime(0);
                onSelectSceneIndex(0);
                if (isPlaying && voiceEnabled && scenes[0]) {
                  lastSpokenSceneRef.current = -1;
                  speakSceneHindi(scenes[0], 0);
                }
              }}
              aria-label="शुरू से देखें"
              className="p-2 rounded-lg bg-[#0D1322] border border-white/10 text-[#94A3B8] hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            {isExporting ? (
              <button
                type="button"
                onClick={handleStopExportEarly}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-lg"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>रोककर सेव करें ({exportProgress}%)</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleExportVideo}
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-500 to-violet-600 hover:from-cyan-400 hover:to-violet-500 text-xs font-bold text-white flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shadow-lg shadow-cyan-500/20"
              >
                <Video className="w-3.5 h-3.5" />
                <span>Record &amp; Download Video</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Recorded Video Instant Preview & Mobile Download Card */}
      {recordedVideo && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/30 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-emerald-200 font-semibold">
              वीडियो सेव के लिए तैयार ({recordedVideo.ext} · {recordedVideo.sizeMb} MB)
            </div>
            <a
              href={recordedVideo.url}
              download={recordedVideo.filename}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>फ़ाइल डाउनलोड करें</span>
            </a>
          </div>
          <video
            src={recordedVideo.url}
            controls
            playsInline
            className="w-full max-h-[300px] rounded-lg bg-black border border-white/10"
          />
        </div>
      )}

      {/* Live 3D World Style Switcher */}
      <div className="space-y-2">
        <p className="text-[11px] font-medium text-[#94A3B8]">
          Visual World
        </p>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {THEME_ORDER.map((themeKey) => {
            const meta = VISUAL_THEMES[themeKey];
            const active = detectedThemeId === themeKey;
            return (
              <button
                key={themeKey}
                type="button"
                disabled={isExporting || !activeScene}
                onClick={() => activeScene && onChangeSceneTheme(activeScene.id, themeKey)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? "bg-white/10 border-cyan-400 text-white"
                    : "bg-[#060A14] border-white/[0.08] text-[#94A3B8] hover:text-white"
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${meta.primaryHex}, ${meta.secondaryHex})`,
                  }}
                />
                <span>{meta.labelHi}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live FX Overlay Toggles */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {fxButtons.map((item) => {
          const Icon = item.icon;
          const active = fx[item.key];
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onToggleFx(item.key)}
              className={`px-2.5 py-2 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? "bg-cyan-500/15 border-cyan-400/50 text-white"
                  : "bg-[#060A14] border-white/[0.07] text-[#94A3B8] hover:text-white"
              }`}
            >
              <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? "text-cyan-300" : "text-[#64748B]"}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Voice Selector Row */}
      <div className="pt-3 border-t border-white/[0.07] flex flex-col sm:flex-row sm:items-center gap-2.5">
        <label
          htmlFor="scene4d-voice-selector"
          className="text-xs text-[#94A3B8] whitespace-nowrap shrink-0"
        >
          आवाज़ चुनें:
        </label>
        <select
          id="scene4d-voice-selector"
          value={settings.voiceName}
          onChange={(e) => onChangeVoiceName(e.target.value)}
          className="flex-1 px-3 py-1.5 rounded-lg bg-[#060A14] border border-white/[0.08] text-xs text-white focus:border-cyan-400 focus:outline-none"
        >
          <option value="">
            {settings.voiceGender === "male"
              ? "ऑटो (पुरुष · hi-IN-Neural / Madhur / Hemant)"
              : "ऑटो (महिला · Swara / Neerja)"}
          </option>
          {sortVoicesForSelector(availableVoices, settings.voiceGender, settings.language).map((v) => (
            <option key={`${v.name}-${v.lang}`} value={v.name}>
              {formatVoiceOptionLabel(v)}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() =>
            speakWithStudioVoice({
              text:
                activeScene?.hindiVoiceover ||
                "नमस्ते! यह फ्यूचर वर्स एआई के 3D और 4D वीडियो स्टूडियो की आवाज़ है।",
              settings,
              language: "Hindi",
              volume: voiceVolume,
            })
          }
          className="px-3 py-1.5 rounded-lg bg-violet-500/15 border border-violet-400/30 text-xs font-medium text-violet-200 hover:text-white cursor-pointer whitespace-nowrap"
        >
          आवाज़ सुनें
        </button>
      </div>

      {exportStatus && (
        <p className="text-xs text-cyan-100 bg-[#060A14] border border-cyan-400/25 rounded-lg px-3 py-2">
          {exportStatus}
        </p>
      )}
    </div>
  );
};
