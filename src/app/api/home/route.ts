import { NextResponse } from "next/server";
import { getViewerUser, jsonError } from "@/lib/http";
import { searchDishes, searchRestaurants } from "@/lib/services/catalog.service";
import { listOrdersForUser } from "@/lib/services/orders.service";
import { getPlayAndWinStatus } from "@/lib/services/play.service";
import { getCoinBalance, listRewardTiers } from "@/lib/services/rewards.service";
import { getCityWeather } from "@/lib/services/weather.service";

export async function GET(req: Request) {
  try {
    const user = await getViewerUser(req);
    const popularDishes = searchDishes({
      city: user.city,
      diet: user.diet,
      excludeAllergens: user.allergens,
      openOnly: true,
      limit: 8,
      sort: "rating",
      userLat: user.lat,
      userLng: user.lng,
    }).dishes;

    const recommendedRestaurants = searchRestaurants({
      city: user.city,
      openOnly: true,
      limit: 6,
      userLat: user.lat,
      userLng: user.lng,
      userId: user.id,
    }).restaurants;

    const recentOrders = listOrdersForUser(user).slice(0, 3);
    const coins = getCoinBalance(user.id);
    const rewardTiers = listRewardTiers().slice(0, 2);
    const playStatus = getPlayAndWinStatus(user.id);
    const weather = await getCityWeather(user.city);

    return NextResponse.json({
      user,
      popular_dishes: popularDishes,
      recommended_restaurants: recommendedRestaurants,
      recent_orders: recentOrders,
      coins,
      reward_tiers: rewardTiers,
      play_preview: {
        is_wednesday: playStatus.clock.isWednesday,
        demo_override: playStatus.clock.demoOverride,
        next_wednesday_iso: playStatus.clock.nextWednesdayIso,
        ms_until_next_wednesday: playStatus.clock.msUntilNextWednesday,
        games_count: playStatus.games.length,
      },
      weather,
    });
  } catch (err) {
    return jsonError(err);
  }
}
