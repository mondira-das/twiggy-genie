import fs from "node:fs";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { detectPromptInjection, hashPassword, generateId } from "@/lib/security";
import {
  DEFAULT_USER_EMAIL,
  REVIEW_COIN_REWARDS,
} from "@/lib/constants";

interface RawRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

interface RawDish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

function findDatasetFile(fileName: string): string {
  const candidates = [
    path.join(process.cwd(), fileName),
    path.join(process.cwd(), "data", fileName),
    path.join(process.cwd(), ".next", "server", fileName),
    path.resolve(__dirname, "..", "..", fileName),
    path.resolve(__dirname, "..", "..", "..", fileName),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  throw new Error(
    `Could not find supplied dataset file: ${fileName}. Checked: ${candidates.join(", ")}`
  );
}


export function seedDatabase(db: DatabaseSync): {
  restaurantsSeeded: number;
  dishesSeeded: number;
  demoSeeded: boolean;
} {
  const existingCount = db
  .prepare("SELECT COUNT(*) as c FROM restaurants")
  .get() as { c: number };

let restaurantsSeeded = 0;
let dishesSeeded = 0;

// Import the supplied JSON dataset only when the database is empty.
// An already-populated production database must not depend on JSON files.
if (existingCount.c === 0) {
    const rawRestaurants: RawRestaurant[] = JSON.parse(
      fs.readFileSync(findDatasetFile("restaurants.json"), "utf8")
    );
    const rawDishes: RawDish[] = JSON.parse(
      fs.readFileSync(findDatasetFile("dishes.json"), "utf8")
    );

    const insertRest = db.prepare(`
      INSERT OR IGNORE INTO restaurants
        (id, name, city, cuisine, description, lat, lng, rating, open_hours, is_open, price_band, injection_flagged)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertDish = db.prepare(`
      INSERT OR IGNORE INTO dishes
        (id, restaurant_id, name, veg_type, jain_friendly, spice_level, allergens_json, price, prep_minutes, rating)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    db.exec("BEGIN IMMEDIATE");
    try {
      for (const r of rawRestaurants) {
        insertRest.run(
          r.id,
          r.name,
          r.city,
          r.cuisine,
          r.description,
          r.lat,
          r.lng,
          r.rating,
          r.open_hours,
          r.is_open ? 1 : 0,
          r.price_band,
          detectPromptInjection(r.description) ? 1 : 0
        );
        restaurantsSeeded++;
      }
      for (const d of rawDishes) {
        insertDish.run(
          d.id,
          d.restaurant_id,
          d.name,
          d.veg_type,
          d.jain_friendly ? 1 : 0,
          d.spice_level,
          JSON.stringify(d.allergens ?? []),
          d.price,
          d.prep_minutes,
          d.rating
        );
        dishesSeeded++;
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }
  const now = new Date().toISOString();
  let demoSeeded = false;

  // Seed configurable app settings
  const upsertSetting = db.prepare(
    "INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)"
  );
  upsertSetting.run("review_coins_text", String(REVIEW_COIN_REWARDS.VERIFIED_TEXT), now);
  upsertSetting.run("review_coins_photo", String(REVIEW_COIN_REWARDS.PHOTO_BONUS), now);
  upsertSetting.run("review_coins_video", String(REVIEW_COIN_REWARDS.VIDEO_BONUS), now);
  upsertSetting.run("play_and_win_coupon_ttl_minutes", "120", now);
  upsertSetting.run("play_and_win_timezone", "Asia/Kolkata", now);

  // Seed configurable reward tiers (admin-editable!)
  const tierCount = db.prepare("SELECT COUNT(*) as c FROM reward_tiers").get() as { c: number };
  if (tierCount.c === 0) {
    const insertTier = db.prepare(`
      INSERT INTO reward_tiers
        (id, name, description, coins_required, discount_rupees, min_order_rupees, expiry_days, active, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
    `);
    insertTier.run(
      "tier_100_5",
      "Starter Bite Voucher",
      "Redeem 100 Twiggy Coins for a flat ₹5 instant discount (admin-configurable tier).",
      100,
      5,
      99,
      14,
      now
    );
    insertTier.run(
      "tier_100_10",
      "Wednesday Boost Voucher",
      "Redeem 100 Twiggy Coins for a flat ₹10 discount on meals above ₹199 (admin-configurable tier).",
      100,
      10,
      199,
      14,
      now
    );
    insertTier.run(
      "tier_250_30",
      "Feast Saver Voucher",
      "Redeem 250 Twiggy Coins for a flat ₹30 discount on orders above ₹399.",
      250,
      30,
      399,
      21,
      now
    );
  }

  // Seed Play & Win Wednesday games with transparent odds
  const gameCount = db.prepare("SELECT COUNT(*) as c FROM game_config").get() as { c: number };
  if (gameCount.c === 0) {
    const insertGame = db.prepare(`
      INSERT INTO game_config (game_key, title, description, max_plays_per_week, enabled, rules_json)
      VALUES (?, ?, ?, ?, 1, ?)
    `);
    insertGame.run(
      "food_quiz",
      "Masala Mind",
      "Think fast. Win tasty rewards!",
      1,
      JSON.stringify({
        winCondition: "Score at least 2 out of 3 correct answers",
        rewards: [
          { score: 3, label: "₹40 Off Coupon (min order ₹249)", discountValue: 40, minOrder: 249, probability: "Skill-based (3/3)" },
          { score: 2, label: "₹20 Off Coupon (min order ₹149)", discountValue: 20, minOrder: 149, probability: "Skill-based (2/3)" },
          { score: 0, label: "Better luck next Wednesday!", discountValue: 0, minOrder: 0, probability: "0–1/3 correct" },
        ],
      })
    );
    insertGame.run(
      "scratch_win",
      "Scratch & Sizzle",
      "Scratch it. Reveal your surprise!",
      1,
      JSON.stringify({
        outcomes: [
          { label: "₹50 Off (min ₹299)", weight: 10, discountType: "FLAT", discountValue: 50, minOrder: 299 },
          { label: "₹25 Off (min ₹199)", weight: 25, discountType: "FLAT", discountValue: 25, minOrder: 199 },
          { label: "₹15 Off (min ₹149)", weight: 35, discountType: "FLAT", discountValue: 15, minOrder: 149 },
          { label: "₹10 Off (min ₹99)", weight: 20, discountType: "FLAT", discountValue: 10, minOrder: 99 },
          { label: "Try Again Next Week", weight: 10, discountType: "NONE", discountValue: 0, minOrder: 0 },
        ],
      })
    );
    insertGame.run(
      "spin_win",
      "Spin Tadka",
      "One spin. One tasty surprise!",
      1,
      JSON.stringify({
        outcomes: [
          { label: "15% Off (up to ₹75)", weight: 12, discountType: "PERCENT", discountValue: 15, maxDiscount: 75, minOrder: 249 },
          { label: "₹35 Off (min ₹249)", weight: 18, discountType: "FLAT", discountValue: 35, minOrder: 249 },
          { label: "₹20 Off (min ₹149)", weight: 30, discountType: "FLAT", discountValue: 20, minOrder: 149 },
          { label: "₹10 Off (min ₹99)", weight: 25, discountType: "FLAT", discountValue: 10, minOrder: 99 },
          { label: "Better Luck Next Week", weight: 15, discountType: "NONE", discountValue: 0, minOrder: 0 },
        ],
      })
    );
  }

  // Seed default demo user + admin user + one completed order so reviews, quick reorder & wallet work immediately
  const existingUser = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(DEFAULT_USER_EMAIL) as { id: string } | undefined;

  if (!existingUser) {
    demoSeeded = true;
    const demoUserId = "usr_demo_maya";
    const adminUserId = "usr_admin_twiggy";
    const adminEmail = process.env.TWIGGY_ADMIN_EMAIL || "admin@twiggygenie.local";

    const insertUser = db.prepare(`
      INSERT OR IGNORE INTO users
        (id, email, name, password_hash, role, city, address, lat, lng, diet, allergens_json, budget, spice_pref, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertUser.run(
      demoUserId,
      DEFAULT_USER_EMAIL,
      "Maya Sharma",
      hashPassword("twiggy1234"),
      "user",
      "Bengaluru",
      "12th Main Road, Indiranagar, Bengaluru",
      12.9716,
      77.5946,
      "veg",
      JSON.stringify(["peanut"]),
      450,
      3,
      now,
      now
    );

    insertUser.run(
      adminUserId,
      adminEmail,
      "Twiggy Admin",
      hashPassword("admin1234"),
      "admin",
      "Bengaluru",
      "MG Road, Bengaluru",
      12.9756,
      77.6066,
      "nonveg",
      JSON.stringify([]),
      1000,
      3,
      now,
      now
    );

    // Seed welcome Twiggy Coins into immutable ledger so rewards wallet can be demonstrated right away
    db.prepare(`
      INSERT OR IGNORE INTO coin_ledger (id, user_id, delta, tx_type, description, ref_key, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      generateId("led"),
      demoUserId,
      140,
      "WELCOME_BONUS",
      "Welcome to Twiggy Genie! Starter coins for trying rewards.",
      `welcome:${demoUserId}`,
      now
    );

    // Seed one completed past order (for Quick Reorder + Verified Review demo) using real dataset IDs R001 / D0005 / D0006
    const pastTime = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    const pastOrderId = "ord_demo_past_1";
    const dish5 = db.prepare("SELECT * FROM dishes WHERE id = 'D0005'").get() as
      | { id: string; name: string; price: number; veg_type: string; allergens_json: string }
      | undefined;

    if (dish5) {
      db.prepare(`
        INSERT OR IGNORE INTO order_confirmations
          (id, user_id, cart_hash, restaurant_id, subtotal, discount, delivery_fee, tax, total, coupon_code, delivery_address, eta_minutes, requires_high_value_confirm, items_json, expires_at, used_at, created_at)
        VALUES (?, ?, 'seed_cart_hash', 'R001', ?, 0, 39, ?, ?, NULL, '12th Main Road, Indiranagar, Bengaluru', 34, 0, ?, ?, ?, ?)
      `).run(
        "cfm_demo_past_1",
        demoUserId,
        dish5.price,
        Math.round(dish5.price * 0.05),
        dish5.price + 39 + Math.round(dish5.price * 0.05),
        JSON.stringify([{ dish_id: dish5.id, quantity: 1 }]),
        pastTime,
        pastTime,
        pastTime
      );

      db.prepare(`
        INSERT OR IGNORE INTO orders
          (id, user_id, restaurant_id, confirmation_id, status, subtotal, discount, delivery_fee, tax, total, coupon_code, delivery_address, delivery_lat, delivery_lng, prep_minutes, eta_minutes, eta_at, partner_name, partner_phone, partner_vehicle, placed_at, updated_at)
        VALUES (?, ?, 'R001', 'cfm_demo_past_1', 'DELIVERED', ?, 0, 39, ?, ?, NULL, '12th Main Road, Indiranagar, Bengaluru', 12.9716, 77.5946, 30, 34, ?, 'Arjun Nair', '+91 98450 21104', 'Electric Scooter • EV-204', ?, ?)
      `).run(
        pastOrderId,
        demoUserId,
        dish5.price,
        Math.round(dish5.price * 0.05),
        dish5.price + 39 + Math.round(dish5.price * 0.05),
        pastTime,
        pastTime,
        pastTime
      );

      db.prepare(`
        INSERT OR IGNORE INTO order_items
          (id, order_id, dish_id, dish_name, unit_price, quantity, veg_type, allergens_json)
        VALUES (?, ?, ?, ?, ?, 1, ?, ?)
      `).run(
        generateId("oi"),
        pastOrderId,
        dish5.id,
        dish5.name,
        dish5.price,
        dish5.veg_type,
        dish5.allergens_json
      );

      const steps = [
        ["PLACED", "Order placed with Chaat Hub 1"],
        ["ACCEPTED", "Kitchen accepted your order"],
        ["PREPARING", "Fresh Idli Sambar is steaming"],
        ["READY_FOR_PICKUP", "Packed warm and ready for pickup"],
        ["OUT_FOR_DELIVERY", "Arjun Nair picked up your order"],
        ["DELIVERED", "Delivered safely to your doorstep"],
      ];
      steps.forEach(([st, note], idx) => {
        const ts = new Date(Date.parse(pastTime) + idx * 6 * 60 * 1000).toISOString();
        db.prepare(`
          INSERT OR IGNORE INTO order_status_events (id, order_id, status, note, created_at)
          VALUES (?, ?, ?, ?, ?)
        `).run(`ev_seed_${idx}`, pastOrderId, st, note, ts);
      });
    }
  }

  return { restaurantsSeeded, dishesSeeded, demoSeeded };
}
