import crypto from "node:crypto";
import { getDb, withTransaction } from "@/db";
import {
  PLAY_AND_WIN_COUPON_TTL_MINUTES,
  PLAY_AND_WIN_TIMEZONE,
} from "@/lib/constants";
import { AppError, generateCouponCode, generateId } from "@/lib/security";

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
}

const QUIZ_BANK: Array<QuizQuestion & { correctIndex: number }> = [
  {
    id: "q1",
    question: "Which grain is traditionally used to make crisp South Indian Masala Dosa batter?",
    options: ["Wheat & Barley", "Rice & Urad Dal", "Corn & Oats", "Millet & Chickpea"],
    correctIndex: 1,
  },
  {
    id: "q2",
    question: "Which slow-cooking sealed-pot method gives Hyderabadi Dum Biryani its aroma?",
    options: ["Deep-frying", "Stir-frying", "Dum pukht (steaming)", "Grilling"],
    correctIndex: 2,
  },
  {
    id: "q3",
    question: "Which spice lends Rasmalai milk its delicate golden tint?",
    options: ["Paprika", "Saffron", "Black pepper", "Mustard seed"],
    correctIndex: 1,
  },
  {
    id: "q4",
    question: "Which legume forms the heart of classic slow-simmered Dal Makhani?",
    options: ["Green peas", "Whole black urad dal", "Soybeans", "Yellow split peas"],
    correctIndex: 1,
  },
  {
    id: "q5",
    question: "Which street food is famously served with spiced mint-tamarind water?",
    options: ["Vada Pav", "Dabeli", "Pani Puri", "Aloo Paratha"],
    correctIndex: 2,
  },
];

export function getIstClock(now = new Date()): {
  isWednesday: boolean;
  demoOverride: boolean;
  dayName: string;
  istDate: string;
  weekKey: string;
  nextWednesdayIso: string;
  msUntilNextWednesday: number;
} {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: PLAY_AND_WIN_TIMEZONE,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const dayName = get("weekday");
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const hour = Number(get("hour")) % 24;
  const minute = Number(get("minute"));
  const second = Number(get("second"));

  const istDate = `${year}-${month}-${day}`;
  const isActualWednesday = dayName === "Wed";
  const demoOverride = process.env.TWIGGY_FORCE_WEDNESDAY === "true";

  // Calculate exact ms until next Wednesday 00:00:00 IST
  const dayOrder = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const dow = dayOrder.indexOf(dayName);
  let daysAhead = (3 - dow + 7) % 7;
  if (daysAhead === 0) daysAhead = 7;

  const secondsToday = hour * 3600 + minute * 60 + second;
  const msUntilNextWednesday = Math.max(
    0,
    daysAhead * 86400 * 1000 - secondsToday * 1000
  );
  const nextWednesdayIso = new Date(now.getTime() + msUntilNextWednesday).toISOString();

  // ISO-like Wednesday week identifier based on IST date
  const weekKey = `${year}-W${String(Math.ceil((Number(day) + (Number(month) - 1) * 31) / 7)).padStart(2, "0")}`;

  return {
    isWednesday: isActualWednesday || demoOverride,
    demoOverride,
    dayName,
    istDate,
    weekKey,
    nextWednesdayIso,
    msUntilNextWednesday,
  };
}

export function getPlayAndWinStatus(userId: string) {
  const db = getDb();
  const clock = getIstClock();

  const configs = db
    .prepare("SELECT * FROM game_config ORDER BY game_key ASC")
    .all() as Array<{
    game_key: string;
    title: string;
    description: string;
    max_plays_per_week: number;
    enabled: number;
    rules_json: string;
  }>;

  const games = configs.map((g) => {
    const playsRow = db
      .prepare(
        "SELECT COUNT(*) as c FROM game_plays WHERE user_id = ? AND game_key = ? AND week_key = ?"
      )
      .get(userId, g.game_key, clock.weekKey) as { c: number };
    const rules = JSON.parse(g.rules_json);
    const playsRemaining = Math.max(0, g.max_plays_per_week - playsRow.c);

    // Strip internal details only if needed; probabilities remain transparent!
    return {
      game_key: g.game_key,
      title: g.title,
      description: g.description,
      max_plays_per_week: g.max_plays_per_week,
      plays_used: playsRow.c,
      plays_remaining: playsRemaining,
      enabled: Boolean(g.enabled),
      rules,
    };
  });

  const recentWinners = db
    .prepare(`
      SELECT gp.id, u.name as winner_name, gp.game_key, gp.outcome_label, gp.created_at
      FROM game_plays gp
      JOIN users u ON u.id = gp.user_id
      WHERE gp.won = 1
      ORDER BY gp.created_at DESC
      LIMIT 10
    `)
    .all() as Array<{
    id: string;
    winner_name: string;
    game_key: string;
    outcome_label: string;
    created_at: string;
  }>;

  const myPlays = db
    .prepare(`
      SELECT gp.id, gp.game_key, gp.outcome_label, gp.won, gp.coupon_code, gp.created_at, c.expires_at, c.used_at
      FROM game_plays gp
      LEFT JOIN coupons c ON c.code = gp.coupon_code
      WHERE gp.user_id = ?
      ORDER BY gp.created_at DESC
      LIMIT 12
    `)
    .all(userId);

  return {
    timezone: PLAY_AND_WIN_TIMEZONE,
    coupon_ttl_minutes: PLAY_AND_WIN_COUPON_TTL_MINUTES,
    clock,
    games,
    quiz_questions: QUIZ_BANK.slice(0, 3).map(({ id, question, options }) => ({
      id,
      question,
      options,
    })),
    recent_winners: recentWinners,
    my_plays: myPlays,
  };
}

interface WeightedOutcome {
  label: string;
  weight: number;
  discountType: "FLAT" | "PERCENT" | "NONE";
  discountValue: number;
  maxDiscount?: number;
  minOrder: number;
}

function pickWeightedOutcome(outcomes: WeightedOutcome[]): {
  index: number;
  outcome: WeightedOutcome;
} {
  const totalWeight = outcomes.reduce((s, o) => s + o.weight, 0);
  const roll = crypto.randomInt(0, totalWeight);
  let acc = 0;
  for (let i = 0; i < outcomes.length; i++) {
    acc += outcomes[i].weight;
    if (roll < acc) return { index: i, outcome: outcomes[i] };
  }
  return { index: outcomes.length - 1, outcome: outcomes[outcomes.length - 1] };
}

export function playGame(
  userId: string,
  gameKey: "food_quiz" | "scratch_win" | "spin_win",
  payload: { answers?: Record<string, number> } = {}
) {
  const clock = getIstClock();
  if (!clock.isWednesday) {
    throw new AppError(
      `Play & Win is only open on Wednesdays (${PLAY_AND_WIN_TIMEZONE} timezone). Come back next Wednesday!`,
      403,
      "NOT_WEDNESDAY",
      { next_wednesday: clock.nextWednesdayIso, today_ist: clock.dayName }
    );
  }

  const db = getDb();

  return withTransaction(db, () => {
    const config = db
      .prepare("SELECT * FROM game_config WHERE game_key = ? AND enabled = 1")
      .get(gameKey) as
      | { game_key: string; title: string; max_plays_per_week: number; rules_json: string }
      | undefined;

    if (!config) {
      throw new AppError("This game is currently unavailable.", 404, "GAME_NOT_FOUND");
    }

    const used = db
      .prepare(
        "SELECT COUNT(*) as c FROM game_plays WHERE user_id = ? AND game_key = ? AND week_key = ?"
      )
      .get(userId, gameKey, clock.weekKey) as { c: number };

    if (used.c >= config.max_plays_per_week) {
      throw new AppError(
        `You've already used your play limit (${config.max_plays_per_week}/week) for ${config.title}.`,
        429,
        "PLAY_LIMIT_REACHED"
      );
    }

    const rules = JSON.parse(config.rules_json);
    const now = new Date();
    const expiresAt = new Date(
      now.getTime() + PLAY_AND_WIN_COUPON_TTL_MINUTES * 60 * 1000
    ).toISOString();

    let won = false;
    let outcomeLabel = "Better luck next Wednesday!";
    let score: number | null = null;
    let sectorIndex: number | null = null;
    let discountType: "FLAT" | "PERCENT" | "NONE" = "NONE";
    let discountValue = 0;
    let maxDiscount: number | null = null;
    let minOrder = 0;

    if (gameKey === "food_quiz") {
      const questions = QUIZ_BANK.slice(0, 3);
      const answers = payload.answers ?? {};
      score = 0;
      for (const q of questions) {
        if (Number(answers[q.id]) === q.correctIndex) score++;
      }
      if (score === 3) {
        won = true;
        outcomeLabel = "You won ₹40 off on orders above ₹249.";
        discountType = "FLAT";
        discountValue = 40;
        maxDiscount = 40;
        minOrder = 249;
      } else if (score === 2) {
        won = true;
        outcomeLabel = "You won ₹20 off on orders above ₹149.";
        discountType = "FLAT";
        discountValue = 20;
        maxDiscount = 20;
        minOrder = 149;
      } else {
        outcomeLabel = `Scored ${score}/3 — try again next Wednesday!`;
      }
    } else {
      const picked = pickWeightedOutcome(rules.outcomes as WeightedOutcome[]);
      sectorIndex = picked.index;
      discountType = picked.outcome.discountType;
      discountValue = picked.outcome.discountValue;
      maxDiscount = picked.outcome.maxDiscount ?? picked.outcome.discountValue;
      minOrder = picked.outcome.minOrder;
      won = discountType !== "NONE" && discountValue > 0;
      outcomeLabel = won
        ? discountType === "PERCENT"
          ? `You won ${discountValue}% off (up to ₹${maxDiscount}) on orders above ₹${minOrder}.`
          : `You won ₹${discountValue} off on orders above ₹${minOrder}.`
        : picked.outcome.label;
    }

    let couponCode: string | null = null;
    if (won && discountType !== "NONE") {
      couponCode = generateCouponCode("WED");
      db.prepare(`
        INSERT INTO coupons
          (code, user_id, source, title, discount_type, discount_value, max_discount, min_order, expires_at, created_at)
        VALUES (?, ?, 'PLAY_AND_WIN', ?, ?, ?, ?, ?, ?, ?)
      `).run(
        couponCode,
        userId,
        `${config.title}: ${outcomeLabel}`,
        discountType,
        discountValue,
        maxDiscount,
        minOrder,
        expiresAt,
        now.toISOString()
      );
    }

    const playId = generateId("ply");
    db.prepare(`
      INSERT INTO game_plays (id, user_id, game_key, ist_date, week_key, score, outcome_label, won, coupon_code, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      playId,
      userId,
      gameKey,
      clock.istDate,
      clock.weekKey,
      score,
      outcomeLabel,
      won ? 1 : 0,
      couponCode,
      now.toISOString()
    );

    return {
      play_id: playId,
      game_key: gameKey,
      won,
      score,
      sector_index: sectorIndex,
      outcome_label: outcomeLabel,
      coupon: couponCode
        ? {
            code: couponCode,
            title: `${config.title}: ${outcomeLabel}`,
            expires_at: expiresAt,
            ttl_minutes: PLAY_AND_WIN_COUPON_TTL_MINUTES,
            min_order: minOrder,
          }
        : null,
    };
  });
}
