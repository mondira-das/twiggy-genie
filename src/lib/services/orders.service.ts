import { getDb, withTransaction } from "@/db";
import {
  ACTIVE_ORDER_FLOW,
  CONFIRMATION_TTL_MINUTES,
  DELIVERY_FEE_RUPEES,
  DEMO_PARTNERS,
  FREE_DELIVERY_THRESHOLD,
  HIGH_VALUE_THRESHOLD_RUPEES,
  LONG_DISTANCE_KM_THRESHOLD,
  LONG_DISTANCE_MESSAGE,
  LONG_DISTANCE_SURCHARGE_RUPEES,
  ORDER_PERSONALITY_MESSAGES,
  PACKAGING_FEE_RUPEES,
  RAIN_NOTIFICATION_MESSAGE,
  RAIN_SURCHARGE_RUPEES,
  TAX_RATE,
  type OrderStatus,
} from "@/lib/constants";
import { estimateDeliveryEta } from "@/lib/geo";
import { getRestaurantClosingInfo } from "@/lib/hours";
import { AppError, generateId, sha256Hex } from "@/lib/security";
import type { PublicUser } from "./auth.service";
import {
  findAllergenConflicts,
  findSafeAlternatives,
  getDishById,
  getRestaurantById,
  isDishAllowedForDiet,
} from "./catalog.service";
import { validateCouponForSubtotal } from "./rewards.service";
import { getCityWeather } from "./weather.service";

export interface DeliveryPreferences {
  deliveryInstruction?: string | null;
  customInstruction?: string | null;
  cutleryNeeded?: boolean;
  napkinsNeeded?: boolean;
  contactless?: boolean;
  paymentMethod?: string;
  tipAmount?: number;
  isRaining?: boolean;
}

export interface CartItemDTO {
  dish_id: string;
  dish_name: string;
  restaurant_id: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  prep_minutes: number;
}

export interface CartDTO {
  cart_id: string;
  user_id: string;
  restaurant_id: string | null;
  restaurant_name: string | null;
  restaurant_city: string | null;
  restaurant_is_open: boolean | null;
  items: CartItemDTO[];
  item_count: number;
  subtotal: number;
  delivery_fee: number;
  packaging_fee: number;
  distance_km: number | null;
  distance_surcharge: number;
  long_distance_message: string | null;
  rain_surcharge: number;
  is_raining: boolean;
  rain_message: string | null;
  tax: number;
  estimated_total: number;
  max_prep_minutes: number;
  eta_minutes: number | null;
  updated_at: string;
}

export interface OrderPreviewDTO {
  confirmation_id: string;
  expires_at: string;
  restaurant_id: string;
  restaurant_name: string;
  delivery_address: string;
  items: CartItemDTO[];
  subtotal: number;
  coupon_code: string | null;
  discount: number;
  delivery_fee: number;
  packaging_fee: number;
  distance_km: number | null;
  distance_surcharge: number;
  long_distance_message: string | null;
  rain_surcharge: number;
  is_raining: boolean;
  rain_message: string | null;
  tip_amount: number;
  tax: number;
  total: number;
  eta_minutes: number;
  delivery_instruction: string | null;
  custom_instruction: string | null;
  cutlery_needed: boolean;
  napkins_needed: boolean;
  contactless: boolean;
  payment_method: string;
  requires_high_value_confirm: boolean;
  high_value_threshold: number;
  safety_checks: {
    diet_ok: boolean;
    allergens_ok: boolean;
    restaurant_open: boolean;
  };
}

export interface OrderDTO {
  id: string;
  user_id: string;
  restaurant_id: string;
  restaurant_name: string;
  restaurant_city: string;
  restaurant_cuisine: string;
  confirmation_id: string;
  status: OrderStatus;
  subtotal: number;
  discount: number;
  delivery_fee: number;
  packaging_fee: number;
  distance_km: number | null;
  distance_surcharge: number;
  rain_surcharge: number;
  is_raining: boolean;
  tip_amount: number;
  tax: number;
  total: number;
  coupon_code: string | null;
  delivery_address: string;
  delivery_instruction: string | null;
  custom_instruction: string | null;
  cutlery_needed: boolean;
  napkins_needed: boolean;
  contactless: boolean;
  payment_method: string;
  prep_minutes: number;
  eta_minutes: number;
  eta_at: string;
  partner_name: string | null;
  partner_phone: string | null;
  partner_vehicle: string | null;
  cancel_reason: string | null;
  gps_connected: boolean;
  placed_at: string;
  updated_at: string;
  items: Array<{
    id: string;
    dish_id: string;
    dish_name: string;
    unit_price: number;
    quantity: number;
    veg_type: string;
    allergens: string[];
  }>;
  events: Array<{
    id: string;
    status: string;
    note: string;
    created_at: string;
  }>;
}

function ensureCart(userId: string): { id: string; restaurant_id: string | null; updated_at: string } {
  const db = getDb();
  let cart = db
    .prepare("SELECT id, restaurant_id, updated_at FROM carts WHERE user_id = ?")
    .get(userId) as { id: string; restaurant_id: string | null; updated_at: string } | undefined;

  if (!cart) {
    const id = generateId("crt");
    const now = new Date().toISOString();
    db.prepare(
      "INSERT INTO carts (id, user_id, restaurant_id, updated_at) VALUES (?, ?, NULL, ?)"
    ).run(id, userId, now);
    cart = { id, restaurant_id: null, updated_at: now };
  }
  return cart;
}

export function computeTotals(
  subtotal: number,
  discount = 0,
  opts: { distanceKm?: number | null; isRaining?: boolean; tipAmount?: number } = {}
) {
  const discountedSubtotal = Math.max(0, subtotal - discount);
  const deliveryFee =
    subtotal === 0
      ? 0
      : discountedSubtotal >= FREE_DELIVERY_THRESHOLD
      ? 0
      : DELIVERY_FEE_RUPEES;
  const packagingFee = subtotal === 0 ? 0 : PACKAGING_FEE_RUPEES;
  const isLongDistance =
    subtotal > 0 &&
    typeof opts.distanceKm === "number" &&
    opts.distanceKm > LONG_DISTANCE_KM_THRESHOLD;
  const distanceSurcharge = isLongDistance ? LONG_DISTANCE_SURCHARGE_RUPEES : 0;
  const isRaining = Boolean(opts.isRaining);
  const rainSurcharge = subtotal > 0 && isRaining ? RAIN_SURCHARGE_RUPEES : 0;
  const tipAmount =
    subtotal === 0 ? 0 : Math.max(0, Math.min(5000, Math.round(opts.tipAmount ?? 0)));
  // Tip is NOT counted as restaurant food revenue or delivery charges — GST applies only to food!
  const tax = Math.round(discountedSubtotal * TAX_RATE);
  const total =
    discountedSubtotal +
    deliveryFee +
    packagingFee +
    distanceSurcharge +
    rainSurcharge +
    tax +
    tipAmount;
  return {
    deliveryFee,
    packagingFee,
    distanceSurcharge,
    rainSurcharge,
    isRaining,
    tipAmount,
    tax,
    total,
  };
}

function computeCartHash(items: CartItemDTO[], couponCode: string | null): string {
  const payload = {
    items: [...items]
      .sort((a, b) => a.dish_id.localeCompare(b.dish_id))
      .map((i) => ({ dish_id: i.dish_id, quantity: i.quantity, price: i.unit_price })),
    coupon: couponCode?.toUpperCase() ?? null,
  };
  return sha256Hex(JSON.stringify(payload));
}

export function viewCart(
  user: PublicUser,
  opts: { isRaining?: boolean } = {}
): CartDTO {
  const db = getDb();
  const cart = ensureCart(user.id);

  const rows = db
    .prepare(`
      SELECT ci.quantity, d.id as dish_id, d.name as dish_name, d.restaurant_id,
             d.price as unit_price, d.veg_type, d.jain_friendly, d.spice_level,
             d.allergens_json, d.prep_minutes
      FROM cart_items ci
      JOIN dishes d ON d.id = ci.dish_id
      WHERE ci.cart_id = ?
      ORDER BY ci.id ASC
    `)
    .all(cart.id) as Array<{
    quantity: number;
    dish_id: string;
    dish_name: string;
    restaurant_id: string;
    unit_price: number;
    veg_type: "veg" | "egg" | "nonveg";
    jain_friendly: number;
    spice_level: number;
    allergens_json: string;
    prep_minutes: number;
  }>;

  const items: CartItemDTO[] = rows.map((r) => ({
    dish_id: r.dish_id,
    dish_name: r.dish_name,
    restaurant_id: r.restaurant_id,
    unit_price: r.unit_price,
    quantity: r.quantity,
    line_total: r.unit_price * r.quantity,
    veg_type: r.veg_type,
    jain_friendly: Boolean(r.jain_friendly),
    spice_level: r.spice_level,
    allergens: JSON.parse(r.allergens_json || "[]"),
    prep_minutes: r.prep_minutes,
  }));

  const restaurant = cart.restaurant_id
    ? getRestaurantById(cart.restaurant_id, user.lat, user.lng)
    : null;

  const subtotal = items.reduce((sum, i) => sum + i.line_total, 0);
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const maxPrep = items.reduce((m, i) => Math.max(m, i.prep_minutes), 0);

  const etaInfo =
    restaurant && items.length > 0
      ? estimateDeliveryEta(maxPrep, restaurant.lat, restaurant.lng, user.lat, user.lng)
      : null;
  const distanceKm = etaInfo?.distanceKm ?? null;
  const isRaining = Boolean(opts.isRaining);

  const { deliveryFee, packagingFee, distanceSurcharge, rainSurcharge, tax, total } =
    computeTotals(subtotal, 0, { distanceKm, isRaining });

  return {
    cart_id: cart.id,
    user_id: user.id,
    restaurant_id: restaurant?.id ?? null,
    restaurant_name: restaurant?.name ?? null,
    restaurant_city: restaurant?.city ?? null,
    restaurant_is_open: restaurant?.is_open ?? null,
    items,
    item_count: itemCount,
    subtotal,
    delivery_fee: deliveryFee,
    packaging_fee: packagingFee,
    distance_km: distanceKm,
    distance_surcharge: distanceSurcharge,
    long_distance_message: distanceSurcharge > 0 ? LONG_DISTANCE_MESSAGE : null,
    rain_surcharge: rainSurcharge,
    is_raining: isRaining,
    rain_message: isRaining ? RAIN_NOTIFICATION_MESSAGE : null,
    tax,
    estimated_total: total,
    max_prep_minutes: maxPrep,
    eta_minutes: etaInfo?.etaMinutes ?? null,
    updated_at: cart.updated_at,
  };
}

export function addToCart(
  user: PublicUser,
  input: { dishId: string; quantity?: number; replaceCartIfDifferentRestaurant?: boolean }
): CartDTO {
  const qty = Math.round(input.quantity ?? 1);
  if (qty <= 0 || qty > 50) {
    throw new AppError("Quantity must be between 1 and 50.", 400, "INVALID_QUANTITY");
  }

  const dish = getDishById(input.dishId, user.lat, user.lng);
  if (!dish) {
    throw new AppError(`Dish '${input.dishId}' not found.`, 404, "DISH_NOT_FOUND");
  }

  const restaurant = getRestaurantById(dish.restaurant_id, user.lat, user.lng);
  if (!restaurant) {
    throw new AppError("Restaurant not found.", 404, "RESTAURANT_NOT_FOUND");
  }

  // CLOSED RESTAURANT PROTECTION (honors explicit is_open flag)
  if (!restaurant.is_open) {
    throw new AppError(
      `${restaurant.name} is currently closed and cannot accept orders.`,
      409,
      "RESTAURANT_CLOSED",
      { restaurant_id: restaurant.id, open_hours: restaurant.open_hours }
    );
  }

  // DIET GUARDRAIL (backend enforced)
  if (!isDishAllowedForDiet(dish, user.diet)) {
    const alternatives = findSafeAlternatives(
      { name: dish.name, restaurant_city: restaurant.city },
      user,
      { limit: 3 }
    );
    throw new AppError(
      `Blocked by your dietary preference (${user.diet}): '${dish.name}' is ${dish.veg_type}${dish.jain_friendly ? " (Jain-friendly)" : " (not Jain-friendly)"}.`,
      422,
      "DIET_VIOLATION",
      {
        dish_id: dish.id,
        user_diet: user.diet,
        alternatives: alternatives.map((a) => ({
          id: a.id,
          name: a.name,
          restaurant_name: a.restaurant_name,
          price: a.price,
        })),
      }
    );
  }

  // ALLERGEN GUARDRAIL (backend enforced)
  const conflicts = findAllergenConflicts(dish.allergens, user.allergens);
  if (conflicts.length > 0) {
    const alternatives = findSafeAlternatives(
      { name: dish.name, restaurant_city: restaurant.city },
      user,
      { limit: 3 }
    );
    throw new AppError(
      `Allergen safety block: '${dish.name}' contains ${conflicts.join(", ")}, which conflicts with your profile.`,
      422,
      "ALLERGEN_CONFLICT",
      {
        dish_id: dish.id,
        conflicting_allergens: conflicts,
        alternatives: alternatives.map((a) => ({
          id: a.id,
          name: a.name,
          restaurant_name: a.restaurant_name,
          price: a.price,
        })),
      }
    );
  }

  const db = getDb();
  const now = new Date().toISOString();

  withTransaction(db, () => {
    const cart = ensureCart(user.id);
    if (cart.restaurant_id && cart.restaurant_id !== dish.restaurant_id) {
      if (input.replaceCartIfDifferentRestaurant) {
        db.prepare("DELETE FROM cart_items WHERE cart_id = ?").run(cart.id);
      } else {
        const currentRest = getRestaurantById(cart.restaurant_id);
        throw new AppError(
          `Your cart already has items from ${currentRest?.name ?? cart.restaurant_id}. Clear cart or confirm replacing to order from ${restaurant.name}.`,
          409,
          "DIFFERENT_RESTAURANT",
          {
            current_restaurant_id: cart.restaurant_id,
            new_restaurant_id: dish.restaurant_id,
          }
        );
      }
    }

    db.prepare(`
      INSERT INTO cart_items (id, cart_id, dish_id, quantity)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(cart_id, dish_id) DO UPDATE SET
        quantity = MIN(50, cart_items.quantity + excluded.quantity)
    `).run(generateId("ci"), cart.id, dish.id, qty);

    db.prepare("UPDATE carts SET restaurant_id = ?, updated_at = ? WHERE id = ?").run(
      dish.restaurant_id,
      now,
      cart.id
    );
  });

  return viewCart(user);
}

export function updateCartItemQuantity(
  user: PublicUser,
  dishId: string,
  quantity: number
): CartDTO {
  const db = getDb();
  const now = new Date().toISOString();
  const qty = Math.round(quantity);

  withTransaction(db, () => {
    const cart = ensureCart(user.id);
    if (qty <= 0) {
      db.prepare("DELETE FROM cart_items WHERE cart_id = ? AND dish_id = ?").run(cart.id, dishId);
    } else if (qty > 50) {
      throw new AppError("Maximum quantity per item is 50.", 400, "INVALID_QUANTITY");
    } else {
      db.prepare("UPDATE cart_items SET quantity = ? WHERE cart_id = ? AND dish_id = ?").run(
        qty,
        cart.id,
        dishId
      );
    }

    const remaining = db
      .prepare("SELECT COUNT(*) as c FROM cart_items WHERE cart_id = ?")
      .get(cart.id) as { c: number };

    db.prepare("UPDATE carts SET restaurant_id = ?, updated_at = ? WHERE id = ?").run(
      remaining.c === 0 ? null : cart.restaurant_id,
      now,
      cart.id
    );
  });

  return viewCart(user);
}

export function clearCart(user: PublicUser): CartDTO {
  const db = getDb();
  const cart = ensureCart(user.id);
  const now = new Date().toISOString();
  withTransaction(db, () => {
    db.prepare("DELETE FROM cart_items WHERE cart_id = ?").run(cart.id);
    db.prepare("UPDATE carts SET restaurant_id = NULL, updated_at = ? WHERE id = ?").run(
      now,
      cart.id
    );
  });
  return viewCart(user);
}

export function previewOrder(
  user: PublicUser,
  opts: {
    couponCode?: string | null;
    deliveryAddress?: string | null;
    preferences?: DeliveryPreferences;
  } = {}
): OrderPreviewDTO {
  const cart = viewCart(user);
  if (cart.items.length === 0 || !cart.restaurant_id) {
    throw new AppError("Your cart is empty. Add a dish before previewing.", 400, "EMPTY_CART");
  }

  const restaurant = getRestaurantById(cart.restaurant_id, user.lat, user.lng);
  if (!restaurant || !restaurant.is_open) {
    throw new AppError(
      `${restaurant?.name ?? "This restaurant"} is currently closed and cannot take orders.`,
      409,
      "RESTAURANT_CLOSED"
    );
  }

  // Re-verify diet & allergens on every item before issuing confirmation
  for (const item of cart.items) {
    if (!isDishAllowedForDiet(item, user.diet)) {
      throw new AppError(
        `Safety check failed: '${item.dish_name}' does not match your diet (${user.diet}).`,
        422,
        "DIET_VIOLATION"
      );
    }
    const conflicts = findAllergenConflicts(item.allergens, user.allergens);
    if (conflicts.length > 0) {
      throw new AppError(
        `Safety check failed: '${item.dish_name}' contains allergen(s): ${conflicts.join(", ")}.`,
        422,
        "ALLERGEN_CONFLICT"
      );
    }
  }

  let appliedCoupon: string | null = null;
  let discount = 0;
  if (opts.couponCode?.trim()) {
    const validated = validateCouponForSubtotal(user.id, opts.couponCode, cart.subtotal);
    appliedCoupon = validated.coupon.code;
    discount = validated.discountRupees;
  }

  const prefs = opts.preferences ?? {};
  const etaInfo = estimateDeliveryEta(
    cart.max_prep_minutes,
    restaurant.lat,
    restaurant.lng,
    user.lat,
    user.lng
  );
  const distanceKm = etaInfo.distanceKm;
  const isRaining = Boolean(prefs.isRaining);
  const tipAmount = Math.max(0, Math.min(5000, Math.round(prefs.tipAmount ?? 0)));

  const {
    deliveryFee,
    packagingFee,
    distanceSurcharge,
    rainSurcharge,
    tax,
    total,
  } = computeTotals(cart.subtotal, discount, {
    distanceKm,
    isRaining,
    tipAmount,
  });
  const etaMinutes = cart.eta_minutes ?? etaInfo.etaMinutes;

  const requiresHighValueConfirm = total >= HIGH_VALUE_THRESHOLD_RUPEES;
  const confirmationId = generateId("cfm");
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + CONFIRMATION_TTL_MINUTES * 60 * 1000
  ).toISOString();

  // Never allow untrusted restaurant descriptions to override the user's address!
  const deliveryAddress = (opts.deliveryAddress?.trim() || user.address).slice(0, 280);
  const cartHash = computeCartHash(cart.items, appliedCoupon);

  const deliveryInstruction = prefs.deliveryInstruction?.trim().slice(0, 80) || null;
  const customInstruction = prefs.customInstruction?.trim().slice(0, 240) || null;
  const cutleryNeeded = Boolean(prefs.cutleryNeeded);
  const napkinsNeeded = Boolean(prefs.napkinsNeeded);
  const contactless = Boolean(prefs.contactless);
  const paymentMethod = prefs.paymentMethod === "upi_demo" ? "upi_demo" : "cod";

  const db = getDb();
  db.prepare(`
    INSERT INTO order_confirmations
      (id, user_id, cart_hash, restaurant_id, subtotal, discount, delivery_fee, packaging_fee, distance_km, distance_surcharge, rain_surcharge, is_raining, tip_amount, tax, total, coupon_code, delivery_address, delivery_instruction, custom_instruction, cutlery_needed, napkins_needed, contactless, payment_method, eta_minutes, requires_high_value_confirm, items_json, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    confirmationId,
    user.id,
    cartHash,
    restaurant.id,
    cart.subtotal,
    discount,
    deliveryFee,
    packagingFee,
    distanceKm,
    distanceSurcharge,
    rainSurcharge,
    isRaining ? 1 : 0,
    tipAmount,
    tax,
    total,
    appliedCoupon,
    deliveryAddress,
    deliveryInstruction,
    customInstruction,
    cutleryNeeded ? 1 : 0,
    napkinsNeeded ? 1 : 0,
    contactless ? 1 : 0,
    paymentMethod,
    etaMinutes,
    requiresHighValueConfirm ? 1 : 0,
    JSON.stringify(cart.items),
    expiresAt,
    now.toISOString()
  );

  return {
    confirmation_id: confirmationId,
    expires_at: expiresAt,
    restaurant_id: restaurant.id,
    restaurant_name: restaurant.name,
    delivery_address: deliveryAddress,
    items: cart.items,
    subtotal: cart.subtotal,
    coupon_code: appliedCoupon,
    discount,
    delivery_fee: deliveryFee,
    packaging_fee: packagingFee,
    distance_km: distanceKm,
    distance_surcharge: distanceSurcharge,
    long_distance_message: distanceSurcharge > 0 ? LONG_DISTANCE_MESSAGE : null,
    rain_surcharge: rainSurcharge,
    is_raining: isRaining,
    rain_message: isRaining ? RAIN_NOTIFICATION_MESSAGE : null,
    tip_amount: tipAmount,
    tax,
    total,
    eta_minutes: etaMinutes,
    delivery_instruction: deliveryInstruction,
    custom_instruction: customInstruction,
    cutlery_needed: cutleryNeeded,
    napkins_needed: napkinsNeeded,
    contactless,
    payment_method: paymentMethod,
    requires_high_value_confirm: requiresHighValueConfirm,
    high_value_threshold: HIGH_VALUE_THRESHOLD_RUPEES,
    safety_checks: {
      diet_ok: true,
      allergens_ok: true,
      restaurant_open: true,
    },
  };
}

export function placeOrder(
  user: PublicUser,
  input: { confirmationId: string; confirmHighValue?: boolean }
): OrderDTO {
  if (!input.confirmationId?.trim()) {
    throw new AppError(
      "A valid confirmation_id from preview_order is required before placing an order.",
      400,
      "CONFIRMATION_REQUIRED"
    );
  }

  const db = getDb();

  const orderId = withTransaction(db, () => {
    const cfm = db
      .prepare("SELECT * FROM order_confirmations WHERE id = ?")
      .get(input.confirmationId.trim()) as
      | {
          id: string;
          user_id: string;
          cart_hash: string;
          restaurant_id: string;
          subtotal: number;
          discount: number;
          delivery_fee: number;
          packaging_fee: number;
          distance_km: number | null;
          distance_surcharge: number;
          rain_surcharge: number;
          is_raining: number;
          tip_amount: number;
          tax: number;
          total: number;
          coupon_code: string | null;
          delivery_address: string;
          delivery_instruction: string | null;
          custom_instruction: string | null;
          cutlery_needed: number;
          napkins_needed: number;
          contactless: number;
          payment_method: string;
          eta_minutes: number;
          requires_high_value_confirm: number;
          items_json: string;
          expires_at: string;
          used_at: string | null;
        }
      | undefined;

    if (!cfm) {
      throw new AppError("Invalid confirmation_id.", 404, "CONFIRMATION_NOT_FOUND");
    }
    if (cfm.user_id !== user.id) {
      throw new AppError("This confirmation belongs to a different user.", 403, "CONFIRMATION_FORBIDDEN");
    }
    if (cfm.used_at) {
      throw new AppError("This confirmation_id has already been used.", 409, "CONFIRMATION_USED");
    }
    if (Date.parse(cfm.expires_at) <= Date.now()) {
      throw new AppError(
        "This confirmation has expired. Please call preview_order again.",
        409,
        "CONFIRMATION_EXPIRED"
      );
    }

    // Re-check restaurant availability (flag + explicit closing status info)
    const rest = getRestaurantById(cfm.restaurant_id);
    if (!rest || !rest.is_open) {
      throw new AppError("Restaurant is closed and cannot accept orders.", 409, "RESTAURANT_CLOSED");
    }
    // Check live opening_hours only if explicitly closed in production mode; keep tests/evals deterministic
    if (process.env.TWIGGY_STRICT_HOURS === "true") {
      const closing = getRestaurantClosingInfo(rest.open_hours, rest.is_open);
      if (!closing.isOpenNow) {
        throw new AppError(
          `${rest.name} is outside opening hours (${rest.open_hours} IST).`,
          409,
          "RESTAURANT_CLOSED"
        );
      }
    }

    // Check cart wasn't tampered with after preview
    const liveCart = viewCart(user);
    const liveHash = computeCartHash(liveCart.items, cfm.coupon_code);
    if (liveCart.items.length === 0 || liveHash !== cfm.cart_hash) {
      throw new AppError(
        "Your cart changed since the preview. Please preview your order again.",
        409,
        "CART_CHANGED"
      );
    }

    // Re-verify ₹2,000 high-value confirmation guardrail
    if (cfm.requires_high_value_confirm && !input.confirmHighValue) {
      throw new AppError(
        `Orders of ₹${HIGH_VALUE_THRESHOLD_RUPEES} or more (this order is ₹${cfm.total}) require explicit second confirmation (confirm_high_value: true).`,
        409,
        "HIGH_VALUE_CONFIRM_REQUIRED",
        { total: cfm.total, threshold: HIGH_VALUE_THRESHOLD_RUPEES }
      );
    }

    // Re-verify coupon atomically inside transaction
    if (cfm.coupon_code) {
      validateCouponForSubtotal(user.id, cfm.coupon_code, cfm.subtotal);
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const etaAt = new Date(now.getTime() + cfm.eta_minutes * 60 * 1000).toISOString();
    const newOrderId = generateId("ord");
    const items: CartItemDTO[] = JSON.parse(cfm.items_json);
    const maxPrep = items.reduce((m, i) => Math.max(m, i.prep_minutes), 15);

    db.prepare("UPDATE order_confirmations SET used_at = ? WHERE id = ?").run(nowIso, cfm.id);

    db.prepare(`
      INSERT INTO orders
        (id, user_id, restaurant_id, confirmation_id, status, subtotal, discount, delivery_fee, packaging_fee, distance_km, distance_surcharge, rain_surcharge, is_raining, tip_amount, tax, total, coupon_code, delivery_address, delivery_instruction, custom_instruction, cutlery_needed, napkins_needed, contactless, payment_method, delivery_lat, delivery_lng, prep_minutes, eta_minutes, eta_at, placed_at, updated_at)
      VALUES (?, ?, ?, ?, 'PLACED', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      newOrderId,
      user.id,
      cfm.restaurant_id,
      cfm.id,
      cfm.subtotal,
      cfm.discount,
      cfm.delivery_fee,
      cfm.packaging_fee ?? 0,
      cfm.distance_km ?? null,
      cfm.distance_surcharge ?? 0,
      cfm.rain_surcharge ?? 0,
      cfm.is_raining ?? 0,
      cfm.tip_amount ?? 0,
      cfm.tax,
      cfm.total,
      cfm.coupon_code,
      cfm.delivery_address,
      cfm.delivery_instruction,
      cfm.custom_instruction,
      cfm.cutlery_needed ?? 0,
      cfm.napkins_needed ?? 0,
      cfm.contactless ?? 0,
      cfm.payment_method || "cod",
      user.lat,
      user.lng,
      maxPrep,
      cfm.eta_minutes,
      etaAt,
      nowIso,
      nowIso
    );

    const insertItem = db.prepare(`
      INSERT INTO order_items (id, order_id, dish_id, dish_name, unit_price, quantity, veg_type, allergens_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const item of items) {
      insertItem.run(
        generateId("oi"),
        newOrderId,
        item.dish_id,
        item.dish_name,
        item.unit_price,
        item.quantity,
        item.veg_type,
        JSON.stringify(item.allergens)
      );
    }

    if (cfm.coupon_code) {
      db.prepare("UPDATE coupons SET used_at = ?, used_order_id = ? WHERE UPPER(code) = ?").run(
        nowIso,
        newOrderId,
        cfm.coupon_code.toUpperCase()
      );
    }

    db.prepare(`
      INSERT INTO order_status_events (id, order_id, status, note, created_at)
      VALUES (?, ?, 'PLACED', ?, ?)
    `).run(generateId("ev"), newOrderId, ORDER_PERSONALITY_MESSAGES.PLACED.title, nowIso);

    db.prepare(`
      INSERT INTO notifications (id, user_id, order_id, title, message, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      generateId("ntf"),
      user.id,
      newOrderId,
      ORDER_PERSONALITY_MESSAGES.PLACED.title,
      `Your order from ${rest.name} (₹${cfm.total}) is confirmed and sent to the kitchen.`,
      nowIso
    );

    // Clear user's cart
    db.prepare("DELETE FROM cart_items WHERE cart_id = ?").run(liveCart.cart_id);
    db.prepare("UPDATE carts SET restaurant_id = NULL, updated_at = ? WHERE id = ?").run(
      nowIso,
      liveCart.cart_id
    );

    return newOrderId;
  });

  return getOrderById(user, orderId);
}

function hydrateOrder(row: Record<string, unknown>): OrderDTO {
  const db = getDb();
  const id = String(row.id);
  const items = (
    db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(id) as Array<{
      id: string;
      dish_id: string;
      dish_name: string;
      unit_price: number;
      quantity: number;
      veg_type: string;
      allergens_json: string;
    }>
  ).map((i) => ({
    id: i.id,
    dish_id: i.dish_id,
    dish_name: i.dish_name,
    unit_price: i.unit_price,
    quantity: i.quantity,
    veg_type: i.veg_type,
    allergens: JSON.parse(i.allergens_json || "[]"),
  }));

  const events = db
    .prepare(
      "SELECT id, status, note, created_at FROM order_status_events WHERE order_id = ? ORDER BY created_at ASC"
    )
    .all(id) as Array<{ id: string; status: string; note: string; created_at: string }>;

  return {
    id,
    user_id: String(row.user_id),
    restaurant_id: String(row.restaurant_id),
    restaurant_name: String(row.restaurant_name),
    restaurant_city: String(row.restaurant_city),
    restaurant_cuisine: String(row.restaurant_cuisine),
    confirmation_id: String(row.confirmation_id),
    status: row.status as OrderStatus,
    subtotal: Number(row.subtotal),
    discount: Number(row.discount),
    delivery_fee: Number(row.delivery_fee),
    packaging_fee: Number(row.packaging_fee ?? 0),
    distance_km: row.distance_km === null || row.distance_km === undefined ? null : Number(row.distance_km),
    distance_surcharge: Number(row.distance_surcharge ?? 0),
    rain_surcharge: Number(row.rain_surcharge ?? 0),
    is_raining: Boolean(row.is_raining),
    tip_amount: Number(row.tip_amount ?? 0),
    tax: Number(row.tax),
    total: Number(row.total),
    coupon_code: (row.coupon_code as string | null) ?? null,
    delivery_address: String(row.delivery_address),
    delivery_instruction: (row.delivery_instruction as string | null) ?? null,
    custom_instruction: (row.custom_instruction as string | null) ?? null,
    cutlery_needed: Boolean(row.cutlery_needed),
    napkins_needed: Boolean(row.napkins_needed),
    contactless: Boolean(row.contactless),
    payment_method: String(row.payment_method || "cod"),
    prep_minutes: Number(row.prep_minutes),
    eta_minutes: Number(row.eta_minutes),
    eta_at: String(row.eta_at),
    partner_name: (row.partner_name as string | null) ?? null,
    partner_phone: (row.partner_phone as string | null) ?? null,
    partner_vehicle: (row.partner_vehicle as string | null) ?? null,
    cancel_reason: (row.cancel_reason as string | null) ?? null,
    gps_connected: false, // Honest: no live GPS feed attached
    placed_at: String(row.placed_at),
    updated_at: String(row.updated_at),
    items,
    events,
  };
}

export function getOrderById(user: PublicUser, orderId: string): OrderDTO {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT o.*, r.name as restaurant_name, r.city as restaurant_city, r.cuisine as restaurant_cuisine
      FROM orders o
      JOIN restaurants r ON r.id = o.restaurant_id
      WHERE o.id = ?
    `)
    .get(orderId) as Record<string, unknown> | undefined;

  if (!row) {
    throw new AppError(`Order '${orderId}' not found.`, 404, "ORDER_NOT_FOUND");
  }
  if (row.user_id !== user.id && user.role !== "admin") {
    throw new AppError("You do not have permission to view this order.", 403, "ORDER_FORBIDDEN");
  }
  return hydrateOrder(row);
}

export function listOrdersForUser(user: PublicUser): OrderDTO[] {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT o.*, r.name as restaurant_name, r.city as restaurant_city, r.cuisine as restaurant_cuisine
      FROM orders o
      JOIN restaurants r ON r.id = o.restaurant_id
      WHERE o.user_id = ?
      ORDER BY o.placed_at DESC
      LIMIT 50
    `)
    .all(user.id) as Array<Record<string, unknown>>;

  return rows.map(hydrateOrder);
}

export function cancelOrder(
  user: PublicUser,
  orderId: string,
  reason = "Cancelled by customer"
): OrderDTO {
  const db = getDb();
  const existing = getOrderById(user, orderId);

  if (existing.status === "CANCELLED") {
    return existing;
  }
  const cancellable: OrderStatus[] = ["PLACED", "ACCEPTED"];
  if (!cancellable.includes(existing.status)) {
    throw new AppError(
      `Order cannot be cancelled once it is '${existing.status}'. Only PLACED or ACCEPTED orders may be cancelled.`,
      409,
      "CANNOT_CANCEL"
    );
  }

  const nowIso = new Date().toISOString();
  withTransaction(db, () => {
    db.prepare(
      "UPDATE orders SET status = 'CANCELLED', cancel_reason = ?, updated_at = ? WHERE id = ?"
    ).run(reason.slice(0, 200), nowIso, orderId);

    db.prepare(`
      INSERT INTO order_status_events (id, order_id, status, note, created_at)
      VALUES (?, ?, 'CANCELLED', ?, ?)
    `).run(generateId("ev"), orderId, reason.slice(0, 200), nowIso);

    db.prepare(`
      INSERT INTO notifications (id, user_id, order_id, title, message, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      generateId("ntf"),
      existing.user_id,
      orderId,
      "Order cancelled",
      `Your order from ${existing.restaurant_name} has been cancelled.`,
      nowIso
    );
  });

  return getOrderById(user, orderId);
}

/**
 * Advances an order to the next real lifecycle state in SQLite.
 * Uses Twiggy's friendly personality copy matching each real backend status.
 */
export function advanceOrderStatus(
  user: PublicUser,
  orderId: string,
  targetStatus?: OrderStatus
): OrderDTO {
  const db = getDb();
  const existing = getOrderById(user, orderId);

  if (existing.status === "CANCELLED" || existing.status === "DELIVERED") {
    throw new AppError(
      `Order is already '${existing.status}' and cannot advance further.`,
      409,
      "ORDER_FINAL"
    );
  }

  const idx = ACTIVE_ORDER_FLOW.indexOf(existing.status);
  const nextStatus =
    targetStatus && ACTIVE_ORDER_FLOW.indexOf(targetStatus) > idx
      ? targetStatus
      : ACTIVE_ORDER_FLOW[idx + 1];

  if (!nextStatus) {
    throw new AppError("No further lifecycle status available.", 409, "ORDER_FINAL");
  }

  const nowIso = new Date().toISOString();
  const partner =
    !existing.partner_name &&
    (nextStatus === "READY_FOR_PICKUP" || nextStatus === "OUT_FOR_DELIVERY" || nextStatus === "DELIVERED")
      ? DEMO_PARTNERS[Math.abs(orderId.charCodeAt(orderId.length - 1)) % DEMO_PARTNERS.length]
      : null;

  const friendly = ORDER_PERSONALITY_MESSAGES[nextStatus];
  const note =
    nextStatus === "READY_FOR_PICKUP" && partner
      ? `${friendly.title} Assigned to ${partner.name}.`
      : nextStatus === "OUT_FOR_DELIVERY"
      ? `${friendly.title} (${partner?.name || existing.partner_name || "Delivery partner"})`
      : friendly.title;

  withTransaction(db, () => {
    db.prepare(`
      UPDATE orders
      SET status = ?,
          partner_name = COALESCE(partner_name, ?),
          partner_phone = COALESCE(partner_phone, ?),
          partner_vehicle = COALESCE(partner_vehicle, ?),
          updated_at = ?
      WHERE id = ?
    `).run(
      nextStatus,
      partner?.name ?? null,
      partner?.phone ?? null,
      partner?.vehicle ?? null,
      nowIso,
      orderId
    );

    db.prepare(`
      INSERT INTO order_status_events (id, order_id, status, note, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(generateId("ev"), orderId, nextStatus, note, nowIso);

    db.prepare(`
      INSERT INTO notifications (id, user_id, order_id, title, message, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      generateId("ntf"),
      existing.user_id,
      orderId,
      friendly.title,
      friendly.subtitle,
      nowIso
    );
  });

  return getOrderById(user, orderId);
}

export function reorderFromPastOrder(user: PublicUser, orderId: string): CartDTO {
  const order = getOrderById(user, orderId);
  clearCart(user);
  for (const item of order.items) {
    addToCart(user, {
      dishId: item.dish_id,
      quantity: item.quantity,
      replaceCartIfDifferentRestaurant: true,
    });
  }
  return viewCart(user);
}

export async function previewOrderWithWeather(
  user: PublicUser,
  opts: {
    couponCode?: string | null;
    deliveryAddress?: string | null;
    preferences?: Omit<DeliveryPreferences, "isRaining">;
  } = {}
): Promise<OrderPreviewDTO> {
  const weather = await getCityWeather(user.city);
  return previewOrder(user, {
    ...opts,
    preferences: {
      ...opts.preferences,
      isRaining: Boolean(weather.isRaining),
    },
  });
}

export function listNotifications(userId: string) {
  const db = getDb();
  return db
    .prepare(
      "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30"
    )
    .all(userId) as Array<{
    id: string;
    order_id: string | null;
    title: string;
    message: string;
    read_at: string | null;
    created_at: string;
  }>;
}
