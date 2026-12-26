import { NextResponse } from "next/server";
import { z } from "zod";
import { getViewerUser, jsonError } from "@/lib/http";
import { AppError } from "@/lib/security";
import {
  moderateReview,
  reportReview,
  toggleHelpfulVote,
} from "@/lib/services/reviews.service";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("helpful") }),
  z.object({ action: z.literal("report") }),
  z.object({
    action: z.literal("moderate"),
    status: z.enum(["PUBLISHED", "PENDING", "HIDDEN"]),
  }),
]);

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await getViewerUser(req);
    const body = actionSchema.parse(await req.json());
    if (body.action === "helpful") {
      return NextResponse.json(toggleHelpfulVote(user.id, id));
    }
    if (body.action === "report") {
      reportReview(id);
      return NextResponse.json({ ok: true });
    }
    if (user.role !== "admin") {
      throw new AppError("Admin privileges required to moderate reviews.", 403, "FORBIDDEN");
    }
    moderateReview(id, body.status);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return jsonError(err);
  }
}
