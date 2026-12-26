"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Brain,
  CalendarClock,
  CheckCircle2,
  Copy,
  Disc3,
  Gift,
  Lock,
  Sparkles,
  Trophy,
  Wand2,
  X,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { TwiggyLoader } from "@/components/TwiggyLoader";

interface PlayGame {
  game_key: "food_quiz" | "scratch_win" | "spin_win";
  title: string;
  description: string;
  max_plays_per_week: number;
  plays_used: number;
  plays_remaining: number;
  enabled: boolean;
  rules: {
    winCondition?: string;
    rewards?: Array<{ score: number; label: string; probability: string }>;
    outcomes?: Array<{ label: string; weight: number; discountType: string; discountValue: number }>;
  };
}

interface PlayStatus {
  timezone: string;
  coupon_ttl_minutes: number;
  clock: {
    isWednesday: boolean;
    demoOverride: boolean;
    dayName: string;
    istDate: string;
    nextWednesdayIso: string;
    msUntilNextWednesday: number;
  };
  games: PlayGame[];
  quiz_questions: Array<{ id: string; question: string; options: string[] }>;
  recent_winners: Array<{
    id: string;
    winner_name: string;
    game_key: string;
    outcome_label: string;
    created_at: string;
  }>;
  my_plays: Array<{
    id: string;
    game_key: string;
    outcome_label: string;
    won: number;
    coupon_code: string | null;
    expires_at: string | null;
    created_at: string;
  }>;
}

interface PlayOutcome {
  game_key: string;
  won: boolean;
  score: number | null;
  sector_index: number | null;
  outcome_label: string;
  coupon: {
    code: string;
    title: string;
    expires_at: string;
    ttl_minutes: number;
    min_order: number;
  } | null;
}

function formatCountdown(ms: number) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${days}d ${String(hrs).padStart(2, "0")}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
}

const GAME_META: Record<
  PlayGame["game_key"],
  {
    badge: string;
    rewardHint: string;
    bg: string;
    accent: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  food_quiz: {
    badge: "Trivia Challenge",
    rewardHint: "Win up to ₹40 Off",
    bg: "bg-peach/80",
    accent: "text-terracotta",
    Icon: Brain,
  },
  scratch_win: {
    badge: "Instant Reveal",
    rewardHint: "Win up to ₹50 Off",
    bg: "bg-blush/85",
    accent: "text-burgundy",
    Icon: Wand2,
  },
  spin_win: {
    badge: "Lucky Wheel",
    rewardHint: "Win up to 15% Off",
    bg: "bg-amber-soft/90",
    accent: "text-amber",
    Icon: Disc3,
  },
};

const WHEEL_COLORS = ["#6B1D2A", "#C95A2E", "#2B6A48", "#D9822B", "#8D4E58"];

/**
 * Interactive HTML5 Canvas scratch-off card for Scratch & Sizzle.
 */
function ScratchCanvas({
  disabled,
  outcome,
  onScratchComplete,
}: {
  disabled: boolean;
  outcome: PlayOutcome | null;
  onScratchComplete: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scratchedRef = useRef(false);
  const drawingRef = useRef(false);
  const strokeCountRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Warm terracotta/gold foil surface
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, "#C95A2E");
    grad.addColorStop(0.5, "#E07A4B");
    grad.addColorStop(1, "#6B1D2A");
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "rgba(255,253,249,0.9)";
    ctx.font = "bold 15px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("✨ Scratch here to reveal! ✨", canvas.width / 2, canvas.height / 2 + 5);
  }, []);

  const scratchAt = (clientX: number, clientY: number) => {
    if (disabled || scratchedRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();

    strokeCountRef.current += 1;
    if (strokeCountRef.current >= 14 && !scratchedRef.current) {
      scratchedRef.current = true;
      onScratchComplete();
    }
  };

  return (
    <div className="relative mx-auto w-full max-w-xs h-40 rounded-2xl overflow-hidden border-2 border-terracotta/30 bg-ivory shadow-inner select-none">
      {/* Underlying server result */}
      <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center bg-peach/65">
        {outcome ? (
          <>
            <Sparkles className="h-6 w-6 text-terracotta mb-1" />
            <p className="text-sm font-bold text-burgundy">{outcome.outcome_label}</p>
            {outcome.coupon && (
              <p className="mt-1 font-mono text-xs font-bold text-charcoal bg-ivory px-2.5 py-0.5 rounded-lg">
                {outcome.coupon.code}
              </p>
            )}
          </>
        ) : (
          <p className="text-xs font-medium text-muted">
            Scratching reveals your server-assigned reward...
          </p>
        )}
      </div>

      {!outcome && (
        <canvas
          ref={canvasRef}
          width={320}
          height={160}
          onPointerDown={(e) => {
            drawingRef.current = true;
            scratchAt(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (drawingRef.current) scratchAt(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            drawingRef.current = false;
          }}
          onPointerLeave={() => {
            drawingRef.current = false;
          }}
          className="relative z-10 h-full w-full touch-none cursor-crosshair"
        />
      )}
    </div>
  );
}

export default function PlayPage() {
  const { notify } = useApp();
  const [status, setStatus] = useState<PlayStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [countdownMs, setCountdownMs] = useState(0);

  // Active Game Modal State
  const [activeGameKey, setActiveGameKey] = useState<PlayGame["game_key"] | null>(null);
  const [modalStep, setModalStep] = useState<"intro" | "play" | "result">("intro");
  const [quizStep, setQuizStep] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [outcome, setOutcome] = useState<PlayOutcome | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Spin Tadka wheel state
  const [wheelDeg, setWheelDeg] = useState(0);
  const [spinning, setSpinning] = useState(false);

  const load = () => {
    setLoading(true);
    fetch("/api/play", { cache: "no-store" })
      .then((r) => r.json())
      .then((d: PlayStatus) => {
        setStatus(d);
        setCountdownMs(d.clock.msUntilNextWednesday);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const t = setInterval(() => {
      setCountdownMs((m) => Math.max(0, m - 1000));
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const openGame = (key: PlayGame["game_key"]) => {
    setActiveGameKey(key);
    setModalStep("intro");
    setQuizStep(0);
    setQuizAnswers({});
    setOutcome(null);
    setWheelDeg(0);
    setSpinning(false);
  };

  const closeGame = () => {
    if (submitting || spinning) return;
    setActiveGameKey(null);
  };

  const submitPlay = async (
    gameKey: PlayGame["game_key"],
    answers?: Record<string, number>
  ): Promise<PlayOutcome | null> => {
    if (submitting) return null;
    setSubmitting(true);
    try {
      const res = await fetch("/api/play", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ game_key: gameKey, answers }),
      });
      const d = (await res.json()) as {
        outcome?: PlayOutcome;
        status?: PlayStatus;
        error?: string;
      };
      if (!res.ok || !d.outcome) {
        notify(d.error || "Unable to play right now.", "error");
        return null;
      }
      if (d.status) setStatus(d.status);
      return d.outcome;
    } catch {
      notify("Network error while recording your play.", "error");
      return null;
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuizSubmit = async () => {
    const res = await submitPlay("food_quiz", quizAnswers);
    if (res) {
      setOutcome(res);
      setModalStep("result");
      notify(res.won ? `You won: ${res.outcome_label}!` : res.outcome_label, res.won ? "success" : "info");
    }
  };

  const handleScratchReveal = async () => {
    const res = await submitPlay("scratch_win");
    if (res) {
      setOutcome(res);
      setTimeout(() => {
        setModalStep("result");
        notify(res.won ? `You won: ${res.outcome_label}!` : res.outcome_label, res.won ? "success" : "info");
      }, 650);
    }
  };

  const handleSpinNow = async () => {
    if (spinning || submitting) return;
    const activeGame = status?.games.find((g) => g.game_key === "spin_win");
    const sectorCount = activeGame?.rules.outcomes?.length || 5;

    // Server determines the actual sector_index BEFORE the wheel animates!
    const res = await submitPlay("spin_win");
    if (!res) return;

    const targetIdx = res.sector_index ?? 0;
    const sliceDeg = 360 / sectorCount;
    const sectorCenter = targetIdx * sliceDeg + sliceDeg / 2;
    const targetRotation = 360 * 5 + (360 - sectorCenter);

    setSpinning(true);
    setWheelDeg(targetRotation);

    setTimeout(() => {
      setSpinning(false);
      setOutcome(res);
      setModalStep("result");
      notify(res.won ? `You won: ${res.outcome_label}!` : res.outcome_label, res.won ? "success" : "info");
    }, 3300);
  };

  if (loading || !status) return <TwiggyLoader message="Checking Wednesday schedule in IST..." />;

  const isOpen = status.clock.isWednesday;
  const activeGame = status.games.find((g) => g.game_key === activeGameKey) || null;
  const activeMeta = activeGameKey ? GAME_META[activeGameKey] : null;

  return (
    <div className="space-y-6 twiggy-fade-in">
      {/* Header Banner */}
      <section className="twiggy-card p-6 bg-ivory flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-2 max-w-xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-burgundy-soft px-3 py-1 text-xs font-bold text-burgundy">
            <Gift className="h-3.5 w-3.5" /> Play &amp; Win Wednesdays
          </span>
          <h1
            className="text-3xl font-bold text-charcoal"
            style={{ fontFamily: "var(--font-display)" }}
          >
            {isOpen ? "Wednesday Arcade is LIVE! 🎉" : "Play every Wednesday (IST)"}
          </h1>
          <p className="text-sm text-muted">
            Tap any game below to preview how it works and win real 2-hour meal coupons issued securely by our server in{" "}
            <strong>{status.timezone}</strong>.
          </p>
          {status.clock.demoOverride && (
            <p className="inline-block rounded-lg bg-amber-soft px-2.5 py-1 text-[11px] font-semibold text-amber">
              Demo override active (TWIGGY_FORCE_WEDNESDAY=true)
            </p>
          )}
        </div>

        <div className="rounded-3xl bg-burgundy px-6 py-5 text-white text-center shrink-0 min-w-[230px] shadow-md">
          <div className="text-xs font-medium text-white/80 flex items-center justify-center gap-1.5">
            <CalendarClock className="h-4 w-4" />
            {isOpen ? "Next Wednesday resets in" : "Countdown to next Wednesday"}
          </div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums">
            {formatCountdown(countdownMs)}
          </div>
          <div className="mt-1 text-[11px] text-white/75">
            Today (IST): {status.clock.dayName}, {status.clock.istDate}
          </div>
        </div>
      </section>

      {/* 3 Attractive Game Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {status.games.map((game) => {
          const meta = GAME_META[game.game_key];
          const Icon = meta.Icon;
          const locked = !isOpen || game.plays_remaining <= 0;

          return (
            <article
              key={game.game_key}
              onClick={() => openGame(game.game_key)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openGame(game.game_key);
                }
              }}
              className="group twiggy-card twiggy-card-hover overflow-hidden flex flex-col cursor-pointer"
            >
              {/* Playful Visual Header */}
              <div className={`relative p-6 ${meta.bg} flex items-center justify-between`}>
                <div className="space-y-1">
                  <span className="inline-block rounded-full bg-ivory/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-charcoal">
                    {meta.badge}
                  </span>
                  <div className="text-xs font-bold text-burgundy">{meta.rewardHint}</div>
                </div>
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-ivory shadow-sm ${meta.accent} group-hover:scale-110 transition-transform`}
                >
                  <Icon className="h-7 w-7" />
                </div>
              </div>

              {/* Card Body */}
              <div className="p-5 flex-1 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2
                      className="text-xl font-bold text-charcoal"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {game.title}
                    </h2>
                    <p className="text-xs text-muted mt-0.5">{game.description}</p>
                  </div>
                </div>

                <div className="mt-auto pt-3 flex items-center justify-between border-t border-sand-border/60">
                  <span className="rounded-full bg-sand px-3 py-1 text-[11px] font-bold text-charcoal">
                    {game.plays_remaining}/{game.max_plays_per_week} left
                  </span>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                      locked
                        ? "bg-sand text-muted"
                        : "bg-burgundy text-white group-hover:bg-terracotta"
                    }`}
                  >
                    {!isOpen ? (
                      <>
                        <Lock className="h-3.5 w-3.5" /> Preview
                      </>
                    ) : game.plays_remaining <= 0 ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Played
                      </>
                    ) : (
                      "Play Now →"
                    )}
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Real Winners + My Plays */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="twiggy-card p-5 space-y-3">
          <h2 className="text-base font-bold text-charcoal flex items-center gap-2">
            <Trophy className="h-4 w-4 text-terracotta" /> Recent Verified Winners
          </h2>
          {status.recent_winners.length === 0 ? (
            <p className="text-xs text-muted">
              No winners yet — check back on Wednesday! We only display real server-recorded winners.
            </p>
          ) : (
            <ul className="space-y-2">
              {status.recent_winners.map((w) => (
                <li key={w.id} className="flex items-center justify-between rounded-xl bg-cream px-3 py-2 text-xs">
                  <div>
                    <span className="font-semibold text-charcoal">{w.winner_name}</span>
                    <span className="ml-1.5 text-muted">• {w.outcome_label}</span>
                  </div>
                  <span className="text-[10px] text-muted">
                    {new Date(w.created_at).toLocaleDateString("en-IN")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="twiggy-card p-5 space-y-3">
          <h2 className="text-base font-bold text-charcoal">My Play History</h2>
          {status.my_plays.length === 0 ? (
            <p className="text-xs text-muted">You haven&apos;t played any Wednesday games yet.</p>
          ) : (
            <ul className="space-y-2">
              {status.my_plays.map((p) => (
                <li key={p.id} className="rounded-xl bg-cream px-3 py-2 text-xs space-y-0.5">
                  <div className="flex justify-between font-semibold text-charcoal">
                    <span>
                      {status.games.find((g) => g.game_key === p.game_key)?.title ||
                        p.game_key.replaceAll("_", " ")}
                    </span>
                    <span className={p.won ? "text-sage" : "text-muted"}>
                      {p.won ? "Won 🎉" : "Played"}
                    </span>
                  </div>
                  <p className="text-muted">
                    {p.outcome_label}
                    {p.coupon_code && (
                      <span className="ml-1.5 font-bold text-burgundy">({p.coupon_code})</span>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Interactive Game Modal */}
      {activeGame && activeMeta && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={activeGame.title}
          onClick={closeGame}
        >
          <div
            className="relative w-full max-w-lg rounded-3xl bg-ivory shadow-2xl overflow-hidden twiggy-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`px-6 py-4 ${activeMeta.bg} flex items-center justify-between`}>
              <div className="flex items-center gap-2.5">
                <activeMeta.Icon className={`h-5 w-5 ${activeMeta.accent}`} />
                <div>
                  <h2
                    className="text-lg font-bold text-charcoal leading-tight"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    {activeGame.title}
                  </h2>
                  <p className="text-[11px] text-muted">{activeGame.description}</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close game"
                onClick={closeGame}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-ivory/90 text-charcoal hover:bg-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* STEP 1: Intro & Demo */}
              {modalStep === "intro" && (
                <div className="space-y-4">
                  <div className="rounded-2xl bg-cream p-4 space-y-2 text-xs text-charcoal">
                    <div className="font-bold text-burgundy">How to play</div>
                    {activeGame.game_key === "food_quiz" && (
                      <ul className="list-disc pl-4 space-y-1 text-muted">
                        <li>Answer 3 quick food-related questions.</li>
                        <li>Earn points for each correct answer.</li>
                        <li>Score <strong>2 or more</strong> to unlock a real 2-hour coupon!</li>
                      </ul>
                    )}
                    {activeGame.game_key === "scratch_win" && (
                      <ul className="list-disc pl-4 space-y-1 text-muted">
                        <li>Scratch across the golden card to uncover your hidden prize.</li>
                        <li>Our server assigns your authentic reward atomically on reveal.</li>
                        <li>Winning coupons are valid for 2 hours!</li>
                      </ul>
                    )}
                    {activeGame.game_key === "spin_win" && (
                      <ul className="list-disc pl-4 space-y-1 text-muted">
                        <li>Tap <strong>Spin Now</strong> to launch the Tadka wheel.</li>
                        <li>The server picks your exact prize slice before the wheel spins.</li>
                        <li>Enjoy instant 2-hour meal discounts!</li>
                      </ul>
                    )}
                  </div>

                  {/* Transparent probabilities */}
                  <div className="rounded-2xl border border-sand-border/70 p-3.5 text-[11px] text-muted space-y-1">
                    <div className="font-bold text-charcoal">Server-approved rewards</div>
                    {activeGame.rules.rewards?.map((rw) => (
                      <div key={rw.label} className="flex justify-between">
                        <span>{rw.label}</span>
                        <span className="font-semibold text-charcoal">{rw.probability}</span>
                      </div>
                    ))}
                    {activeGame.rules.outcomes?.map((o) => {
                      const totalW = activeGame.rules.outcomes!.reduce((s, x) => s + x.weight, 0);
                      return (
                        <div key={o.label} className="flex justify-between">
                          <span>{o.label}</span>
                          <span className="font-semibold text-charcoal">
                            {Math.round((o.weight / totalW) * 100)}%
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {!isOpen ? (
                    <div className="rounded-2xl bg-burgundy-soft p-3.5 text-center text-xs font-semibold text-burgundy">
                      <Lock className="inline h-4 w-4 mr-1" />
                      Opens on Wednesday (Asia/Kolkata). Come back in {formatCountdown(countdownMs)}!
                    </div>
                  ) : activeGame.plays_remaining <= 0 ? (
                    <div className="rounded-2xl bg-sage-soft p-3.5 text-center text-xs font-semibold text-sage">
                      <CheckCircle2 className="inline h-4 w-4 mr-1" />
                      You&apos;ve already played {activeGame.title} this week!
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setModalStep("play");
                        if (activeGame.game_key === "spin_win") {
                          // Ready for Spin Now inside interactive view
                        }
                      }}
                      className="w-full rounded-2xl bg-burgundy py-3.5 text-sm font-bold text-white hover:bg-burgundy-dark shadow-md min-h-[48px]"
                    >
                      {activeGame.game_key === "food_quiz"
                        ? "Start Playing →"
                        : activeGame.game_key === "scratch_win"
                        ? "Start Scratching →"
                        : "Open Wheel →"}
                    </button>
                  )}
                </div>
              )}

              {/* STEP 2: Interactive Play */}
              {modalStep === "play" && activeGame.game_key === "food_quiz" && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>
                      Question {quizStep + 1} of {status.quiz_questions.length}
                    </span>
                    <div className="flex gap-1">
                      {status.quiz_questions.map((q, i) => (
                        <span
                          key={q.id}
                          className={`h-2 w-6 rounded-full ${
                            i <= quizStep ? "bg-terracotta" : "bg-sand"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {(() => {
                    const q = status.quiz_questions[quizStep];
                    return (
                      <div className="space-y-3">
                        <h3 className="text-base font-bold text-charcoal">{q.question}</h3>
                        <div className="space-y-2">
                          {q.options.map((opt, oi) => {
                            const selected = quizAnswers[q.id] === oi;
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setQuizAnswers((prev) => ({ ...prev, [q.id]: oi }))
                                }
                                className={`w-full rounded-2xl border px-4 py-3 text-left text-sm font-medium transition-colors min-h-[46px] ${
                                  selected
                                    ? "border-burgundy bg-burgundy text-white"
                                    : "border-sand-border bg-white text-charcoal hover:border-terracotta"
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  <div className="flex gap-2 pt-2">
                    {quizStep > 0 && (
                      <button
                        type="button"
                        onClick={() => setQuizStep((s) => s - 1)}
                        className="rounded-2xl border border-sand-border px-4 py-3 text-xs font-semibold text-charcoal"
                      >
                        Back
                      </button>
                    )}
                    {quizStep < status.quiz_questions.length - 1 ? (
                      <button
                        type="button"
                        disabled={quizAnswers[status.quiz_questions[quizStep].id] === undefined}
                        onClick={() => setQuizStep((s) => s + 1)}
                        className="flex-1 rounded-2xl bg-terracotta py-3 text-sm font-bold text-white disabled:opacity-45 min-h-[46px]"
                      >
                        Next Question →
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={
                          submitting ||
                          quizAnswers[status.quiz_questions[quizStep].id] === undefined
                        }
                        onClick={handleQuizSubmit}
                        className="flex-1 rounded-2xl bg-burgundy py-3 text-sm font-bold text-white disabled:opacity-45 min-h-[46px]"
                      >
                        {submitting ? "Checking answers..." : "Finish & See Result"}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {modalStep === "play" && activeGame.game_key === "scratch_win" && (
                <div className="space-y-4 text-center">
                  <ScratchCanvas
                    disabled={submitting || Boolean(outcome)}
                    outcome={outcome}
                    onScratchComplete={handleScratchReveal}
                  />
                  {!outcome && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleScratchReveal}
                      className="rounded-xl bg-sand px-4 py-2 text-xs font-semibold text-charcoal hover:bg-peach"
                    >
                      {submitting ? "Revealing..." : "Quick Reveal"}
                    </button>
                  )}
                </div>
              )}

              {modalStep === "play" && activeGame.game_key === "spin_win" && (
                <div className="space-y-5 text-center">
                  <div className="relative mx-auto w-56 h-56">
                    {/* Top pointer */}
                    <div
                      className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 h-0 w-0 border-x-[10px] border-x-transparent border-t-[18px] border-t-burgundy drop-shadow"
                      aria-hidden="true"
                    />
                    <svg
                      viewBox="0 0 200 200"
                      className="w-full h-full drop-shadow-lg"
                      style={{
                        transform: `rotate(${wheelDeg}deg)`,
                        transition: spinning
                          ? "transform 3.2s cubic-bezier(0.17, 0.67, 0.12, 0.99)"
                          : "none",
                      }}
                    >
                      {(activeGame.rules.outcomes || []).map((o, idx, arr) => {
                        const slice = 360 / arr.length;
                        const startAngle = ((idx * slice - 90) * Math.PI) / 180;
                        const endAngle = (((idx + 1) * slice - 90) * Math.PI) / 180;
                        const x1 = 100 + 96 * Math.cos(startAngle);
                        const y1 = 100 + 96 * Math.sin(startAngle);
                        const x2 = 100 + 96 * Math.cos(endAngle);
                        const y2 = 100 + 96 * Math.sin(endAngle);
                        const mid = ((idx * slice + slice / 2 - 90) * Math.PI) / 180;
                        const tx = 100 + 58 * Math.cos(mid);
                        const ty = 100 + 58 * Math.sin(mid);
                        const shortLabel = o.label.split(" ")[0];
                        return (
                          <g key={o.label}>
                            <path
                              d={`M100,100 L${x1},${y1} A96,96 0 0,1 ${x2},${y2} Z`}
                              fill={WHEEL_COLORS[idx % WHEEL_COLORS.length]}
                              stroke="#FFFDF9"
                              strokeWidth="2"
                            />
                            <text
                              x={tx}
                              y={ty}
                              fill="#FFFDF9"
                              fontSize="11"
                              fontWeight="bold"
                              textAnchor="middle"
                              dominantBaseline="middle"
                            >
                              {shortLabel}
                            </text>
                          </g>
                        );
                      })}
                      <circle cx="100" cy="100" r="18" fill="#FFFDF9" stroke="#6B1D2A" strokeWidth="3" />
                    </svg>
                  </div>

                  <button
                    type="button"
                    disabled={spinning || submitting}
                    onClick={handleSpinNow}
                    className="w-full rounded-2xl bg-terracotta py-3.5 text-sm font-bold text-white hover:bg-terracotta-light disabled:opacity-50 shadow-md min-h-[48px]"
                  >
                    {spinning ? "Spinning..." : submitting ? "Preparing wheel..." : "Spin Now! 🎯"}
                  </button>
                </div>
              )}

              {/* STEP 3: Result & Celebration */}
              {modalStep === "result" && outcome && (
                <div className="text-center space-y-4 twiggy-pop">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-peach text-terracotta">
                    {outcome.won ? <Trophy className="h-8 w-8" /> : <Gift className="h-8 w-8" />}
                  </div>
                  <div className="space-y-1">
                    <h3
                      className="text-xl font-bold text-burgundy"
                      style={{ fontFamily: "var(--font-display)" }}
                    >
                      {outcome.won ? "Woohoo! You won! 🎉" : "Nice try! 💛"}
                    </h3>
                    <p className="text-sm font-medium text-charcoal">{outcome.outcome_label}</p>
                    {outcome.score !== null && (
                      <p className="text-xs text-muted">Quiz score: {outcome.score}/3</p>
                    )}
                  </div>

                  {outcome.coupon && (
                    <div className="rounded-2xl bg-sage-soft p-4 space-y-2 border border-sage/25">
                      <p className="text-xs text-sage font-semibold">
                        Valid for 2 hours • Min order ₹{outcome.coupon.min_order}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(outcome.coupon!.code);
                          notify(`Copied ${outcome.coupon!.code}!`, "success");
                        }}
                        className="inline-flex items-center gap-2 rounded-xl bg-burgundy px-5 py-2.5 text-sm font-bold tracking-wider text-white"
                      >
                        {outcome.coupon.code}
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={closeGame}
                    className="w-full rounded-2xl border border-sand-border bg-white py-3 text-sm font-semibold text-charcoal hover:bg-sand"
                  >
                    Done
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
