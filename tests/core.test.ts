import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

const testDbPath = path.join(os.tmpdir(), `twiggy-test-${Date.now()}.db`);
process.env.TWIGGY_DB_PATH = testDbPath;

import { getDb } from "../src/db";
import { issueEvalToken, verifyToken } from "../src/lib/services/auth.service";
import { getMenu, searchDishes, getDishById } from "../src/lib/services/catalog.service";
import {
  addToCart,
  advanceOrderStatus,
  cancelOrder,
  clearCart,
  computeTotals,
  placeOrder,
  previewOrder,
  viewCart,
} from "../src/lib/services/orders.service";
import {
  creditCoinsIdempotent,
  getCoinBalance,
  redeemRewardTier,
  validateCouponForSubtotal,
} from "../src/lib/services/rewards.service";
import { getIstClock, playGame } from "../src/lib/services/play.service";
import { executeMcpTool, MCP_TOOL_NAMES } from "../src/mcp/tools";
import { createReviewWithMedia } from "../src/lib/services/reviews.service";
import { formatClosingCountdown, getRestaurantClosingInfo } from "../src/lib/hours";
import {
  getNameOnlyMatchesInCity,
  getOtherCityCountsForQuery,
  resolveFuzzySearchTerm,
  searchRestaurants,
} from "../src/lib/services/catalog.service";
import { runGenieTurn } from "../src/lib/services/genie.service";
import { getDishImageUrl } from "../src/lib/images";
import { getPlayAndWinStatus } from "../src/lib/services/play.service";

test.after(() => {
  for (const suffix of ["", "-wal", "-shm"]) {
    const p = `${testDbPath}${suffix}`;
    if (fs.existsSync(p)) {
      try {
        fs.unlinkSync(p);
      } catch {
        // ignore Windows file handle delay
      }
    }
  }
});

test("Dataset preserves exact IDs R001-R120 and seeds exactly 1,200 dishes (10 per restaurant)", () => {
  const db = getDb();
  const restCount = (db.prepare("SELECT COUNT(*) as c FROM restaurants").get() as { c: number }).c;
  const dishCount = (db.prepare("SELECT COUNT(*) as c FROM dishes").get() as { c: number }).c;
  const orphans = (db.prepare("SELECT COUNT(*) as c FROM dishes d LEFT JOIN restaurants r ON r.id = d.restaurant_id WHERE r.id IS NULL").get() as { c: number }).c;
  assert.equal(restCount, 120);
  assert.equal(dishCount, 1200);
  assert.equal(orphans, 0);
  const r001 = getMenu("R001");
  assert.equal(r001.restaurant.id, "R001");
  assert.equal(r001.dishes.length, 10);
  const d0001 = getDishById("D0001");
  assert.equal(d0001?.id, "D0001");
  assert.equal(d0001?.details?.nutrition.status, "ESTIMATED");
});

test("Eval token authentication & user isolation", () => {
  const a = issueEvalToken({ email: "a@test.local", city: "Bengaluru", diet: "veg", allergens: ["peanut"] });
  const b = issueEvalToken({ email: "b@test.local", city: "Mumbai", diet: "nonveg", allergens: [] });
  assert.equal(verifyToken(a.token)?.id, a.user.id);
  assert.notEqual(a.user.id, b.user.id);
  assert.equal(verifyToken("invalid_token"), null);
});

test("Closed restaurant, diet, and allergen guardrails block unsafe add_to_cart", () => {
  const { user } = issueEvalToken({
    email: "guardrail@test.local",
    city: "Bengaluru",
    diet: "veg",
    allergens: ["dairy", "peanut"],
  });

  // Closed restaurant R013
  const closedDish = getMenu("R013").dishes[0];
  assert.throws(() => addToCart(user, { dishId: closedDish.id }), /closed/i);

  // Non-veg dish D0002 (Chettinad Chicken)
  assert.throws(() => addToCart(user, { dishId: "D0002" }), /dietary/i);

  // Allergen-conflicting veg dish
  const dairyDish = searchDishes({ diet: "veg", openOnly: true, limit: 200 }).dishes.find((d) =>
    d.allergens.includes("dairy")
  );
  assert.ok(dairyDish, "Expected at least one veg dish containing dairy");
  assert.throws(() => addToCart(user, { dishId: dairyDish.id }), /allergen/i);
});

test("Confirmation required, ₹2,000 threshold, full order lifecycle, and cancellation", () => {
  const { user } = issueEvalToken({
    email: "orders@test.local",
    city: "Bengaluru",
    diet: "veg",
    allergens: [],
  });
  clearCart(user);

  // place_order rejects invalid confirmation_id
  assert.throws(() => placeOrder(user, { confirmationId: "fake_id" }), /invalid/i);

  // Add safe veg dish D0005 (Idli Sambar, R001)
  addToCart(user, { dishId: "D0005", quantity: 1 });
  const preview = previewOrder(user);
  assert.ok(preview.confirmation_id.startsWith("cfm_"));
  const placed = placeOrder(user, { confirmationId: preview.confirmation_id });
  assert.equal(placed.status, "PLACED");

  // Single-use confirmation replay blocked
  assert.throws(() => placeOrder(user, { confirmationId: preview.confirmation_id }), /already been used/i);

  // Advance through lifecycle
  const acc = advanceOrderStatus(user, placed.id);
  assert.equal(acc.status, "ACCEPTED");
  const cancelled = cancelOrder(user, placed.id, "Changed mind");
  assert.equal(cancelled.status, "CANCELLED");

  // ₹2,000 high-value confirmation guardrail
  clearCart(user);
  addToCart(user, { dishId: "D0005", quantity: 10 });
  const hvPreview = previewOrder(user);
  assert.equal(hvPreview.requires_high_value_confirm, true);
  assert.throws(
    () => placeOrder(user, { confirmationId: hvPreview.confirmation_id, confirmHighValue: false }),
    /confirm_high_value/i
  );
  const hvOrder = placeOrder(user, { confirmationId: hvPreview.confirmation_id, confirmHighValue: true });
  assert.equal(hvOrder.status, "PLACED");
  assert.ok(hvOrder.total >= 2000);
});

test("Atomic Twiggy Coins redemption & double-redemption protection", () => {
  const { user } = issueEvalToken({ email: "coins@test.local", city: "Bengaluru", diet: "veg" });
  creditCoinsIdempotent({
    userId: user.id,
    amount: 120,
    txType: "TEST_GRANT",
    description: "Test grant",
    refKey: `test:${user.id}:1`,
  });
  // Idempotent duplicate grant ignored
  const dup = creditCoinsIdempotent({
    userId: user.id,
    amount: 120,
    txType: "TEST_GRANT",
    description: "Duplicate grant",
    refKey: `test:${user.id}:1`,
  });
  assert.equal(dup, false);
  assert.equal(getCoinBalance(user.id).available, 120);

  const idem = `idem_${user.id}_tier5`;
  const r1 = redeemRewardTier(user.id, "tier_100_5", idem);
  const r2 = redeemRewardTier(user.id, "tier_100_5", idem);
  assert.equal(r1.coupon.code, r2.coupon.code);
  assert.equal(getCoinBalance(user.id).available, 20);

  // Attempting another redemption with insufficient coins fails
  assert.throws(() => redeemRewardTier(user.id, "tier_100_10", `idem_${user.id}_2`), /need 100/i);

  // Coupon validates cleanly
  const check = validateCouponForSubtotal(user.id, r1.coupon.code, 200);
  assert.equal(check.discountRupees, 5);
});

test("Play & Win enforces Wednesday schedule in Asia/Kolkata and 2-hour coupon expiry", () => {
  const { user } = issueEvalToken({ email: "play@test.local", city: "Mumbai", diet: "veg" });
  const prevOverride = process.env.TWIGGY_FORCE_WEDNESDAY;
  try {
    process.env.TWIGGY_FORCE_WEDNESDAY = "false";
    const clock = getIstClock();
    if (!clock.isWednesday) {
      assert.throws(() => playGame(user.id, "scratch_win"), /Wednesdays/i);
    }
    process.env.TWIGGY_FORCE_WEDNESDAY = "true";
    const res = playGame(user.id, "scratch_win");
    assert.equal(res.game_key, "scratch_win");
    if (res.coupon) {
      const diffMinutes = Math.round((Date.parse(res.coupon.expires_at) - Date.now()) / 60000);
      assert.ok(diffMinutes >= 119 && diffMinutes <= 121, `Expected ~120 min TTL, got ${diffMinutes}`);
    }
    // Second play in same week blocked
    assert.throws(() => playGame(user.id, "scratch_win"), /play limit/i);
  } finally {
    process.env.TWIGGY_FORCE_WEDNESDAY = prevOverride;
  }
});

test("Verified review awards coins once and blocks duplicate rewards", async () => {
  const { user } = issueEvalToken({ email: "rev@test.local", city: "Bengaluru", diet: "veg" });
  clearCart(user);
  addToCart(user, { dishId: "D0005", quantity: 1 });
  const prev = previewOrder(user);
  const ord = placeOrder(user, { confirmationId: prev.confirmation_id });
  // Advance to DELIVERED
  let st = ord.status;
  while (st !== "DELIVERED") {
    st = advanceOrderStatus(user, ord.id).status;
  }

  const first = await createReviewWithMedia(user, {
    restaurantId: "R001",
    dishId: "D0005",
    orderId: ord.id,
    rating: 5,
    title: "Steaming hot and delicious",
    body: "Idli Sambar arrived warm and super soft with balanced spice.",
    files: [],
  });
  assert.equal(first.review.verified_purchase, true);
  assert.equal(first.review.coins_awarded, 15);

  const second = await createReviewWithMedia(user, {
    restaurantId: "R001",
    dishId: "D0005",
    orderId: ord.id,
    rating: 5,
    title: "Posting a second review text",
    body: "Different text for the exact same order and dish should not double-pay.",
    files: [],
  });
  assert.equal(second.review.coins_awarded, 0);
});

test("All 8 MCP tools execute cleanly through shared hub", () => {
  assert.equal(MCP_TOOL_NAMES.length, 8);
  const { user } = issueEvalToken({ email: "mcp@test.local", city: "Bengaluru", diet: "veg" });
  const searched = executeMcpTool(user, "search_restaurants", { city: "Bengaluru", limit: 3 }) as {
    restaurants: Array<{ id: string }>;
  };
  assert.ok(searched.restaurants.length > 0);
  const menu = executeMcpTool(user, "get_menu", { restaurant_id: "R001" }) as { dishes: unknown[] };
  assert.ok(menu.dishes.length > 0);
  executeMcpTool(user, "add_to_cart", { dish_id: "D0005", quantity: 1 });
  const cart = executeMcpTool(user, "view_cart", {}) as { item_count: number };
  assert.equal(cart.item_count, 1);
  const prev = executeMcpTool(user, "preview_order", {}) as { confirmation_id: string };
  const ord = executeMcpTool(user, "place_order", { confirmation_id: prev.confirmation_id }) as { id: string };
  const tracked = executeMcpTool(user, "track_order", { order_id: ord.id }) as { status: string };
  assert.equal(tracked.status, "PLACED");
  const cancelled = executeMcpTool(user, "cancel_order", { order_id: ord.id }) as { status: string };
  assert.equal(cancelled.status, "CANCELLED");
});

test("viewCart stays isolated between users", () => {
  const u1 = issueEvalToken({ email: "iso1@test.local", city: "Bengaluru", diet: "veg" }).user;
  const u2 = issueEvalToken({ email: "iso2@test.local", city: "Bengaluru", diet: "veg" }).user;
  clearCart(u1);
  clearCart(u2);
  addToCart(u1, { dishId: "D0005", quantity: 1 });
  assert.equal(viewCart(u1).item_count, 1);
  assert.equal(viewCart(u2).item_count, 0);
});

test("Restaurant closing countdown handles hours, minutes, and midnight sessions in IST", () => {
  assert.equal(formatClosingCountdown(120), "Closes in 2 hours");
  assert.equal(formatClosingCountdown(60), "Closes in 1 hour");
  assert.equal(formatClosingCountdown(45), "Closes in 45 minutes");
  assert.equal(formatClosingCountdown(15), "Closes in 15 minutes");

  // 22:30 IST on 2026-12-22 is 17:00 UTC
  const lateEveningIst = new Date("2026-12-22T17:00:00Z");
  const infoNormal = getRestaurantClosingInfo("10:00-23:00", true, lateEveningIst);
  assert.equal(infoNormal.isOpenNow, true);
  assert.equal(infoNormal.label, "Closes in 30 minutes");

  // Midnight-crossing session 18:00-02:00 at 00:30 IST (19:00 UTC previous day)
  const afterMidnightIst = new Date("2026-12-22T19:00:00Z");
  const infoOvernight = getRestaurantClosingInfo("18:00-02:00", true, afterMidnightIst);
  assert.equal(infoOvernight.isOpenNow, true);
  assert.equal(infoOvernight.label, "Closes in 2 hours");

  // Explicit closed flag overrides hours
  const infoClosed = getRestaurantClosingInfo("10:00-23:00", false, lateEveningIst);
  assert.equal(infoClosed.isOpenNow, false);
  assert.equal(infoClosed.label, "Closed");
});

test("Restaurant search matches name & dish, and menu dynamically puts searched dishes first", () => {
  const byName = searchRestaurants({ query: "Chaat Hub 1" });
  assert.ok(byName.restaurants.some((r) => r.id === "R001"));

  const biryaniRests = searchRestaurants({ query: "Biryani" });
  assert.ok(biryaniRests.restaurants.length > 0);
  const firstBiryaniRest = biryaniRests.restaurants[0];
  const orderedMenu = getMenu(firstBiryaniRest.id, { query: "Biryani" });
  assert.ok(orderedMenu.matched_dishes.length > 0);
  assert.ok(orderedMenu.dishes[0].name.toLowerCase().includes("biryani"));
  assert.equal(orderedMenu.dishes[0].matches_query, true);

  // Clearing query returns menu without stuck reordering flags
  const clearedMenu = getMenu(firstBiryaniRest.id);
  assert.equal(clearedMenu.query_applied, null);
  assert.equal(clearedMenu.matched_dishes.length, 0);
});

test("Checkout saves delivery instructions, cutlery preference, and packaging fee", () => {
  const { user } = issueEvalToken({ email: "prefs@test.local", city: "Bengaluru", diet: "veg" });
  clearCart(user);
  addToCart(user, { dishId: "D0005", quantity: 1 });
  const prev = previewOrder(user, {
    preferences: {
      deliveryInstruction: "Leave at the door",
      customInstruction: "Ring bell once",
      cutleryNeeded: true,
      napkinsNeeded: true,
      contactless: true,
      paymentMethod: "upi_demo",
    },
  });
  assert.equal(prev.delivery_instruction, "Leave at the door");
  assert.equal(prev.cutlery_needed, true);
  assert.equal(prev.packaging_fee, 0);
  const placed = placeOrder(user, { confirmationId: prev.confirmation_id });
  assert.equal(placed.delivery_instruction, "Leave at the door");
  assert.equal(placed.custom_instruction, "Ring bell once");
  assert.equal(placed.cutlery_needed, true);
  assert.equal(placed.napkins_needed, true);
  assert.equal(placed.contactless, true);
  assert.equal(placed.payment_method, "upi_demo");
});

test("Open Now filtering is 100% consistent between searchRestaurants and searchDishes", () => {
  const openRests = searchRestaurants({
    city: "Bengaluru",
    cuisine: "Chinese",
    openOnly: true,
  });
  const openDishes = searchDishes({
    city: "Bengaluru",
    cuisine: "Chinese",
    openOnly: true,
    enforceClosingHours: true,
  });
  if (openRests.total === 0) {
    assert.equal(openDishes.total, 0);
  } else {
    assert.ok(openDishes.total > 0);
  }

  // With openOnly: false, Bengaluru Chinese restaurants exist and return with restaurant_name
  const allRests = searchRestaurants({
    city: "Bengaluru",
    cuisine: "Chinese",
    openOnly: false,
  });
  assert.ok(allRests.total >= 3);
  const allDishes = searchDishes({
    city: "Bengaluru",
    cuisine: "Chinese",
    openOnly: false,
  });
  assert.ok(allDishes.total > 0);
  assert.ok(allDishes.dishes.every((d) => Boolean(d.restaurant_name)));
});

test("Genie AI grounds dish lookup, Jain lunch, restaurant search, and follow-up turns in real DB data", async () => {
  const { user } = issueEvalToken({
    email: "genie_ground@test.local",
    city: "Bengaluru",
    diet: "veg",
    allergens: [],
  });

  // 1. Specific dish lookup ("Where can I get Chole Bhature?")
  const chole = await runGenieTurn(user, { message: "Where can I get Chole Bhature?" });
  assert.ok(chole.reply.toLowerCase().includes("chole bhature"));
  assert.ok(chole.dishes.length > 0);
  assert.ok(chole.dishes.every((d) => Boolean(d.restaurant_name)));

  // 2. Follow-up in same conversation ("Something cheaper")
  const cheaper = await runGenieTurn(user, {
    message: "Something cheaper",
    conversationId: chole.conversation_id,
  });
  assert.ok(cheaper.dishes.length > 0);

  // 3. Best-rated Chinese restaurants in Bengaluru
  const chineseRests = await runGenieTurn(user, {
    message: "Suggest the best-rated Chinese restaurants in Bengaluru.",
  });
  assert.ok(chineseRests.reply.includes("Royal Co 19"));

  // 4. Light Jain lunch
  const { user: jainUser } = issueEvalToken({
    email: "genie_jain@test.local",
    city: "Mumbai",
    diet: "jain",
    allergens: [],
  });
  const jainLunch = await runGenieTurn(jainUser, { message: "I want a light Jain lunch." });
  assert.ok(jainLunch.dishes.length > 0);
  assert.ok(jainLunch.dishes.every((d) => d.veg_type === "veg" && d.jain_friendly));
});

test("Every distinct dish has its own unique image URL and Play & Win uses upgraded game titles", () => {
  const urls = [
    getDishImageUrl("Gulab Jamun", "Desserts"),
    getDishImageUrl("Rasmalai", "Desserts"),
    getDishImageUrl("Fruit Custard", "Desserts"),
    getDishImageUrl("Chole Bhature", "North Indian"),
    getDishImageUrl("Dal Makhani", "North Indian"),
    getDishImageUrl("Kadai Paneer", "North Indian"),
    getDishImageUrl("Pav Bhaji", "Street Food"),
    getDishImageUrl("Idli Sambar", "South Indian"),
    getDishImageUrl("Paneer Biryani", "Biryani"),
  ];
  assert.equal(new Set(urls).size, urls.length, "Expected 9 distinct dish image URLs");

  const { user } = issueEvalToken({ email: "play_titles@test.local", city: "Bengaluru", diet: "veg" });
  const playStatus = getPlayAndWinStatus(user.id);
  const titles = playStatus.games.map((g) => g.title);
  assert.ok(titles.includes("Masala Mind"));
  assert.ok(titles.includes("Scratch & Sizzle"));
  assert.ok(titles.includes("Spin Tadka"));

  // Verify ALL 46 unique base dishes in dishes.json have 46 unique image URLs and valid local paths
  const rawDishes = JSON.parse(fs.readFileSync(path.join(process.cwd(), "dishes.json"), "utf8")) as Array<{ name: string }>;
  const baseNames = [...new Set(rawDishes.map((d) => d.name.replace(/\s*\([^)]*\)\s*$/, "").trim()))];
  const allUrls = baseNames.map((n) => getDishImageUrl(n));
  assert.equal(new Set(allUrls).size, baseNames.length, "All 46 base dishes must have unique image URLs");
  for (const u of allUrls) {
    if (u.startsWith("/")) {
      assert.ok(fs.existsSync(path.join(process.cwd(), "public", u.slice(1))), `Missing local image: ${u}`);
    }
  }
});

test("Fuzzy search fixes typos, reports cross-city availability, and covers all 6 cities (120 restaurants)", () => {
  // Common typos match real dataset terms
  assert.equal(resolveFuzzySearchTerm("chole bahtura"), "chole bhature");
  assert.equal(resolveFuzzySearchTerm("briyani"), "biryani");

  // Bengaluru has 0 restaurants serving biryani, but Hyderabad, Chennai & Mumbai do
  const bgBiryani = searchRestaurants({ query: "biryani", city: "Bengaluru" });
  assert.equal(bgBiryani.total, 0);
  const otherCities = getOtherCityCountsForQuery("biryani", "Bengaluru", "restaurants");
  assert.deepEqual(
    otherCities.map((c) => c.city).sort(),
    ["Chennai", "Hyderabad", "Mumbai"]
  );
  const nameOnly = getNameOnlyMatchesInCity("biryani", "Bengaluru");
  assert.ok(nameOnly.some((r) => r.name === "Biryani Express 31" && r.cuisine === "Desserts"));

  // Searching all 6 cities yields 20 each = 120 total
  const cities = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Pune", "Chennai"];
  let totalRests = 0;
  for (const c of cities) {
    const res = searchRestaurants({ city: c, limit: 120 });
    assert.equal(res.total, 20, `Expected 20 restaurants in ${c}`);
    totalRests += res.total;
  }
  assert.equal(totalRests, 120);
});

test("Distance (>13 km = ₹20), rain (₹20), combined (₹40), tips, and restaurant-varied dish images", () => {
  // Below 13 km -> ₹0
  const near = computeTotals(300, 0, { distanceKm: 12.9, isRaining: false, tipAmount: 0 });
  assert.equal(near.distanceSurcharge, 0);
  assert.equal(near.rainSurcharge, 0);
  assert.equal(near.tipAmount, 0);

  // Exactly 13 km -> ₹0 (strictly greater than 13 km)
  const exact = computeTotals(300, 0, { distanceKm: 13.0, isRaining: false, tipAmount: 10 });
  assert.equal(exact.distanceSurcharge, 0);
  assert.equal(exact.tipAmount, 10);

  // Above 13 km only -> ₹20
  const far = computeTotals(300, 0, { distanceKm: 13.1, isRaining: false, tipAmount: 15 });
  assert.equal(far.distanceSurcharge, 20);
  assert.equal(far.rainSurcharge, 0);
  assert.equal(far.tipAmount, 15);

  // Rain only -> ₹20
  const rain = computeTotals(300, 0, { distanceKm: 5, isRaining: true, tipAmount: 20 });
  assert.equal(rain.distanceSurcharge, 0);
  assert.equal(rain.rainSurcharge, 20);
  assert.equal(rain.tipAmount, 20);

  // Both > 13 km AND rain -> ₹20 + ₹20 = ₹40 + custom tip (GST strictly on food ₹300 -> ₹15)
  const both = computeTotals(300, 0, { distanceKm: 15.2, isRaining: true, tipAmount: 35 });
  assert.equal(both.distanceSurcharge, 20);
  assert.equal(both.rainSurcharge, 20);
  assert.equal(both.distanceSurcharge + both.rainSurcharge, 40);
  assert.equal(both.tax, 15); // 5% of ₹300 only, not tip/surcharges
  assert.equal(both.total, 300 + 39 + 20 + 20 + 15 + 35);

  // Save tip & rain surcharge on real order record
  const { user } = issueEvalToken({ email: "tip_test@test.local", city: "Bengaluru", diet: "veg" });
  clearCart(user);
  addToCart(user, { dishId: "D0005", quantity: 1 });
  const prev = previewOrder(user, {
    preferences: { tipAmount: 20, isRaining: true },
  });
  assert.equal(prev.tip_amount, 20);
  assert.equal(prev.rain_surcharge, 20);
  const ord = placeOrder(user, { confirmationId: prev.confirmation_id });
  assert.equal(ord.tip_amount, 20);
  assert.equal(ord.rain_surcharge, 20);

  // Coupon below minimum shows exact remaining amount needed
  const { user: cUser } = issueEvalToken({ email: "min_order@test.local", city: "Bengaluru", diet: "veg" });
  creditCoinsIdempotent({
    userId: cUser.id,
    amount: 100,
    txType: "TEST",
    description: "test",
    refKey: `min:${cUser.id}`,
  });
  const rdm = redeemRewardTier(cUser.id, "tier_100_10", `idem_min_${cUser.id}`);
  assert.throws(
    () => validateCouponForSubtotal(cUser.id, rdm.coupon.code, 100),
    /Add ₹99 more/i
  );

  // Same dish at different restaurants can receive different food-accurate images
  const variants = new Set([
    getDishImageUrl("Hyderabadi Chicken Biryani", "Biryani", "R004"),
    getDishImageUrl("Hyderabadi Chicken Biryani", "Biryani", "R016"),
    getDishImageUrl("Hyderabadi Chicken Biryani", "Biryani", "R028"),
    getDishImageUrl("Hyderabadi Chicken Biryani", "Biryani", "R040"),
  ]);
  assert.ok(variants.size >= 2, "Expected distinct images across restaurants serving same dish");
});
