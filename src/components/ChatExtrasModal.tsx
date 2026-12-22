import React, { useState } from "react";
import {
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Loader2,
  RefreshCw,
  Sparkles,
  Trophy,
  X,
  XCircle,
} from "lucide-react";
import { QuizQuestion, StoryTurn, StudioLanguage } from "../types/studio";
import {
  incrementUserStat,
  recordQuizResult,
  useUserStats,
} from "../utils/badgesStore";
import { generateQuizQuestions, generateStoryTurn } from "../utils/geminiClient";

export type ExtrasModalMode = "quiz" | "story" | "profile" | "whatsnew" | null;

interface ChatExtrasModalProps {
  mode: ExtrasModalMode;
  language: StudioLanguage;
  onClose: () => void;
}

const WHATS_NEW_ITEMS = [
  "Neural Circuit Home Dashboard: Pure HTML/CSS/SVG dark-neon dashboard with MEMORY, SKILLS (15 Agents), SOUL, SETTINGS circuit buttons, reactive dotted Neural Orb, Intelligence Brief & live System Log.",
  "Triple Voice Engine v4.2: ElevenLabs Human (Ultra), Edge Neural (Free & Unlimited), and Browser Voice (Offline) with smart auto-fallback chain & Stop Speaking.",
  "Strict Android Chrome Male/Female Voice Fix: Smart Hindi/English male priority, deep male pitch fallback (0.72 / 0.96x) with clamped 0.62–0.85 male pitch range, Pitch Test Slider & Test Male/Female buttons.",
  "Pure-Symbol Animated AI Logo (Infinity Prism & 4-Point Quantum Star) + 3 Neon Themes (Cyber Blue, Royal Gold, Neon Red) & Lite Mode.",
  "Ultra 15-Agent Autonomous Studio v2.0 with 6-step chain-memory pipeline, Regenerate Step, Send to Thumbnail & Custom Agent Builder.",
  "Universal Smart Translator (17 languages + Custom, Swap, Voice Mic & Triple Voice Listen) + Favorites Vault & Full Backup (.json).",
  "Mobile bottom navigation updated cleanly to: Home, Chat, Voice, Translate, Settings.",
];

export const ChatExtrasModal: React.FC<ChatExtrasModalProps> = ({
  mode,
  language,
  onClose,
}) => {
  const { stats, rank, badges, setName } = useUserStats();

  // Quiz State
  const [quizTopic, setQuizTopic] = useState("Science & Space GK");
  const [quizLevel, setQuizLevel] = useState<"easy" | "medium" | "hard">("medium");
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizError, setQuizError] = useState("");
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  // Story Game State
  const [genre, setGenre] = useState("Sci-Fi Cyber Adventure");
  const [storyLoading, setStoryLoading] = useState(false);
  const [storyError, setStoryError] = useState("");
  const [storyTurn, setStoryTurn] = useState<StoryTurn | null>(null);
  const [storyHistory, setStoryHistory] = useState<Array<{ turn: number; text: string; choice?: string }>>([]);

  if (!mode) return null;

  const startQuiz = async () => {
    setQuizLoading(true);
    setQuizError("");
    setQuestions([]);
    setQIndex(0);
    setSelectedOpt(null);
    setScore(0);
    setQuizDone(false);
    try {
      const res = await generateQuizQuestions({ topic: quizTopic, level: quizLevel, language });
      if (!res.questions || res.questions.length === 0) {
        throw new Error("Quiz questions empty aaye.");
      }
      setQuestions(res.questions);
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : "Quiz load failed.");
    } finally {
      setQuizLoading(false);
    }
  };

  const handleSelectOption = (idx: number) => {
    if (selectedOpt !== null) return;
    setSelectedOpt(idx);
    const cur = questions[qIndex];
    if (cur && idx === cur.correctIndex) {
      setScore((s) => s + 1);
    }
  };

  const handleNextQuestion = () => {
    if (qIndex + 1 < questions.length) {
      setQIndex((i) => i + 1);
      setSelectedOpt(null);
    } else {
      setQuizDone(true);
      recordQuizResult(score);
    }
  };

  const startStory = async (chosenLabel?: string) => {
    setStoryLoading(true);
    setStoryError("");
    try {
      const nextTurnNum = chosenLabel ? storyHistory.length + 1 : 1;
      const baseHistory = chosenLabel ? storyHistory : [];
      const res = await generateStoryTurn({
        genre,
        history: baseHistory,
        choice: chosenLabel,
        turnNumber: nextTurnNum,
        language,
      });
      setStoryTurn(res);
      setStoryHistory([
        ...baseHistory,
        { turn: nextTurnNum, text: res.storyText, choice: chosenLabel },
      ]);
      if (!chosenLabel) {
        incrementUserStat("totalStories", 1);
      }
    } catch (err) {
      setStoryError(err instanceof Error ? err.message : "Story generation failed.");
    } finally {
      setStoryLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-xl max-h-[88vh] overflow-y-auto rounded-2xl fv-glass bg-[#0A0F1E] border border-cyan-400/30 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 bg-[#0A0F1E]/95 border-b border-white/10">
          <div className="flex items-center gap-2">
            {mode === "quiz" && <BookOpen className="w-4 h-4 text-cyan-300" />}
            {mode === "story" && <Compass className="w-4 h-4 text-violet-300" />}
            {mode === "profile" && <Trophy className="w-4 h-4 text-amber-300" />}
            {mode === "whatsnew" && <Sparkles className="w-4 h-4 text-emerald-300" />}
            <h3 className="font-display text-base font-semibold text-white">
              {mode === "quiz" && "Student Quiz Master"}
              {mode === "story" && "Interactive Story Game"}
              {mode === "profile" && "Creator Profile & Badges"}
              {mode === "whatsnew" && "What's New in Future Verse v4.2 Ultra"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center text-[#94A3B8] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {mode === "quiz" && (
            <div className="space-y-4">
              {questions.length === 0 ? (
                <div className="space-y-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-[#CBD5E1]">Quiz Topic</span>
                    <input
                      type="text"
                      value={quizTopic}
                      onChange={(e) => setQuizTopic(e.target.value)}
                      placeholder="e.g. Class 10 Physics, Indian History, JavaScript..."
                      className="w-full px-3 py-2.5 rounded-xl bg-[#060913] border border-white/10 text-sm text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </label>
                  <div className="flex gap-2">
                    {(["easy", "medium", "hard"] as const).map((lv) => (
                      <button
                        key={lv}
                        type="button"
                        onClick={() => setQuizLevel(lv)}
                        className={`flex-1 py-2 rounded-lg border text-xs font-semibold capitalize cursor-pointer ${
                          quizLevel === lv
                            ? "bg-cyan-500/20 border-cyan-400/50 text-cyan-200"
                            : "bg-[#060913] border-white/10 text-[#94A3B8]"
                        }`}
                      >
                        {lv}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={quizLoading || !quizTopic.trim()}
                    onClick={startQuiz}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-violet-600 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {quizLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    <span>{quizLoading ? "Quiz Ban Raha Hai..." : "Start 5-Question Quiz"}</span>
                  </button>
                  {quizError && <p className="text-xs text-rose-300">{quizError}</p>}
                </div>
              ) : quizDone ? (
                <div className="text-center space-y-4 py-4">
                  <Trophy className="w-12 h-12 text-amber-300 mx-auto" />
                  <div>
                    <h4 className="font-display text-2xl font-bold text-white">
                      {score} / {questions.length}
                    </h4>
                    <p className="text-xs text-[#94A3B8] mt-1">
                      {score >= 4 ? "Shandaar! True Genius!" : score >= 2 ? "Badhiya koshish! Keep practicing." : "Good start — dubara try karein!"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setQuestions([])}
                    className="px-4 py-2 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-xs font-semibold cursor-pointer"
                  >
                    Play Another Quiz
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                    <span>Question {qIndex + 1} / {questions.length}</span>
                    <span className="text-emerald-300 font-semibold">Score: {score}</span>
                  </div>
                  <p className="text-sm font-medium text-white leading-relaxed">
                    {questions[qIndex].question}
                  </p>
                  <div className="space-y-2">
                    {questions[qIndex].options.map((opt, idx) => {
                      const isCorrect = idx === questions[qIndex].correctIndex;
                      const isChosen = selectedOpt === idx;
                      let cls = "bg-[#060913] border-white/10 text-[#E2E8F0] hover:border-cyan-400/40";
                      if (selectedOpt !== null) {
                        if (isCorrect) cls = "bg-emerald-500/20 border-emerald-400/60 text-emerald-100";
                        else if (isChosen) cls = "bg-rose-500/20 border-rose-400/60 text-rose-100";
                        else cls = "bg-[#060913] border-white/5 text-[#64748B]";
                      }
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => handleSelectOption(idx)}
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-sm flex items-center justify-between gap-2 cursor-pointer transition-all ${cls}`}
                        >
                          <span>{opt}</span>
                          {selectedOpt !== null && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />}
                          {selectedOpt !== null && isChosen && !isCorrect && <XCircle className="w-4 h-4 text-rose-300 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                  {selectedOpt !== null && (
                    <div className="space-y-2.5 pt-1">
                      <p className="text-xs text-cyan-200 bg-cyan-500/10 border border-cyan-400/25 rounded-lg p-2.5">
                        {questions[qIndex].explanation}
                      </p>
                      <button
                        type="button"
                        onClick={handleNextQuestion}
                        className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-semibold cursor-pointer"
                      >
                        {qIndex + 1 < questions.length ? "Next Question →" : "See Final Score"}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {mode === "story" && (
            <div className="space-y-4">
              {!storyTurn ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      "Sci-Fi Cyber Adventure",
                      "Haunted Haveli Mystery",
                      "Sheru Bhai Jungle Rescue",
                      "Time Travel Detective",
                    ].map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setGenre(g)}
                        className={`p-2.5 rounded-xl border text-xs font-medium cursor-pointer text-left ${
                          genre === g
                            ? "bg-violet-500/20 border-violet-400/60 text-violet-100"
                            : "bg-[#060913] border-white/10 text-[#CBD5E1]"
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    disabled={storyLoading}
                    onClick={() => startStory()}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-600 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {storyLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Compass className="w-4 h-4" />}
                    <span>{storyLoading ? "Starting Adventure..." : "Start Interactive Story"}</span>
                  </button>
                  {storyError && <p className="text-xs text-rose-300">{storyError}</p>}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-violet-300">
                    <span className="font-semibold">{storyTurn.sceneTitle}</span>
                    <span>Turn {storyHistory.length}</span>
                  </div>
                  <div className="p-4 rounded-xl bg-[#060913] border border-white/10 text-sm text-[#E2E8F0] leading-relaxed">
                    {storyTurn.storyText}
                  </div>
                  {storyLoading ? (
                    <div className="flex items-center justify-center gap-2 py-4 text-xs text-cyan-300">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Next scene load ho raha hai...</span>
                    </div>
                  ) : storyTurn.isEnding ? (
                    <button
                      type="button"
                      onClick={() => {
                        setStoryTurn(null);
                        setStoryHistory([]);
                      }}
                      className="w-full py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Start New Adventure</span>
                    </button>
                  ) : (
                    <div className="grid grid-cols-1 gap-2">
                      {storyTurn.choices.map((ch) => (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => startStory(`${ch.id}: ${ch.label}`)}
                          className="p-3 rounded-xl bg-white/[0.04] hover:bg-violet-500/15 border border-white/10 hover:border-violet-400/50 text-left cursor-pointer transition-all"
                        >
                          <div className="text-xs font-semibold text-violet-200">
                            Option {ch.id}: {ch.label}
                          </div>
                          <div className="text-[11px] text-[#94A3B8] mt-0.5">{ch.hint}</div>
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          setStoryTurn(null);
                          setStoryHistory([]);
                        }}
                        className="text-[11px] text-[#64748B] hover:text-white pt-1 cursor-pointer"
                      >
                        Restart Story
                      </button>
                    </div>
                  )}
                  {storyError && <p className="text-xs text-rose-300">{storyError}</p>}
                </div>
              )}
            </div>
          )}

          {mode === "profile" && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#060913] border border-cyan-400/25 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <label className="text-[10px] uppercase tracking-wider text-[#94A3B8]">Display Name</label>
                    <input
                      type="text"
                      value={stats.displayName}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full mt-0.5 px-2.5 py-1.5 rounded-lg bg-[#0B1120] border border-white/10 text-sm font-semibold text-white focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] uppercase tracking-wider text-amber-300">Rank</div>
                    <div className="text-sm font-bold text-white">{rank.label}</div>
                    <div className="text-[10px] font-mono text-cyan-300">{rank.xp} XP</div>
                  </div>
                </div>
                <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full fv-rgb-strip transition-all duration-300"
                    style={{ width: `${rank.progress}%` }}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 text-center pt-1">
                  <div className="rounded-lg bg-white/[0.03] p-2">
                    <div className="text-sm font-bold text-white">{stats.totalChats}</div>
                    <div className="text-[10px] text-[#94A3B8]">Chats</div>
                  </div>
                  <div className="rounded-lg bg-white/[0.03] p-2">
                    <div className="text-sm font-bold text-white">{stats.bestQuizScore}/5</div>
                    <div className="text-[10px] text-[#94A3B8]">Best Quiz</div>
                  </div>
                  <div className="rounded-lg bg-white/[0.03] p-2">
                    <div className="text-sm font-bold text-white">{stats.totalCreatorPrompts + stats.totalVideos}</div>
                    <div className="text-[10px] text-[#94A3B8]">Creations</div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {badges.map((b) => (
                  <div
                    key={b.id}
                    className={`p-3 rounded-xl border ${
                      b.unlocked
                        ? "bg-amber-500/10 border-amber-400/40"
                        : "bg-[#060913] border-white/5 opacity-55"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                      <Award className={`w-3.5 h-3.5 ${b.unlocked ? "text-amber-300" : "text-[#64748B]"}`} />
                      <span>{b.title}</span>
                    </div>
                    <p className="text-[10px] text-[#94A3B8] mt-1">{b.subtitle}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {mode === "whatsnew" && (
            <div className="space-y-3">
              <p className="text-xs text-[#94A3B8]">
                Future Verse AI — ULTRA MASTER v4.2 (Triple Voice Edition) by <span className="text-cyan-300 font-semibold">Ayan (अयान)</span>
              </p>
              <ul className="space-y-2">
                {WHATS_NEW_ITEMS.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#060913] border border-white/10 text-xs text-[#E2E8F0]"
                  >
                    <span className="w-5 h-5 rounded-md bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 font-mono text-[10px] flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
