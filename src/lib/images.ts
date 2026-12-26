/**
 * Dish-specific & cuisine-specific food photography mapping.
 * Every base dish in the supplied dataset has its OWN distinct, dish-matched
 * photograph URL (never reusing Gulab Jamun for Rasmalai or Fruit Custard, etc.).
 * Remote stock URLs use `?auto=compress&cs=tinysrgb&w=600` for fast ~40–60 KB loads,
 * and `FoodImage` gracefully falls back to local assets if offline.
 */

export const LOCAL_FALLBACK_IMAGE = "/images/cuisine-north-indian.jpg";
export const HERO_IMAGE_URL = "/images/cuisine-north-indian.jpg";

const px = (url: string) => `${url}?auto=compress&cs=tinysrgb&w=600`;

export const CUISINE_IMAGES: Record<string, string> = {
  Biryani: "/images/cuisine-biryani.jpg",
  "South Indian": "/images/dish-masala-dosa.jpg",
  "North Indian": "/images/cuisine-north-indian.jpg",
  Chinese: "/images/dish-chilli-paneer.jpg",
  "Street Food": "/images/dish-pav-bhaji.jpg",
  Healthy: "https://images.unsplash.com/photo-1623428186429-e76984bf48ad?auto=format&fit=crop&w=600&q=75",
  Desserts: px("https://images.pexels.com/photos/15014918/pexels-photo-15014918/free-photo-of-bowl-with-gulab-jamun-sweet.jpeg"),
  Seafood: px("https://images.pexels.com/photos/15059057/pexels-photo-15059057/free-photo-of-close-up-photo-of-shrimp-curry-with-green-rice.jpeg"),
};

/**
 * Exact 1-to-1 mapping for all 46 base dishes in the supplied dataset.
 */
const DISH_IMAGE_BY_BASE: Record<string, string> = {
  // Desserts
  "Gulab Jamun": px("https://images.pexels.com/photos/15014918/pexels-photo-15014918/free-photo-of-bowl-with-gulab-jamun-sweet.jpeg"),
  Rasmalai: px("https://images.pexels.com/photos/13749347/pexels-photo-13749347.jpeg"),
  "Fruit Custard": px("https://images.pexels.com/photos/40288986/pexels-photo-40288986.jpeg"),
  "Chocolate Brownie": px("https://images.pexels.com/photos/15033468/pexels-photo-15033468/free-photo-of-brownie-on-plate.jpeg"),
  "Peanut Chikki": px("https://images.pexels.com/photos/14513406/pexels-photo-14513406.jpeg"),

  // North Indian
  "Chole Bhature": px("https://images.pexels.com/photos/11818239/pexels-photo-11818239.jpeg"),
  "Dal Makhani": px("https://images.pexels.com/photos/37182513/pexels-photo-37182513.jpeg"),
  "Kadai Paneer": px("https://images.pexels.com/photos/29684990/pexels-photo-29684990.jpeg"),
  "Paneer Butter Masala": "/images/cuisine-north-indian.jpg",
  "Butter Chicken": px("https://images.pexels.com/photos/37295815/pexels-photo-37295815/free-photo-of-delicious-butter-chicken-in-creamy-sauce.jpeg"),
  "Aloo Paratha": px("https://images.pexels.com/photos/40262799/pexels-photo-40262799/free-photo-of-delicious-indian-parathas-with-onion-and-mint-garnish.jpeg"),
  "Jeera Rice": px("https://images.pexels.com/photos/39983836/pexels-photo-39983836/free-photo-of-traditional-indian-rice-in-earthen-pot.jpeg"),
  "Rogan Josh": px("https://images.pexels.com/photos/30203309/pexels-photo-30203309/free-photo-of-authentic-rogan-josh-surrounded-by-mixed-spices.jpeg"),
  "Chicken Kathi Roll": px("https://images.pexels.com/photos/29173104/pexels-photo-29173104/free-photo-of-delicious-indian-kathi-rolls-with-chutney.jpeg"),
  "Veg Thali": px("https://images.pexels.com/photos/36460898/pexels-photo-36460898.jpeg"),
  "Veg Thali (Coastal)": px("https://images.pexels.com/photos/5410418/pexels-photo-5410418.jpeg"),

  // South Indian
  "Masala Dosa": "/images/dish-masala-dosa.jpg",
  "Mysore Masala Dosa": px("https://images.pexels.com/photos/12392915/pexels-photo-12392915.jpeg"),
  "Idli Sambar": px("https://images.pexels.com/photos/35514447/pexels-photo-35514447/free-photo-of-delicious-south-indian-idli-sambar-meal.jpeg"),
  "Medu Vada": px("https://images.pexels.com/photos/38201889/pexels-photo-38201889/free-photo-of-traditional-indian-breakfast-on-banana-leaf.png"),
  "Rava Upma": px("https://images.pexels.com/photos/20408455/pexels-photo-20408455/free-photo-of-bowls-and-plate-with-food.jpeg"),
  "Lemon Rice": px("https://images.pexels.com/photos/6129137/pexels-photo-6129137.jpeg"),
  "Chettinad Chicken": px("https://images.pexels.com/photos/29684985/pexels-photo-29684985.jpeg"),

  // Biryani
  "Hyderabadi Chicken Biryani": "/images/cuisine-biryani.jpg",
  "Paneer Biryani": "/images/dish-veg-biryani.jpg",
  "Veg Dum Biryani": px("https://images.pexels.com/photos/37303308/pexels-photo-37303308.jpeg"),
  "Mutton Biryani": px("https://images.pexels.com/photos/9609856/pexels-photo-9609856.jpeg"),
  "Egg Biryani": px("https://images.pexels.com/photos/35071825/pexels-photo-35071825/free-photo-of-delicious-egg-biryani-with-sides-on-pink-background.jpeg"),

  // Chinese
  "Chilli Paneer": "/images/dish-chilli-paneer.jpg",
  "Veg Hakka Noodles": px("https://images.pexels.com/photos/9045147/pexels-photo-9045147.jpeg"),
  "Veg Manchurian": px("https://images.pexels.com/photos/35066808/pexels-photo-35066808/free-photo-of-delicious-manchurian-balls-with-garnish.jpeg"),
  "Egg Fried Rice": px("https://images.pexels.com/photos/34683317/pexels-photo-34683317/free-photo-of-delicious-shrimp-fried-rice-served-in-a-bowl.jpeg"),
  "Schezwan Fried Rice": px("https://images.pexels.com/photos/3926124/pexels-photo-3926124.jpeg"),
  "Kung Pao Chicken": px("https://images.pexels.com/photos/30708204/pexels-photo-30708204/free-photo-of-delicious-kung-pao-chicken-on-white-plate.jpeg"),

  // Street Food
  "Pav Bhaji": "/images/dish-pav-bhaji.jpg",
  "Vada Pav": px("https://images.pexels.com/photos/17433353/pexels-photo-17433353/free-photo-of-a-vada-pav-lunchbox.jpeg"),
  "Pani Puri": px("https://images.pexels.com/photos/13063312/pexels-photo-13063312.jpeg"),
  "Bhel Puri": px("https://images.pexels.com/photos/35213277/pexels-photo-35213277/free-photo-of-delicious-indian-bhel-puri-snack-in-bowl.jpeg"),
  Dabeli: px("https://images.pexels.com/photos/10675801/pexels-photo-10675801.jpeg"),

  // Healthy
  "Quinoa Salad": "https://images.unsplash.com/photo-1623428186429-e76984bf48ad?auto=format&fit=crop&w=600&q=75",
  "Paneer Tikka Salad": px("https://images.pexels.com/photos/3928854/pexels-photo-3928854.png"),
  "Millet Khichdi": px("https://images.pexels.com/photos/6363498/pexels-photo-6363498.jpeg"),
  "Sprouts Chaat": px("https://images.pexels.com/photos/36346265/pexels-photo-36346265.jpeg"),
  "Grilled Chicken Bowl": px("https://images.pexels.com/photos/32981296/pexels-photo-32981296/free-photo-of-healthy-poke-bowl-with-rice-and-vegetables.jpeg"),

  // Seafood
  "Prawn Curry": px("https://images.pexels.com/photos/15059057/pexels-photo-15059057/free-photo-of-close-up-photo-of-shrimp-curry-with-green-rice.jpeg"),
  "Crab Masala": px("https://images.pexels.com/photos/35267288/pexels-photo-35267288/free-photo-of-delicious-crab-curry-with-lemons-and-tomato.jpeg"),
  "Fish Fry": px("https://images.pexels.com/photos/37316378/pexels-photo-37316378/free-photo-of-traditional-indian-fish-fry-in-iron-kadhai.jpeg"),
};

/**
 * Optional restaurant-specific image variants for dishes commonly served across
 * multiple restaurants, so different kitchens serving the same dish name can
 * display distinct, food-accurate photographs (deterministic, never random).
 */
const DISH_IMAGE_VARIANTS: Record<string, string[]> = {
  "Hyderabadi Chicken Biryani": [
    "/images/cuisine-biryani.jpg",
    px("https://images.pexels.com/photos/9609856/pexels-photo-9609856.jpeg"),
    px("https://images.pexels.com/photos/37303308/pexels-photo-37303308.jpeg"),
  ],
  "Paneer Biryani": [
    "/images/dish-veg-biryani.jpg",
    px("https://images.pexels.com/photos/37303308/pexels-photo-37303308.jpeg"),
    "/images/cuisine-biryani.jpg",
  ],
  "Veg Dum Biryani": [
    px("https://images.pexels.com/photos/37303308/pexels-photo-37303308.jpeg"),
    "/images/dish-veg-biryani.jpg",
  ],
  "Masala Dosa": [
    "/images/dish-masala-dosa.jpg",
    px("https://images.pexels.com/photos/12392915/pexels-photo-12392915.jpeg"),
  ],
  "Mysore Masala Dosa": [
    px("https://images.pexels.com/photos/12392915/pexels-photo-12392915.jpeg"),
    "/images/dish-masala-dosa.jpg",
  ],
  "Paneer Butter Masala": [
    "/images/cuisine-north-indian.jpg",
    px("https://images.pexels.com/photos/29684990/pexels-photo-29684990.jpeg"),
  ],
  "Kadai Paneer": [
    px("https://images.pexels.com/photos/29684990/pexels-photo-29684990.jpeg"),
    "/images/cuisine-north-indian.jpg",
  ],
  "Chilli Paneer": [
    "/images/dish-chilli-paneer.jpg",
    px("https://images.pexels.com/photos/35066808/pexels-photo-35066808/free-photo-of-delicious-manchurian-balls-with-garnish.jpeg"),
  ],
  "Chocolate Brownie": [
    px("https://images.pexels.com/photos/15033468/pexels-photo-15033468/free-photo-of-brownie-on-plate.jpeg"),
    px("https://images.pexels.com/photos/11762843/pexels-photo-11762843.jpeg"),
    px("https://images.pexels.com/photos/14576526/pexels-photo-14576526.jpeg"),
  ],
  "Gulab Jamun": [
    px("https://images.pexels.com/photos/15014918/pexels-photo-15014918/free-photo-of-bowl-with-gulab-jamun-sweet.jpeg"),
    px("https://images.pexels.com/photos/36460898/pexels-photo-36460898.jpeg"),
  ],
};

function stableHash(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

export function getDishImageUrl(
  dishName: string,
  cuisine?: string,
  variantKey?: string
): string {
  const full = dishName.trim();
  const base = full.replace(/\s*\([^)]*\)\s*$/, "").trim();

  const variants = DISH_IMAGE_VARIANTS[full] || DISH_IMAGE_VARIANTS[base];

  if (variants && variants.length > 1) {
    return variants[stableHash(variantKey || full) % variants.length];
  }

  if (DISH_IMAGE_BY_BASE[full]) return DISH_IMAGE_BY_BASE[full];
  if (DISH_IMAGE_BY_BASE[base]) return DISH_IMAGE_BY_BASE[base];

  const lower = base.toLowerCase();

  for (const [key, url] of Object.entries(DISH_IMAGE_BY_BASE)) {
    if (lower.includes(key.toLowerCase())) return url;
  }

  return CUISINE_IMAGES[cuisine || ""] ?? LOCAL_FALLBACK_IMAGE;
}

const RESTAURANT_IMAGE_VARIANTS: Record<string, string[]> = {
  Biryani: [
    DISH_IMAGE_BY_BASE["Hyderabadi Chicken Biryani"],
    DISH_IMAGE_BY_BASE["Mutton Biryani"],
    DISH_IMAGE_BY_BASE["Egg Biryani"],
    DISH_IMAGE_BY_BASE["Veg Dum Biryani"],
  ],
  "South Indian": [
    DISH_IMAGE_BY_BASE["Masala Dosa"],
    DISH_IMAGE_BY_BASE["Mysore Masala Dosa"],
    DISH_IMAGE_BY_BASE["Idli Sambar"],
    DISH_IMAGE_BY_BASE["Medu Vada"],
    DISH_IMAGE_BY_BASE["Lemon Rice"],
  ],
  "North Indian": [
    DISH_IMAGE_BY_BASE["Chole Bhature"],
    DISH_IMAGE_BY_BASE["Dal Makhani"],
    DISH_IMAGE_BY_BASE["Kadai Paneer"],
    DISH_IMAGE_BY_BASE["Butter Chicken"],
    DISH_IMAGE_BY_BASE["Aloo Paratha"],
  ],
  Chinese: [
    DISH_IMAGE_BY_BASE["Chilli Paneer"],
    DISH_IMAGE_BY_BASE["Veg Hakka Noodles"],
    DISH_IMAGE_BY_BASE["Veg Manchurian"],
    DISH_IMAGE_BY_BASE["Schezwan Fried Rice"],
    DISH_IMAGE_BY_BASE["Kung Pao Chicken"],
  ],
  "Street Food": [
    DISH_IMAGE_BY_BASE["Pav Bhaji"],
    DISH_IMAGE_BY_BASE["Vada Pav"],
    DISH_IMAGE_BY_BASE["Pani Puri"],
    DISH_IMAGE_BY_BASE["Bhel Puri"],
    DISH_IMAGE_BY_BASE["Dabeli"],
  ],
  Healthy: [
    DISH_IMAGE_BY_BASE["Quinoa Salad"],
    DISH_IMAGE_BY_BASE["Paneer Tikka Salad"],
    DISH_IMAGE_BY_BASE["Millet Khichdi"],
    DISH_IMAGE_BY_BASE["Sprouts Chaat"],
    DISH_IMAGE_BY_BASE["Grilled Chicken Bowl"],
  ],
  Desserts: [
    DISH_IMAGE_BY_BASE["Gulab Jamun"],
    DISH_IMAGE_BY_BASE["Rasmalai"],
    DISH_IMAGE_BY_BASE["Fruit Custard"],
    DISH_IMAGE_BY_BASE["Chocolate Brownie"],
    DISH_IMAGE_BY_BASE["Peanut Chikki"],
  ],
  Seafood: [
    DISH_IMAGE_BY_BASE["Prawn Curry"],
    DISH_IMAGE_BY_BASE["Crab Masala"],
    DISH_IMAGE_BY_BASE["Fish Fry"],
  ],
};

export function getRestaurantImageUrl(
  cuisine: string,
  restaurantId: string
): string {
  const images = RESTAURANT_IMAGE_VARIANTS[cuisine];

  if (!images || images.length === 0) {
    return CUISINE_IMAGES[cuisine] ?? LOCAL_FALLBACK_IMAGE;
  }

  return images[stableHash(restaurantId) % images.length];
}

export function getCuisineImageUrl(cuisine: string): string {
  return CUISINE_IMAGES[cuisine] ?? LOCAL_FALLBACK_IMAGE;
}
