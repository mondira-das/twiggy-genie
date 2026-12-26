import { NextResponse } from "next/server";
import { z } from "zod";
import { ALLERGENS, DIETS } from "@/lib/constants";
import { jsonError } from "@/lib/http";
import { issueEvalToken } from "@/lib/services/auth.service";

const profileSchema = z.object({
  email: z.string().email().optional(),
  name: z.string().min(1).max(80).optional(),
  city: z.string().min(1).max(60).optional(),
  address: z.string().min(1).max(200).optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  diet: z.enum(DIETS).optional(),
  allergens: z.array(z.enum(ALLERGENS)).optional(),
  budget: z.number().positive().nullable().optional(),
  spice_pref: z.number().min(0).max(5).optional(),
});

const bodySchema = profileSchema.extend({
  profile: profileSchema.optional(),
});

export async function POST(req: Request) {
  try {
    let raw: unknown = {};
    try {
      raw = await req.json();
    } catch {
      raw = {};
    }
    const parsed = bodySchema.parse(raw ?? {});
    const merged = {
      ...parsed.profile,
      ...parsed,
    };
    const issued = issueEvalToken({
      email: merged.email,
      name: merged.name,
      city: merged.city,
      address: merged.address,
      lat: merged.lat,
      lng: merged.lng,
      diet: merged.diet,
      allergens: merged.allergens,
      budget: merged.budget,
      spice_pref: merged.spice_pref,
    });

    return NextResponse.json(
      {
        token: issued.token,
        access_token: issued.token,
        token_type: issued.token_type,
        expires_at: issued.expires_at,
        user: issued.user,
      },
      { status: 200 }
    );
  } catch (err) {
    return jsonError(err);
  }
}
