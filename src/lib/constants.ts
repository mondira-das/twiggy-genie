export const CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Pune",
  "Chennai",
] as const;

export type City = (typeof CITIES)[number];

export const CITY_COORDS: Record<City, { lat: number; lng: number }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Pune: { lat: 18.5204, lng: 73.8567 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
};

export const CUISINES = [
  "South Indian",
  "North Indian",
  "Biryani",
  "Chinese",
  "Street Food",
  "Healthy",
  "Desserts",
  "Seafood",
] as const;

export const DIETS = ["veg", "egg", "nonveg", "jain"] as const;
export type Diet = (typeof DIETS)[number];

export const VEG_TYPES = ["veg", "egg", "nonveg"] as const;
export type VegType = (typeof VEG_TYPES)[number];

export const ALLERGENS = [
  "dairy",
  "egg",
  "gluten",
  "peanut",
  "shellfish",
  "soy",
  "tree_nut",
] as const;
export type Allergen = (typeof ALLERGENS)[number];

export const ALLERGEN_LABELS: Record<Allergen, string> = {
  dairy: "Dairy",
  egg: "Egg",
  gluten: "Gluten",
  peanut: "Peanuts",
  shellfish: "Shellfish",
  soy: "Soy",
  tree_nut: "Tree Nuts",
};

export const ORDER_STATUSES = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ACTIVE_ORDER_FLOW: OrderStatus[] = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

export const HIGH_VALUE_THRESHOLD_RUPEES = 2000;
export const CONFIRMATION_TTL_MINUTES = 5;
export const PLAY_AND_WIN_COUPON_TTL_MINUTES = 120; // Exactly 2 hours
export const PLAY_AND_WIN_TIMEZONE = "Asia/Kolkata";

export const REVIEW_COIN_REWARDS = {
  VERIFIED_TEXT: 15,
  PHOTO_BONUS: 10,
  VIDEO_BONUS: 20,
} as const;

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_VIDEO_BYTES = 20 * 1024 * 1024; // 20 MB

export const LOADING_MESSAGES = [
  "Hey there! Your meal is on its way to your screen.",
  "Finding something delicious for you...",
  "Just a moment, something tasty is loading!",
  "Getting your food journey ready...",
];

export const DELIVERY_FEE_RUPEES = 39;
export const FREE_DELIVERY_THRESHOLD = 499;
export const PACKAGING_FEE_RUPEES = 0; // Configurable: 0 when restaurant packaging fee is not applicable
export const TAX_RATE = 0.05; // 5% GST on food

// Approved configurable surcharges & dataset cap
export const MAX_SEEDED_DISHES_PER_RESTAURANT = 10; // 120 restaurants × 10 = 1,200 dishes
export const LONG_DISTANCE_KM_THRESHOLD = 13;
export const LONG_DISTANCE_SURCHARGE_RUPEES = 20;
export const RAIN_SURCHARGE_RUPEES = 20;
export const LONG_DISTANCE_MESSAGE =
  "Your dish is coming from farther away (over 13 km), so an additional delivery charge has been applied.";
export const RAIN_NOTIFICATION_MESSAGE =
  "It's raining in your area! Your delivery may take a little longer. Please stay safe. ☔";
export const TIP_PRESETS = [10, 15, 20] as const;

export const DELIVERY_INSTRUCTIONS = [
  "Leave at the door",
  "Hand it to me",
  "Leave it with the security guard",
  "Call when arriving",
  "Other",
] as const;
export type DeliveryInstruction = (typeof DELIVERY_INSTRUCTIONS)[number];

export const PAYMENT_METHODS = [
  { id: "cod", label: "Cash on Delivery", note: "Pay at your doorstep when food arrives" },
  { id: "upi_demo", label: "UPI (Demo / Pay later)", note: "Simulated payment for competition demo — no real charge" },
] as const;

export const ORDER_PERSONALITY_MESSAGES: Record<OrderStatus, { title: string; subtitle: string }> = {
  PLACED: {
    title: "Yay! Your order is confirmed! ❤️",
    subtitle: "Thank you for ordering with Twiggy. We're getting your delicious food ready!",
  },
  ACCEPTED: {
    title: "The kitchen just said yes! 🍳",
    subtitle: "The restaurant accepted your order and is warming up the pans.",
  },
  PREPARING: {
    title: "Your delicious meal is being prepared!",
    subtitle: "Fresh ingredients, careful cooking — good things are on the way.",
  },
  READY_FOR_PICKUP: {
    title: "Your food is packed and ready!",
    subtitle: "Neatly packed warm and waiting for your delivery partner.",
  },
  OUT_FOR_DELIVERY: {
    title: "Your Twiggy delivery is on its way!",
    subtitle: "Almost there! Keep an eye out near your delivery spot.",
  },
  DELIVERED: {
    title: "Your food has arrived! Enjoy every bite. ❤️",
    subtitle: "We hope this meal makes your day a little brighter.",
  },
  CANCELLED: {
    title: "Order cancelled",
    subtitle: "No worries — whenever you're hungry again, Twiggy is right here.",
  },
};

export const DEFAULT_USER_EMAIL = "maya@twiggygenie.local";

export const DEMO_PARTNERS = [
  { name: "Arjun Nair", phone: "+91 98450 21104", vehicle: "Electric Scooter • EV-204" },
  { name: "Priya Deshmukh", phone: "+91 98201 77419", vehicle: "Bike • KA-01-4421" },
  { name: "Rohan Verma", phone: "+91 98110 66230", vehicle: "Electric Scooter • DL-03-8812" },
  { name: "Karthik Rao", phone: "+91 98402 55391", vehicle: "Bike • TN-09-3310" },
];
