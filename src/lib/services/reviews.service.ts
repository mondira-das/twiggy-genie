import fs from "node:fs";
import path from "node:path";
import { getDb, getUploadsDir, withTransaction } from "@/db";
import {
  MAX_PHOTO_BYTES,
  MAX_VIDEO_BYTES,
  REVIEW_COIN_REWARDS,
} from "@/lib/constants";
import { AppError, generateId, sha256Hex } from "@/lib/security";
import type { PublicUser } from "./auth.service";
import { creditCoinsIdempotent } from "./rewards.service";

const ALLOWED_PHOTO_MIMES = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
]);

const ALLOWED_VIDEO_MIMES = new Map([
  ["video/mp4", ".mp4"],
  ["video/webm", ".webm"],
]);

export interface ReviewMediaDTO {
  id: string;
  media_type: "photo" | "video";
  mime_type: string;
  size_bytes: number;
  url: string;
}

export interface ReviewDTO {
  id: string;
  user_id: string;
  user_name: string;
  order_id: string | null;
  restaurant_id: string;
  restaurant_name: string;
  dish_id: string | null;
  dish_name: string | null;
  rating: number;
  title: string;
  body: string;
  verified_purchase: boolean;
  moderation_status: "PUBLISHED" | "PENDING" | "HIDDEN";
  report_count: number;
  helpful_count: number;
  viewer_voted_helpful: boolean;
  coins_awarded: number;
  media: ReviewMediaDTO[];
  created_at: string;
}

export function getReviewCoinRates(): {
  text: number;
  photo: number;
  video: number;
} {
  const db = getDb();
  const rows = db
    .prepare("SELECT key, value FROM app_settings WHERE key LIKE 'review_coins_%'")
    .all() as Array<{ key: string; value: string }>;
  const map = new Map(rows.map((r) => [r.key, Number(r.value)]));
  return {
    text: map.get("review_coins_text") ?? REVIEW_COIN_REWARDS.VERIFIED_TEXT,
    photo: map.get("review_coins_photo") ?? REVIEW_COIN_REWARDS.PHOTO_BONUS,
    video: map.get("review_coins_video") ?? REVIEW_COIN_REWARDS.VIDEO_BONUS,
  };
}

export function listReviews(opts: {
  restaurantId?: string;
  dishId?: string;
  minRating?: number;
  mediaOnly?: boolean;
  mediaType?: "photo" | "video";
  includeHidden?: boolean;
  viewerUserId?: string;
  limit?: number;
} = {}): ReviewDTO[] {
  const db = getDb();
  const where: string[] = [];
  const args: Array<string | number> = [];

  if (!opts.includeHidden) {
    where.push("rv.moderation_status = 'PUBLISHED'");
  }
  if (opts.restaurantId) {
    where.push("rv.restaurant_id = ?");
    args.push(opts.restaurantId);
  }
  if (opts.dishId) {
    where.push("rv.dish_id = ?");
    args.push(opts.dishId);
  }
  if (opts.minRating) {
    where.push("rv.rating >= ?");
    args.push(opts.minRating);
  }
  if (opts.mediaType) {
    where.push("EXISTS (SELECT 1 FROM review_media rm WHERE rm.review_id = rv.id AND rm.media_type = ?)");
    args.push(opts.mediaType);
  } else if (opts.mediaOnly) {
    where.push("EXISTS (SELECT 1 FROM review_media rm WHERE rm.review_id = rv.id)");
  }

  const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";
  const limit = Math.min(Math.max(opts.limit ?? 40, 1), 100);

  const rows = db
    .prepare(`
      SELECT rv.*, u.name as user_name, r.name as restaurant_name, d.name as dish_name
      FROM reviews rv
      JOIN users u ON u.id = rv.user_id
      JOIN restaurants r ON r.id = rv.restaurant_id
      LEFT JOIN dishes d ON d.id = rv.dish_id
      ${whereSql}
      ORDER BY rv.created_at DESC
      LIMIT ?
    `)
    .all(...args, limit) as Array<Record<string, unknown>>;

  return rows.map((row) => {
    const id = String(row.id);
    const mediaRows = db
      .prepare("SELECT id, media_type, mime_type, size_bytes FROM review_media WHERE review_id = ?")
      .all(id) as Array<{ id: string; media_type: "photo" | "video"; mime_type: string; size_bytes: number }>;

    const voted = opts.viewerUserId
      ? Boolean(
          db
            .prepare("SELECT 1 FROM review_helpful_votes WHERE review_id = ? AND user_id = ?")
            .get(id, opts.viewerUserId)
        )
      : false;

    return {
      id,
      user_id: String(row.user_id),
      user_name: String(row.user_name),
      order_id: (row.order_id as string | null) ?? null,
      restaurant_id: String(row.restaurant_id),
      restaurant_name: String(row.restaurant_name),
      dish_id: (row.dish_id as string | null) ?? null,
      dish_name: (row.dish_name as string | null) ?? null,
      rating: Number(row.rating),
      title: String(row.title),
      body: String(row.body),
      verified_purchase: Boolean(row.verified_purchase),
      moderation_status: row.moderation_status as "PUBLISHED" | "PENDING" | "HIDDEN",
      report_count: Number(row.report_count),
      helpful_count: Number(row.helpful_count),
      viewer_voted_helpful: voted,
      coins_awarded: Number(row.coins_awarded),
      media: mediaRows.map((m) => ({
        ...m,
        url: `/api/uploads/${m.id}`,
      })),
      created_at: String(row.created_at),
    };
  });
}

export function listEligibleReviewOrders(userId: string) {
  const db = getDb();
  const orders = db
    .prepare(`
      SELECT o.id, o.restaurant_id, r.name as restaurant_name, o.placed_at
      FROM orders o
      JOIN restaurants r ON r.id = o.restaurant_id
      WHERE o.user_id = ? AND o.status = 'DELIVERED'
      ORDER BY o.placed_at DESC
      LIMIT 20
    `)
    .all(userId) as Array<{
    id: string;
    restaurant_id: string;
    restaurant_name: string;
    placed_at: string;
  }>;

  return orders.map((o) => {
    const items = db
      .prepare("SELECT dish_id, dish_name FROM order_items WHERE order_id = ?")
      .all(o.id) as Array<{ dish_id: string; dish_name: string }>;
    const alreadyReviewed = Boolean(
      db.prepare("SELECT 1 FROM reviews WHERE user_id = ? AND order_id = ?").get(userId, o.id)
    );
    return {
      ...o,
      items,
      already_reviewed: alreadyReviewed,
    };
  });
}

function detectSpamContent(title: string, body: string): boolean {
  const combined = `${title} ${body}`.toLowerCase();
  if (body.trim().length < 10) return true;
  if (/https?:\/\/|bit\.ly|buy now|free money/i.test(combined)) return true;
  if (/(.)\1{7,}/.test(combined)) return true;
  return false;
}

export async function createReviewWithMedia(
  user: PublicUser,
  input: {
    restaurantId: string;
    dishId?: string | null;
    orderId?: string | null;
    rating: number;
    title: string;
    body: string;
    files: File[];
  }
): Promise<{ review: ReviewDTO; rewardNote: string }> {
  if (input.rating < 1 || input.rating > 5) {
    throw new AppError("Rating must be between 1 and 5 stars.", 400, "INVALID_RATING");
  }
  const title = input.title.trim().slice(0, 120);
  const body = input.body.trim().slice(0, 1500);
  if (title.length < 3 || body.length < 10) {
    throw new AppError("Please write at least a short title and 10 characters of review feedback.", 400, "REVIEW_TOO_SHORT");
  }
  if (input.files.length > 4) {
    throw new AppError("You can upload at most 4 photos or videos per review.", 400, "TOO_MANY_FILES");
  }

  const db = getDb();
  const restExists = db.prepare("SELECT id FROM restaurants WHERE id = ?").get(input.restaurantId);
  if (!restExists) {
    throw new AppError("Restaurant not found.", 404, "RESTAURANT_NOT_FOUND");
  }

  // Purchase-verification check
  let verifiedPurchase = false;
  let verifiedOrderId: string | null = null;
  if (input.orderId) {
    const orderRow = db
      .prepare("SELECT id, user_id, restaurant_id, status FROM orders WHERE id = ?")
      .get(input.orderId) as
      | { id: string; user_id: string; restaurant_id: string; status: string }
      | undefined;
    if (
      orderRow &&
      orderRow.user_id === user.id &&
      orderRow.restaurant_id === input.restaurantId &&
      orderRow.status === "DELIVERED"
    ) {
      if (input.dishId) {
        const hasDish = db
          .prepare("SELECT 1 FROM order_items WHERE order_id = ? AND dish_id = ?")
          .get(orderRow.id, input.dishId);
        if (hasDish) {
          verifiedPurchase = true;
          verifiedOrderId = orderRow.id;
        }
      } else {
        verifiedPurchase = true;
        verifiedOrderId = orderRow.id;
      }
    }
  }

  // Validate and persist uploaded files safely
  const savedFiles: Array<{
    id: string;
    mediaType: "photo" | "video";
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    sha256: string;
    duplicateUpload: boolean;
  }> = [];

  const uploadsDir = getUploadsDir();
  for (const file of input.files) {
    if (file.size === 0) continue;
    const photoExt = ALLOWED_PHOTO_MIMES.get(file.type);
    const videoExt = ALLOWED_VIDEO_MIMES.get(file.type);
    if (!photoExt && !videoExt) {
      throw new AppError(
        `Unsupported file type '${file.type}'. Allowed: JPG, PNG, WebP photos or MP4, WebM short videos.`,
        400,
        "UNSUPPORTED_MEDIA"
      );
    }
    const isPhoto = Boolean(photoExt);
    if (isPhoto && file.size > MAX_PHOTO_BYTES) {
      throw new AppError("Each photo must be 5 MB or smaller.", 400, "FILE_TOO_LARGE");
    }
    if (!isPhoto && file.size > MAX_VIDEO_BYTES) {
      throw new AppError("Each video must be 20 MB or smaller.", 400, "FILE_TOO_LARGE");
    }

    const buf = Buffer.from(await file.arrayBuffer());
    const hash = sha256Hex(buf);
    const dupRow = db
      .prepare("SELECT 1 FROM review_media WHERE sha256 = ?")
      .get(hash);
    const mediaId = generateId("med");
    const safeName = `${mediaId}${photoExt || videoExt}`;
    fs.writeFileSync(path.join(uploadsDir, safeName), buf);

    savedFiles.push({
      id: mediaId,
      mediaType: isPhoto ? "photo" : "video",
      fileName: safeName,
      mimeType: file.type,
      sizeBytes: buf.length,
      sha256: hash,
      duplicateUpload: Boolean(dupRow),
    });
  }

  const contentHash = sha256Hex(`${user.id}|${input.restaurantId}|${body.toLowerCase()}`);
  const dupContent = db
    .prepare("SELECT 1 FROM reviews WHERE user_id = ? AND content_hash = ?")
    .get(user.id, contentHash);
  const flaggedSpam = detectSpamContent(title, body) || Boolean(dupContent);
  const moderationStatus: "PUBLISHED" | "PENDING" = flaggedSpam ? "PENDING" : "PUBLISHED";

  const rates = getReviewCoinRates();
  const hasUniquePhoto = savedFiles.some((f) => f.mediaType === "photo" && !f.duplicateUpload);
  const hasUniqueVideo = savedFiles.some((f) => f.mediaType === "video" && !f.duplicateUpload);

  const reviewId = generateId("rev");
  const now = new Date().toISOString();
  let coinsAwarded = 0;
  let rewardNote = "Review saved.";

  withTransaction(db, () => {
    db.prepare(`
      INSERT INTO reviews
        (id, user_id, order_id, restaurant_id, dish_id, rating, title, body, verified_purchase, moderation_status, coins_awarded, content_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(
      reviewId,
      user.id,
      verifiedOrderId,
      input.restaurantId,
      input.dishId || null,
      Math.round(input.rating),
      title,
      body,
      verifiedPurchase ? 1 : 0,
      moderationStatus,
      contentHash,
      now
    );

    const insertMedia = db.prepare(`
      INSERT INTO review_media (id, review_id, media_type, file_name, mime_type, size_bytes, sha256, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const f of savedFiles) {
      insertMedia.run(f.id, reviewId, f.mediaType, f.fileName, f.mimeType, f.sizeBytes, f.sha256, now);
    }

    if (verifiedPurchase && verifiedOrderId && !flaggedSpam) {
      const targetKey = input.dishId ? `dish:${input.dishId}` : `rest:${input.restaurantId}`;
      const baseRef = `review:${user.id}:${verifiedOrderId}:${targetKey}`;

      const baseGranted = creditCoinsIdempotent({
        userId: user.id,
        amount: rates.text,
        txType: "REVIEW_REWARD",
        description: `Verified review reward (${input.dishId || input.restaurantId})`,
        refKey: baseRef,
      });
      if (baseGranted) coinsAwarded += rates.text;

      if (hasUniquePhoto) {
        const photoGranted = creditCoinsIdempotent({
          userId: user.id,
          amount: rates.photo,
          txType: "REVIEW_PHOTO_BONUS",
          description: "Photo contribution bonus on verified review",
          refKey: `${baseRef}:photo`,
        });
        if (photoGranted) coinsAwarded += rates.photo;
      }

      if (hasUniqueVideo) {
        const videoGranted = creditCoinsIdempotent({
          userId: user.id,
          amount: rates.video,
          txType: "REVIEW_VIDEO_BONUS",
          description: "Short video contribution bonus on verified review",
          refKey: `${baseRef}:video`,
        });
        if (videoGranted) coinsAwarded += rates.video;
      }

      db.prepare("UPDATE reviews SET coins_awarded = ? WHERE id = ?").run(coinsAwarded, reviewId);
    }
  });

  if (flaggedSpam) {
    rewardNote = "Your review was queued for moderation (duplicate or spam pattern detected). No coins awarded.";
  } else if (!verifiedPurchase) {
    rewardNote = "Review published! Only purchase-verified reviews on delivered orders earn Twiggy Coins.";
  } else if (coinsAwarded === 0) {
    rewardNote = "Review published! Reward was already claimed for this order/item (duplicate prevention).";
  } else {
    const dupNote = savedFiles.some((f) => f.duplicateUpload)
      ? " (Duplicate media files were excluded from bonus coins.)"
      : "";
    rewardNote = `Thank you! You earned ${coinsAwarded} Twiggy Coins for your verified review.${dupNote}`;
  }

  const created = listReviews({ includeHidden: true, viewerUserId: user.id, limit: 100 }).find(
    (r) => r.id === reviewId
  )!;
  return { review: created, rewardNote };
}

export function toggleHelpfulVote(
  userId: string,
  reviewId: string
): { helpful_count: number; viewer_voted_helpful: boolean } {
  const db = getDb();
  const exists = db.prepare("SELECT id FROM reviews WHERE id = ?").get(reviewId);
  if (!exists) {
    throw new AppError("Review not found.", 404, "REVIEW_NOT_FOUND");
  }

  return withTransaction(db, () => {
    const vote = db
      .prepare("SELECT 1 FROM review_helpful_votes WHERE review_id = ? AND user_id = ?")
      .get(reviewId, userId);

    if (vote) {
      db.prepare("DELETE FROM review_helpful_votes WHERE review_id = ? AND user_id = ?").run(
        reviewId,
        userId
      );
      db.prepare("UPDATE reviews SET helpful_count = MAX(0, helpful_count - 1) WHERE id = ?").run(
        reviewId
      );
    } else {
      db.prepare(
        "INSERT INTO review_helpful_votes (review_id, user_id, created_at) VALUES (?, ?, ?)"
      ).run(reviewId, userId, new Date().toISOString());
      db.prepare("UPDATE reviews SET helpful_count = helpful_count + 1 WHERE id = ?").run(
        reviewId
      );
    }

    const updated = db
      .prepare("SELECT helpful_count FROM reviews WHERE id = ?")
      .get(reviewId) as { helpful_count: number };
    return {
      helpful_count: updated.helpful_count,
      viewer_voted_helpful: !vote,
    };
  });
}

export function reportReview(reviewId: string): void {
  const db = getDb();
  db.prepare(
    "UPDATE reviews SET report_count = report_count + 1, moderation_status = CASE WHEN report_count + 1 >= 3 THEN 'PENDING' ELSE moderation_status END WHERE id = ?"
  ).run(reviewId);
}

export function moderateReview(
  reviewId: string,
  status: "PUBLISHED" | "PENDING" | "HIDDEN"
): void {
  const db = getDb();
  db.prepare("UPDATE reviews SET moderation_status = ? WHERE id = ?").run(status, reviewId);
}
