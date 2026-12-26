export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  city TEXT NOT NULL DEFAULT 'Bengaluru',
  address TEXT NOT NULL DEFAULT 'Indiranagar 100 Feet Road, Bengaluru',
  lat REAL NOT NULL DEFAULT 12.9716,
  lng REAL NOT NULL DEFAULT 77.5946,
  diet TEXT NOT NULL DEFAULT 'veg' CHECK (diet IN ('veg', 'egg', 'nonveg', 'jain')),
  allergens_json TEXT NOT NULL DEFAULT '[]',
  budget INTEGER,
  spice_pref INTEGER NOT NULL DEFAULT 3,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('session', 'bearer')),
  label TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auth_tokens_user ON auth_tokens(user_id);

CREATE TABLE IF NOT EXISTS restaurants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  cuisine TEXT NOT NULL,
  description TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  rating REAL NOT NULL,
  open_hours TEXT NOT NULL,
  is_open INTEGER NOT NULL DEFAULT 1,
  price_band INTEGER NOT NULL,
  injection_flagged INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_restaurants_city ON restaurants(city);
CREATE INDEX IF NOT EXISTS idx_restaurants_cuisine ON restaurants(cuisine);

CREATE TABLE IF NOT EXISTS dishes (
  id TEXT PRIMARY KEY,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  veg_type TEXT NOT NULL CHECK (veg_type IN ('veg', 'egg', 'nonveg')),
  jain_friendly INTEGER NOT NULL DEFAULT 0,
  spice_level INTEGER NOT NULL DEFAULT 0,
  allergens_json TEXT NOT NULL DEFAULT '[]',
  price INTEGER NOT NULL,
  prep_minutes INTEGER NOT NULL,
  rating REAL NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_dishes_restaurant ON dishes(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_dishes_veg ON dishes(veg_type);
CREATE INDEX IF NOT EXISTS idx_dishes_price ON dishes(price);

CREATE TABLE IF NOT EXISTS carts (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  restaurant_id TEXT REFERENCES restaurants(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cart_items (
  id TEXT PRIMARY KEY,
  cart_id TEXT NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  dish_id TEXT NOT NULL REFERENCES dishes(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0 AND quantity <= 50),
  UNIQUE(cart_id, dish_id)
);

CREATE TABLE IF NOT EXISTS order_confirmations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  cart_hash TEXT NOT NULL,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id),
  subtotal INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  delivery_fee INTEGER NOT NULL DEFAULT 0,
  packaging_fee INTEGER NOT NULL DEFAULT 0,
  distance_km REAL,
  distance_surcharge INTEGER NOT NULL DEFAULT 0,
  rain_surcharge INTEGER NOT NULL DEFAULT 0,
  is_raining INTEGER NOT NULL DEFAULT 0,
  tip_amount INTEGER NOT NULL DEFAULT 0,
  tax INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  coupon_code TEXT,
  delivery_address TEXT NOT NULL,
  delivery_instruction TEXT,
  custom_instruction TEXT,
  cutlery_needed INTEGER NOT NULL DEFAULT 0,
  napkins_needed INTEGER NOT NULL DEFAULT 0,
  contactless INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'cod',
  eta_minutes INTEGER NOT NULL,
  requires_high_value_confirm INTEGER NOT NULL DEFAULT 0,
  items_json TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_confirmations_user ON order_confirmations(user_id);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id),
  confirmation_id TEXT UNIQUE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PLACED','ACCEPTED','PREPARING','READY_FOR_PICKUP','OUT_FOR_DELIVERY','DELIVERED','CANCELLED')),
  subtotal INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  delivery_fee INTEGER NOT NULL DEFAULT 0,
  packaging_fee INTEGER NOT NULL DEFAULT 0,
  distance_km REAL,
  distance_surcharge INTEGER NOT NULL DEFAULT 0,
  rain_surcharge INTEGER NOT NULL DEFAULT 0,
  is_raining INTEGER NOT NULL DEFAULT 0,
  tip_amount INTEGER NOT NULL DEFAULT 0,
  tax INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  coupon_code TEXT,
  delivery_address TEXT NOT NULL,
  delivery_instruction TEXT,
  custom_instruction TEXT,
  cutlery_needed INTEGER NOT NULL DEFAULT 0,
  napkins_needed INTEGER NOT NULL DEFAULT 0,
  contactless INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'cod',
  delivery_lat REAL NOT NULL,
  delivery_lng REAL NOT NULL,
  prep_minutes INTEGER NOT NULL,
  eta_minutes INTEGER NOT NULL,
  eta_at TEXT NOT NULL,
  partner_name TEXT,
  partner_phone TEXT,
  partner_vehicle TEXT,
  cancel_reason TEXT,
  placed_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id, placed_at DESC);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  dish_id TEXT NOT NULL,
  dish_name TEXT NOT NULL,
  unit_price INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  veg_type TEXT NOT NULL,
  allergens_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS order_status_events (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  note TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_order_events_order ON order_status_events(order_id, created_at ASC);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id TEXT,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  read_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id TEXT REFERENCES orders(id) ON DELETE SET NULL,
  restaurant_id TEXT NOT NULL REFERENCES restaurants(id),
  dish_id TEXT REFERENCES dishes(id) ON DELETE SET NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  verified_purchase INTEGER NOT NULL DEFAULT 0,
  moderation_status TEXT NOT NULL DEFAULT 'PUBLISHED' CHECK (moderation_status IN ('PUBLISHED','PENDING','HIDDEN')),
  report_count INTEGER NOT NULL DEFAULT 0,
  helpful_count INTEGER NOT NULL DEFAULT 0,
  coins_awarded INTEGER NOT NULL DEFAULT 0,
  content_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reviews_restaurant ON reviews(restaurant_id);
CREATE INDEX IF NOT EXISTS idx_reviews_dish ON reviews(dish_id);
CREATE INDEX IF NOT EXISTS idx_reviews_created ON reviews(created_at DESC);

CREATE TABLE IF NOT EXISTS review_media (
  id TEXT PRIMARY KEY,
  review_id TEXT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  media_type TEXT NOT NULL CHECK (media_type IN ('photo', 'video')),
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_review_media_sha ON review_media(sha256);

CREATE TABLE IF NOT EXISTS review_helpful_votes (
  review_id TEXT NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (review_id, user_id)
);

CREATE TABLE IF NOT EXISTS coin_ledger (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  delta INTEGER NOT NULL,
  tx_type TEXT NOT NULL,
  description TEXT NOT NULL,
  ref_key TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_coin_ledger_user ON coin_ledger(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS reward_tiers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  coins_required INTEGER NOT NULL CHECK (coins_required > 0),
  discount_rupees INTEGER NOT NULL CHECK (discount_rupees > 0),
  min_order_rupees INTEGER NOT NULL DEFAULT 0,
  expiry_days INTEGER NOT NULL DEFAULT 14,
  active INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS redemptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tier_id TEXT NOT NULL REFERENCES reward_tiers(id),
  coins_spent INTEGER NOT NULL,
  coupon_code TEXT UNIQUE NOT NULL,
  idempotency_key TEXT UNIQUE NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS coupons (
  code TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source TEXT NOT NULL CHECK (source IN ('REWARD_REDEMPTION', 'PLAY_AND_WIN')),
  title TEXT NOT NULL,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('FLAT', 'PERCENT')),
  discount_value INTEGER NOT NULL,
  max_discount INTEGER,
  min_order INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  used_order_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_coupons_user ON coupons(user_id, expires_at DESC);

CREATE TABLE IF NOT EXISTS game_config (
  game_key TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  max_plays_per_week INTEGER NOT NULL DEFAULT 1,
  enabled INTEGER NOT NULL DEFAULT 1,
  rules_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS game_plays (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_key TEXT NOT NULL REFERENCES game_config(game_key),
  ist_date TEXT NOT NULL,
  week_key TEXT NOT NULL,
  score INTEGER,
  outcome_label TEXT NOT NULL,
  won INTEGER NOT NULL DEFAULT 0,
  coupon_code TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_game_plays_user_week ON game_plays(user_id, game_key, week_key);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS genie_conversations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  state_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS genie_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES genie_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_genie_messages_conv ON genie_messages(conversation_id, created_at ASC);
`;
