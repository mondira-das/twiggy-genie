import { getDb, getDbPath } from "./index";
import { seedDatabase } from "./seed-data";

const db = getDb();
const stats = seedDatabase(db);
const restCount = (db.prepare("SELECT COUNT(*) as c FROM restaurants").get() as { c: number }).c;
const dishCount = (db.prepare("SELECT COUNT(*) as c FROM dishes").get() as { c: number }).c;
console.log(
  `[Twiggy Seed] Database ready at ${getDbPath()} — ${restCount} restaurants, ${dishCount} dishes (added ${stats.restaurantsSeeded}/${stats.dishesSeeded}).`
);
