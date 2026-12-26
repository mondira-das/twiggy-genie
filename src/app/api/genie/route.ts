
import { NextResponse } from "next/server";
import { z } from "zod";
import { getViewerUser, jsonError } from "@/lib/http";
import {
  getGenieConversationMessages,
  listGenieConversations,
  runGenieTurn,
} from "@/lib/services/genie.service";

export async function GET(req: Request) {
  try {
    const user = await getViewerUser(req);
    const url = new URL(req.url);
    const convId = url.searchParams.get("conversationId");

    if (convId) {
      return NextResponse.json(
        getGenieConversationMessages(user.id, convId)
      );
    }

    return NextResponse.json({
      conversations: listGenieConversations(user.id),
      llm_enabled: Boolean(process.env.GEMINI_API_KEY),
    });
  } catch (err) {
    return jsonError(err);
  }
}

const turnSchema = z.object({
  message: z.string().min(1).max(1000),
  selected_city: z.string().optional().nullable(),
  conversation_id: z.string().optional().nullable(),
  dish_id_context: z.string().optional().nullable(),
  confirm_order_id: z.string().optional().nullable(),
  confirm_high_value: z.boolean().optional(),
  coupon_code: z.string().optional().nullable(),
});

export async function POST(req: Request) {
  try {
    const user = await getViewerUser(req);
    const body = turnSchema.parse(await req.json());

    const reply = await runGenieTurn(user, {
      message: body.message,
      selectedCity: body.selected_city,
      conversationId: body.conversation_id,
      dishIdContext: body.dish_id_context,
      confirmOrderId: body.confirm_order_id,
      confirmHighValue: body.confirm_high_value,
      couponCode: body.coupon_code,
    });

    return NextResponse.json(reply);
  } catch (err) {
    return jsonError(err);
  }
}
