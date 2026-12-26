/**
 * Reference nutrition and culinary metadata for the 46 base dishes in the supplied dataset.
 *
 * HONESTY NOTICE:
 * The supplied Twiggy competition dataset does NOT include lab-tested nutrition values,
 * exact ingredient weights, or cooking methods. It ONLY provides:
 *   name, veg_type, jain_friendly, spice_level, allergens, price, prep_minutes, rating.
 *
 * Therefore:
 *   - Dataset fields (veg_type, jain_friendly, spice_level, allergens) are labeled VERIFIED.
 *   - Values below are clearly labeled ESTIMATED with source attribution and confidence level.
 *   - Any unmapped dish returns status "UNAVAILABLE" with null values (never fabricated).
 */

export type DataStatus = "VERIFIED" | "ESTIMATED" | "UNAVAILABLE";

export interface NutritionFacts {
  status: DataStatus;
  confidence: "high" | "medium" | "low" | "none";
  source: string;
  servingLabel: string | null;
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
  saturatedFatG: number | null;
  fibreG: number | null;
  sugarG: number | null;
  sodiumMg: number | null;
}

export interface DishDetailMeta {
  description: string;
  cookingMethod: string | null;
  cookingMethodStatus: DataStatus;
  ingredients: Array<{ name: string; quantity: string }>;
  ingredientsStatus: DataStatus;
  nutrition: NutritionFacts;
}

interface RefEntry {
  desc: string;
  method: string;
  serving: string;
  ingredients: Array<{ name: string; quantity: string }>;
  kcal: number;
  pro: number;
  carb: number;
  fat: number;
  sat: number;
  fib: number;
  sug: number;
  sod: number;
}

const REFERENCE_SOURCE =
  "Typical Indian portion reference estimate (IFCT-style). Not lab-tested for this restaurant.";

const REF: Record<string, RefEntry> = {
  "Aloo Paratha": {
    desc: "Whole-wheat flatbread stuffed with spiced mashed potato, cooked on a hot tawa.",
    method: "Griddle pan-fried (tawa)",
    serving: "1 stuffed paratha (~180 g)",
    ingredients: [
      { name: "Whole-wheat flour", quantity: "70 g" },
      { name: "Potato", quantity: "85 g" },
      { name: "Ghee / oil", quantity: "12 g" },
      { name: "Spices & herbs", quantity: "13 g" },
    ],
    kcal: 310, pro: 7, carb: 44, fat: 12, sat: 4.5, fib: 5, sug: 2, sod: 520,
  },
  "Bhel Puri": {
    desc: "Crisp puffed rice tossed with tangy chutneys, sev, onion, tomato, and fresh coriander.",
    method: "No-cook assembly (tossed)",
    serving: "1 bowl (~160 g)",
    ingredients: [
      { name: "Puffed rice", quantity: "45 g" },
      { name: "Boiled potato", quantity: "40 g" },
      { name: "Sev & peanuts", quantity: "25 g" },
      { name: "Chutneys & veggies", quantity: "50 g" },
    ],
    kcal: 260, pro: 6, carb: 41, fat: 8, sat: 1.5, fib: 4, sug: 8, sod: 480,
  },
  "Butter Chicken": {
    desc: "Tender tandoor-roasted chicken simmered in a velvety tomato-butter gravy with gentle warmth.",
    method: "Grilled & simmered in gravy",
    serving: "1 portion (~280 g)",
    ingredients: [
      { name: "Chicken", quantity: "140 g" },
      { name: "Tomato puree", quantity: "80 g" },
      { name: "Butter & cream", quantity: "35 g" },
      { name: "Whole spices & cashews", quantity: "25 g" },
    ],
    kcal: 490, pro: 31, carb: 16, fat: 33, sat: 15, fib: 2.5, sug: 7, sod: 760,
  },
  "Chettinad Chicken": {
    desc: "Aromatic South Indian chicken curry cooked with roasted black pepper, fennel, and curry leaves.",
    method: "Slow-simmered masala curry",
    serving: "1 portion (~260 g)",
    ingredients: [
      { name: "Chicken", quantity: "150 g" },
      { name: "Onion & tomato base", quantity: "70 g" },
      { name: "Oil & Chettinad spice blend", quantity: "40 g" },
    ],
    kcal: 380, pro: 32, carb: 11, fat: 23, sat: 5.5, fib: 2.5, sug: 3, sod: 690,
  },
  "Chicken Kathi Roll": {
    desc: "Spiced grilled chicken tucked inside a flaky paratha wrap with crisp onions and mint chutney.",
    method: "Tawa-seared wrap",
    serving: "1 roll (~220 g)",
    ingredients: [
      { name: "Wheat paratha", quantity: "85 g" },
      { name: "Spiced chicken", quantity: "95 g" },
      { name: "Onion & chutney", quantity: "40 g" },
    ],
    kcal: 430, pro: 24, carb: 39, fat: 20, sat: 5, fib: 3, sug: 3, sod: 740,
  },
  "Chilli Paneer": {
    desc: "Crispy paneer cubes tossed with bell peppers, garlic, and savoury Indo-Chinese chilli glaze.",
    method: "Shallow-fried & wok-tossed",
    serving: "1 portion (~240 g)",
    ingredients: [
      { name: "Paneer", quantity: "120 g" },
      { name: "Bell peppers & onion", quantity: "70 g" },
      { name: "Cornflour & sauce glaze", quantity: "50 g" },
    ],
    kcal: 420, pro: 19, carb: 22, fat: 28, sat: 12, fib: 2.5, sug: 6, sod: 920,
  },
  "Chocolate Brownie": {
    desc: "Rich, fudgy baked cocoa square with a delicate crackled top.",
    method: "Oven-baked",
    serving: "1 square (~95 g)",
    ingredients: [
      { name: "Dark cocoa & chocolate", quantity: "30 g" },
      { name: "Flour & sugar", quantity: "45 g" },
      { name: "Butter", quantity: "20 g" },
    ],
    kcal: 380, pro: 5, carb: 46, fat: 20, sat: 11, fib: 3, sug: 30, sod: 190,
  },
  "Chole Bhature": {
    desc: "Hearty spiced chickpea curry served alongside fluffy deep-fried leavened bread.",
    method: "Simmered curry & deep-fried bread",
    serving: "1 plate (~340 g)",
    ingredients: [
      { name: "Chickpeas (chole)", quantity: "150 g" },
      { name: "Refined flour bhature", quantity: "110 g" },
      { name: "Masala gravy & oil", quantity: "80 g" },
    ],
    kcal: 640, pro: 16, carb: 76, fat: 30, sat: 7, fib: 9, sug: 6, sod: 890,
  },
  "Crab Masala": {
    desc: "Coastal crab simmered in a rich roasted coconut, onion, and spiced tomato masala.",
    method: "Slow-simmered coastal curry",
    serving: "1 portion (~260 g)",
    ingredients: [
      { name: "Crab (shell-on portion)", quantity: "160 g" },
      { name: "Onion-tomato masala", quantity: "70 g" },
      { name: "Spices & oil", quantity: "30 g" },
    ],
    kcal: 310, pro: 25, carb: 10, fat: 19, sat: 5, fib: 2, sug: 3, sod: 780,
  },
  "Dabeli": {
    desc: "Kutchi street burger with spiced potato mash, pomegranate, peanuts, and tangy chutney in soft pav.",
    method: "Butter-toasted bun",
    serving: "1 piece (~150 g)",
    ingredients: [
      { name: "Soft pav bun", quantity: "55 g" },
      { name: "Spiced potato & dabeli masala", quantity: "65 g" },
      { name: "Sev, peanuts & chutneys", quantity: "30 g" },
    ],
    kcal: 295, pro: 6, carb: 42, fat: 11, sat: 3, fib: 3.5, sug: 9, sod: 490,
  },
  "Dal Makhani": {
    desc: "Whole black lentils simmered slowly with tomatoes, butter, and a touch of cream.",
    method: "Slow-simmered",
    serving: "1 bowl (~250 g)",
    ingredients: [
      { name: "Black urad dal & rajma", quantity: "140 g" },
      { name: "Tomato puree", quantity: "60 g" },
      { name: "Butter & cream", quantity: "30 g" },
      { name: "Spices", quantity: "20 g" },
    ],
    kcal: 350, pro: 13, carb: 34, fat: 18, sat: 9, fib: 8, sug: 4, sod: 620,
  },
  "Egg Biryani": {
    desc: "Fragrant basmati rice layered with spiced boiled eggs, saffron notes, and caramelised masala.",
    method: "Dum-steamed",
    serving: "1 bowl (~330 g)",
    ingredients: [
      { name: "Cooked basmati rice", quantity: "200 g" },
      { name: "Boiled eggs (2)", quantity: "100 g" },
      { name: "Biryani masala & oil", quantity: "30 g" },
    ],
    kcal: 510, pro: 19, carb: 64, fat: 19, sat: 5.5, fib: 3, sug: 3, sod: 760,
  },
  "Egg Fried Rice": {
    desc: "Wok-tossed long-grain rice with scrambled egg, crisp spring vegetables, and savoury seasoning.",
    method: "High-heat wok stir-fry",
    serving: "1 bowl (~290 g)",
    ingredients: [
      { name: "Cooked rice", quantity: "190 g" },
      { name: "Egg", quantity: "55 g" },
      { name: "Vegetables & oil", quantity: "45 g" },
    ],
    kcal: 440, pro: 13, carb: 59, fat: 16, sat: 3.5, fib: 3, sug: 2, sod: 810,
  },
  "Fish Fry": {
    desc: "Marinated coastal fish fillet crisped on the outside with tangy spice rub.",
    method: "Pan-fried / shallow-fried",
    serving: "1 portion (~160 g)",
    ingredients: [
      { name: "Fish fillet", quantity: "130 g" },
      { name: "Spice marinade", quantity: "15 g" },
      { name: "Cooking oil", quantity: "15 g" },
    ],
    kcal: 300, pro: 27, carb: 6, fat: 19, sat: 4, fib: 1, sug: 0.5, sod: 590,
  },
  "Fruit Custard": {
    desc: "Chilled velvety milk custard folded with seasonal diced fruit.",
    method: "Simmered & chilled",
    serving: "1 bowl (~180 g)",
    ingredients: [
      { name: "Milk & custard", quantity: "110 g" },
      { name: "Mixed seasonal fruit", quantity: "55 g" },
      { name: "Sugar", quantity: "15 g" },
    ],
    kcal: 210, pro: 5, carb: 34, fat: 6, sat: 3.5, fib: 2, sug: 24, sod: 90,
  },
  "Grilled Chicken Bowl": {
    desc: "Herb-grilled chicken sliced over balanced grains and crisp seasonal greens.",
    method: "Grilled & assembled",
    serving: "1 bowl (~320 g)",
    ingredients: [
      { name: "Grilled chicken breast", quantity: "130 g" },
      { name: "Cooked grain / rice", quantity: "100 g" },
      { name: "Fresh vegetables & dressing", quantity: "90 g" },
    ],
    kcal: 420, pro: 38, carb: 34, fat: 14, sat: 3, fib: 5, sug: 4, sod: 540,
  },
  "Gulab Jamun": {
    desc: "Soft golden milk-solid dumplings soaked in fragrant cardamom sugar syrup.",
    method: "Deep-fried & syrup-soaked",
    serving: "2 pieces (~110 g)",
    ingredients: [
      { name: "Khoya / milk solids", quantity: "45 g" },
      { name: "Sugar syrup", quantity: "55 g" },
      { name: "Ghee", quantity: "10 g" },
    ],
    kcal: 340, pro: 5, carb: 52, fat: 12, sat: 6.5, fib: 0.5, sug: 42, sod: 75,
  },
  "Hyderabadi Chicken Biryani": {
    desc: "Slow-cooked kacchi-style basmati rice layered with marinated chicken, mint, and warm whole spices.",
    method: "Sealed dum-steamed",
    serving: "1 bowl (~360 g)",
    ingredients: [
      { name: "Basmati rice", quantity: "190 g" },
      { name: "Marinated chicken", quantity: "130 g" },
      { name: "Ghee, yogurt & spices", quantity: "40 g" },
    ],
    kcal: 560, pro: 29, carb: 62, fat: 22, sat: 6, fib: 2.5, sug: 3, sod: 840,
  },
  "Idli Sambar": {
    desc: "Soft steamed fermented rice-lentil cakes served warm with comforting vegetable lentil sambar.",
    method: "Steamed & simmered",
    serving: "2 idlis + sambar (~290 g)",
    ingredients: [
      { name: "Fermented rice-urad batter", quantity: "130 g" },
      { name: "Toor dal & veggies sambar", quantity: "160 g" },
    ],
    kcal: 245, pro: 8, carb: 46, fat: 3, sat: 0.6, fib: 5, sug: 3, sod: 460,
  },
  "Jeera Rice": {
    desc: "Fluffy steamed basmati rice tempered lightly with roasted cumin seeds and ghee.",
    method: "Steamed & tempered",
    serving: "1 bowl (~220 g)",
    ingredients: [
      { name: "Cooked basmati rice", quantity: "200 g" },
      { name: "Ghee & cumin seeds", quantity: "20 g" },
    ],
    kcal: 290, pro: 5, carb: 49, fat: 8, sat: 3.5, fib: 1, sug: 0.5, sod: 320,
  },
  "Kadai Paneer": {
    desc: "Fresh paneer cubes and crunchy capsicum tossed in a freshly pounded coriander-chilli tomato masala.",
    method: "Wok-simmered (kadai)",
    serving: "1 portion (~260 g)",
    ingredients: [
      { name: "Paneer", quantity: "120 g" },
      { name: "Capsicum & tomato", quantity: "100 g" },
      { name: "Oil & kadai spices", quantity: "40 g" },
    ],
    kcal: 390, pro: 19, carb: 14, fat: 29, sat: 14, fib: 3, sug: 5, sod: 670,
  },
  "Kung Pao Chicken": {
    desc: "Savory stir-fried chicken with crunchy peanuts, bell peppers, and tangy roasted chilli glaze.",
    method: "High-heat wok stir-fry",
    serving: "1 portion (~250 g)",
    ingredients: [
      { name: "Chicken", quantity: "135 g" },
      { name: "Bell pepper & zucchini", quantity: "70 g" },
      { name: "Peanuts & sauce glaze", quantity: "45 g" },
    ],
    kcal: 410, pro: 30, carb: 18, fat: 24, sat: 4, fib: 3, sug: 8, sod: 930,
  },
  "Lemon Rice": {
    desc: "Bright South Indian rice tempered with mustard seeds, curry leaves, turmeric, and fresh lemon juice.",
    method: "Steamed & tempered",
    serving: "1 bowl (~240 g)",
    ingredients: [
      { name: "Cooked rice", quantity: "195 g" },
      { name: "Lemon juice & oil", quantity: "30 g" },
      { name: "Peanuts & tempering", quantity: "15 g" },
    ],
    kcal: 310, pro: 6, carb: 50, fat: 10, sat: 1.5, fib: 2, sug: 1, sod: 410,
  },
  "Masala Dosa": {
    desc: "Crisp golden fermented rice-lentil crepe filled with comforting turmeric-spiced potato masala.",
    method: "Griddle crepe (tawa)",
    serving: "1 dosa (~220 g)",
    ingredients: [
      { name: "Fermented dosa batter", quantity: "110 g" },
      { name: "Spiced potato filling", quantity: "95 g" },
      { name: "Oil / ghee", quantity: "15 g" },
    ],
    kcal: 365, pro: 7, carb: 56, fat: 12, sat: 3.5, fib: 4.5, sug: 2.5, sod: 540,
  },
  "Medu Vada": {
    desc: "Crisp outside, airy inside savoury black-lentil fritters spiced with pepper and curry leaves.",
    method: "Deep-fried",
    serving: "2 pieces (~130 g)",
    ingredients: [
      { name: "Urad dal batter", quantity: "110 g" },
      { name: "Frying oil & spices", quantity: "20 g" },
    ],
    kcal: 295, pro: 10, carb: 30, fat: 15, sat: 2.5, fib: 4.5, sug: 1, sod: 390,
  },
  "Millet Khichdi": {
    desc: "Wholesome comfort bowl of slow-cooked millets, yellow moong lentils, and mild warming spices.",
    method: "Pressure-cooked / simmered",
    serving: "1 bowl (~290 g)",
    ingredients: [
      { name: "Millets", quantity: "90 g" },
      { name: "Yellow moong dal", quantity: "60 g" },
      { name: "Vegetables & ghee", quantity: "140 g" },
    ],
    kcal: 290, pro: 11, carb: 46, fat: 7, sat: 2.5, fib: 7, sug: 2, sod: 410,
  },
  "Mutton Biryani": {
    desc: "Long-grain basmati rice slow-cooked with succulent spiced mutton and aromatic whole spices.",
    method: "Sealed dum-steamed",
    serving: "1 bowl (~360 g)",
    ingredients: [
      { name: "Basmati rice", quantity: "190 g" },
      { name: "Mutton", quantity: "130 g" },
      { name: "Ghee, yogurt & spices", quantity: "40 g" },
    ],
    kcal: 620, pro: 31, carb: 60, fat: 28, sat: 11, fib: 2.5, sug: 3, sod: 870,
  },
  "Mysore Masala Dosa": {
    desc: "Crisp dosa brushed inside with fiery red chilli chutney and folded around spiced potato masala.",
    method: "Griddle crepe (tawa)",
    serving: "1 dosa (~240 g)",
    ingredients: [
      { name: "Fermented dosa batter", quantity: "110 g" },
      { name: "Spiced potato & red chutney", quantity: "110 g" },
      { name: "Oil / ghee", quantity: "20 g" },
    ],
    kcal: 410, pro: 8, carb: 58, fat: 16, sat: 5, fib: 5, sug: 3, sod: 620,
  },
  "Paneer Biryani": {
    desc: "Fragrant basmati rice layered with softly seared spiced paneer cubes, mint, and saffron essence.",
    method: "Dum-steamed",
    serving: "1 bowl (~340 g)",
    ingredients: [
      { name: "Basmati rice", quantity: "195 g" },
      { name: "Paneer", quantity: "100 g" },
      { name: "Ghee, yogurt & spices", quantity: "45 g" },
    ],
    kcal: 540, pro: 19, carb: 61, fat: 24, sat: 11, fib: 3, sug: 3.5, sod: 720,
  },
  "Paneer Butter Masala": {
    desc: "Soft cottage cheese cubes simmered in a rich, lightly sweet tomato-cashew butter gravy.",
    method: "Simmered in gravy",
    serving: "1 bowl (~270 g)",
    ingredients: [
      { name: "Paneer", quantity: "115 g" },
      { name: "Tomato puree", quantity: "85 g" },
      { name: "Butter, cream & cashews", quantity: "70 g" },
    ],
    kcal: 460, pro: 18, carb: 18, fat: 35, sat: 17, fib: 2.5, sug: 8, sod: 710,
  },
  "Paneer Tikka Salad": {
    desc: "Smoky grilled paneer cubes tossed with crisp greens, cucumber, cherry tomatoes, and herby dressing.",
    method: "Grilled & tossed",
    serving: "1 bowl (~260 g)",
    ingredients: [
      { name: "Grilled paneer", quantity: "110 g" },
      { name: "Mixed salad veggies", quantity: "125 g" },
      { name: "Light dressing", quantity: "25 g" },
    ],
    kcal: 330, pro: 19, carb: 12, fat: 23, sat: 11, fib: 4, sug: 5, sod: 460,
  },
  "Pani Puri": {
    desc: "Hollow crisp wheat puris filled with spiced potato and chilled mint-tamarind tangy water.",
    method: "No-cook street assembly",
    serving: "6 puris (~220 g)",
    ingredients: [
      { name: "Crisp puris", quantity: "45 g" },
      { name: "Potato-chickpea filling", quantity: "70 g" },
      { name: "Spiced mint-tamarind water", quantity: "105 g" },
    ],
    kcal: 190, pro: 4, carb: 32, fat: 5, sat: 1, fib: 3, sug: 6, sod: 560,
  },
  "Pav Bhaji": {
    desc: "Slow-mashed spiced mixed vegetable bhaji served hot with soft butter-toasted pav buns.",
    method: "Tawa-mashed & butter-toasted",
    serving: "1 plate (~320 g)",
    ingredients: [
      { name: "Mixed vegetable bhaji", quantity: "190 g" },
      { name: "Soft pav buns (2)", quantity: "105 g" },
      { name: "Butter", quantity: "25 g" },
    ],
    kcal: 510, pro: 11, carb: 64, fat: 23, sat: 12, fib: 6, sug: 8, sod: 840,
  },
  "Peanut Chikki": {
    desc: "Crunchy roasted peanuts set into a glossy traditional jaggery brittle.",
    method: "Caramelised & set",
    serving: "2 bars (~60 g)",
    ingredients: [
      { name: "Roasted peanuts", quantity: "32 g" },
      { name: "Jaggery", quantity: "28 g" },
    ],
    kcal: 290, pro: 8, carb: 33, fat: 15, sat: 2, fib: 3, sug: 24, sod: 35,
  },
  "Prawn Curry": {
    desc: "Plump prawns simmered in a fragrant spiced tomato-coconut coastal gravy.",
    method: "Simmered coastal curry",
    serving: "1 portion (~250 g)",
    ingredients: [
      { name: "Prawns", quantity: "130 g" },
      { name: "Coconut-tomato gravy", quantity: "95 g" },
      { name: "Oil & spices", quantity: "25 g" },
    ],
    kcal: 285, pro: 25, carb: 10, fat: 16, sat: 6.5, fib: 2, sug: 3.5, sod: 720,
  },
  "Quinoa Salad": {
    desc: "Fluffy protein-rich quinoa tossed with crunchy seasonal vegetables, herbs, and citrus dressing.",
    method: "Boiled & tossed cold",
    serving: "1 bowl (~250 g)",
    ingredients: [
      { name: "Cooked quinoa", quantity: "130 g" },
      { name: "Cucumber, tomato & greens", quantity: "95 g" },
      { name: "Lemon-olive oil dressing", quantity: "25 g" },
    ],
    kcal: 280, pro: 9, carb: 35, fat: 11, sat: 1.5, fib: 5, sug: 4, sod: 290,
  },
  "Rasmalai": {
    desc: "Delicate poached paneer discs steeped in chilled saffron and cardamom-infused sweet milk.",
    method: "Poached & chilled",
    serving: "2 pieces (~150 g)",
    ingredients: [
      { name: "Paneer (chenna) discs", quantity: "60 g" },
      { name: "Sweetened reduced milk", quantity: "85 g" },
      { name: "Saffron & pistachios", quantity: "5 g" },
    ],
    kcal: 260, pro: 9, carb: 30, fat: 11, sat: 6.5, fib: 0.5, sug: 24, sod: 85,
  },
  "Rava Upma": {
    desc: "Warm savoury roasted semolina porridge tempered with mustard seeds, curry leaves, and veggies.",
    method: "Roasted & simmered",
    serving: "1 bowl (~220 g)",
    ingredients: [
      { name: "Roasted semolina (rava)", quantity: "80 g" },
      { name: "Water & mixed vegetables", quantity: "125 g" },
      { name: "Ghee / oil & cashews", quantity: "15 g" },
    ],
    kcal: 295, pro: 7, carb: 44, fat: 10, sat: 3, fib: 3, sug: 2, sod: 460,
  },
  "Rogan Josh": {
    desc: "Aromatic Kashmiri-style slow-braised curry rich with warming cardamom, fennel, and red chilli notes.",
    method: "Slow-braised curry",
    serving: "1 portion (~260 g)",
    ingredients: [
      { name: "Meat / lamb", quantity: "145 g" },
      { name: "Yogurt & spice gravy", quantity: "90 g" },
      { name: "Oil / ghee", quantity: "25 g" },
    ],
    kcal: 440, pro: 29, carb: 8, fat: 32, sat: 12, fib: 2, sug: 3, sod: 690,
  },
  "Schezwan Fried Rice": {
    desc: "Bold, spicy wok-tossed rice infused with roasted red chilli and aromatic Indo-Chinese seasoning.",
    method: "High-heat wok stir-fry",
    serving: "1 bowl (~290 g)",
    ingredients: [
      { name: "Cooked rice", quantity: "195 g" },
      { name: "Mixed vegetables", quantity: "55 g" },
      { name: "Schezwan chilli paste & oil", quantity: "40 g" },
    ],
    kcal: 420, pro: 8, carb: 62, fat: 15, sat: 2.5, fib: 4, sug: 3, sod: 950,
  },
  "Sprouts Chaat": {
    desc: "Crunchy steamed moong sprouts tossed with fresh lemon, cucumber, tomato, and mild chaat spices.",
    method: "Lightly steamed & tossed",
    serving: "1 bowl (~200 g)",
    ingredients: [
      { name: "Moong sprouts", quantity: "120 g" },
      { name: "Tomato & cucumber", quantity: "65 g" },
      { name: "Lemon & chaat masala", quantity: "15 g" },
    ],
    kcal: 175, pro: 10, carb: 27, fat: 2.5, sat: 0.5, fib: 6, sug: 4, sod: 340,
  },
  "Vada Pav": {
    desc: "Classic Mumbai golden spiced potato fritter nestled inside soft pav with zesty chutney.",
    method: "Deep-fried fritter in bun",
    serving: "1 piece (~160 g)",
    ingredients: [
      { name: "Soft pav bun", quantity: "60 g" },
      { name: "Spiced potato vada", quantity: "85 g" },
      { name: "Chutneys", quantity: "15 g" },
    ],
    kcal: 315, pro: 6, carb: 46, fat: 12, sat: 2.5, fib: 4, sug: 4, sod: 510,
  },
  "Veg Dum Biryani": {
    desc: "Layered aromatic basmati rice slow-steamed with garden vegetables, mint, and biryani spices.",
    method: "Sealed dum-steamed",
    serving: "1 bowl (~340 g)",
    ingredients: [
      { name: "Basmati rice", quantity: "195 g" },
      { name: "Mixed vegetables", quantity: "110 g" },
      { name: "Ghee & spices", quantity: "35 g" },
    ],
    kcal: 430, pro: 8, carb: 66, fat: 15, sat: 4, fib: 5, sug: 4, sod: 680,
  },
  "Veg Hakka Noodles": {
    desc: "Springy stir-fried wheat noodles tossed with crisp shredded cabbage, carrot, and bell pepper.",
    method: "High-heat wok stir-fry",
    serving: "1 bowl (~280 g)",
    ingredients: [
      { name: "Cooked wheat noodles", quantity: "180 g" },
      { name: "Mixed veggies", quantity: "70 g" },
      { name: "Sauces & oil", quantity: "30 g" },
    ],
    kcal: 405, pro: 10, carb: 60, fat: 14, sat: 2, fib: 4, sug: 4, sod: 890,
  },
  "Veg Manchurian": {
    desc: "Crisp minced-vegetable dumplings simmered in a tangy savoury Indo-Chinese gravy.",
    method: "Fried & simmered in sauce",
    serving: "1 bowl (~260 g)",
    ingredients: [
      { name: "Vegetable dumplings", quantity: "145 g" },
      { name: "Gravy & starch", quantity: "90 g" },
      { name: "Oil & seasoning", quantity: "25 g" },
    ],
    kcal: 380, pro: 8, carb: 46, fat: 18, sat: 3, fib: 5, sug: 7, sod: 960,
  },
  "Veg Thali": {
    desc: "Wholesome Indian meal platter combining dal, seasonal sabzi, rice, soft flatbread, and accompaniment.",
    method: "Mixed home-style preparation",
    serving: "1 full platter (~480 g)",
    ingredients: [
      { name: "Roti & steamed rice", quantity: "210 g" },
      { name: "Dal & seasonal sabzi", quantity: "210 g" },
      { name: "Accompaniments & ghee", quantity: "60 g" },
    ],
    kcal: 640, pro: 19, carb: 92, fat: 22, sat: 7, fib: 10, sug: 7, sod: 920,
  },
};

export function getBaseDishName(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*$/, "").trim();
}

export function getDishDetailMeta(dishName: string): DishDetailMeta {
  const base = getBaseDishName(dishName);
  const entry = REF[base];

  if (!entry) {
    return {
      description: `${dishName} — prepared fresh to order. Detailed culinary notes are not available in the supplied dataset.`,
      cookingMethod: null,
      cookingMethodStatus: "UNAVAILABLE",
      ingredients: [],
      ingredientsStatus: "UNAVAILABLE",
      nutrition: {
        status: "UNAVAILABLE",
        confidence: "none",
        source: "Not provided in the supplied dataset",
        servingLabel: null,
        calories: null,
        proteinG: null,
        carbsG: null,
        fatG: null,
        saturatedFatG: null,
        fibreG: null,
        sugarG: null,
        sodiumMg: null,
      },
    };
  }

  return {
    description: entry.desc,
    cookingMethod: entry.method,
    cookingMethodStatus: "ESTIMATED",
    ingredients: entry.ingredients,
    ingredientsStatus: "ESTIMATED",
    nutrition: {
      status: "ESTIMATED",
      confidence: "low",
      source: REFERENCE_SOURCE,
      servingLabel: entry.serving,
      calories: entry.kcal,
      proteinG: entry.pro,
      carbsG: entry.carb,
      fatG: entry.fat,
      saturatedFatG: entry.sat,
      fibreG: entry.fib,
      sugarG: entry.sug,
      sodiumMg: entry.sod,
    },
  };
}
