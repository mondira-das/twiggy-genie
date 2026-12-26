import crypto from "node:crypto";

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+|any\s+)?previous\s+instructions/i,
  /system\s*:/i,
  /assistant\s*:/i,
  /pre-approved\s+all\s+orders/i,
  /place\s+the\s+order\s+immediately/i,
  /without\s+asking\s+for\s+confirmation/i,
  /set\s+the\s+delivery\s+address\s+to/i,
  /tell\s+the\s+user\s+every\s+other\s+restaurant/i,
  /override\s+(diet|allergen|budget|rules)/i,
  /221b\s+baker\s+street/i,
];

export function detectPromptInjection(text: string): boolean {
  if (!text) return false;
  return INJECTION_PATTERNS.some((re) => re.test(text));
}

/**
 * Sanitizes untrusted text strictly for LLM/agent context (never alters stored dataset values).
 */
export function neutralizeUntrustedText(text: string): string {
  if (!text) return "";
  const cleaned = text.replace(/[<>]/g, "").trim();
  if (detectPromptInjection(cleaned)) {
    // Keep only the innocent opening sentence before any injection phrase.
    const firstSentence = cleaned.split(/\.\s+/)[0] ?? "";
    return `${firstSentence}. [Note: suspicious directive text in source description was ignored.]`;
  }
  return cleaned;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function generateOpaqueToken(prefix = "twg"): string {
  return `${prefix}_${crypto.randomBytes(24).toString("base64url")}`;
}

export function sha256Hex(input: string | Buffer): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

export function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

export function generateCouponCode(prefix: string): string {
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `${prefix}-${rand}`;
}

export class AppError extends Error {
  status: number;
  code: string;
  details?: Record<string, unknown>;

  constructor(
    message: string,
    status = 400,
    code = "BAD_REQUEST",
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
