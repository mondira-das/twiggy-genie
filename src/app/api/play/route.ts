import { NextResponse } from "next/server";
import { z } from "zod";
import { getViewerUser, jsonError } from "@/lib/http";
import { getPlayAndWinStatus, playGame } from "@/lib/services/play.service";

export async function GET(req: Request) {
  try {
    const user = await getViewerUser(req);
    return NextResponse.json(getPlayAndWinStatus(user.id));
  } catch (err) {
    return jsonError(err);
  }
}

const playSchema = z.object({
  game_key: z.enum(["food_quiz", "scratch_win", "spin_win"]),
  answers: z.record(z.string(), z.number().int().min(0).max(10)).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await getViewerUser(req);
    const body = playSchema.parse(await req.json());
    const outcome = playGame(user.id, body.game_key, { answers: body.answers });
    return NextResponse.json({
      outcome,
      status: getPlayAndWinStatus(user.id),
    });
  } catch (err) {
    return jsonError(err);
  }
}
