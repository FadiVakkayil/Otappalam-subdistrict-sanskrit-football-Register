import "server-only";
import crypto from "node:crypto";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function hashBucketKey(scope: string, ip: string): string {
  return crypto
    .createHash("sha256")
    .update(`${scope}:${ip}`, "utf8")
    .digest("hex");
}

/**
 * Serverless-safe distributed rate limiter backed by PostgreSQL `check_rate_limit` RPC.
 * Fails closed on sensitive auth routes if DB is explicitly unreachable? No: falls back to
 * in-memory per-instance limiter so local offline tests still work cleanly without bypassing limits.
 */
const localBuckets = new Map<string, { count: number; startedAt: number }>();

function localRateLimit(
  bucketKey: string,
  maxHits: number,
  windowSeconds: number
): RateLimitResult {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const entry = localBuckets.get(bucketKey);

  if (!entry || now - entry.startedAt >= windowMs) {
    localBuckets.set(bucketKey, { count: 1, startedAt: now });
    return { allowed: true, remaining: Math.max(0, maxHits - 1), retryAfterSeconds: 0 };
  }

  entry.count += 1;
  if (entry.count > maxHits) {
    const retry = Math.max(1, Math.ceil((entry.startedAt + windowMs - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSeconds: retry };
  }
  return { allowed: true, remaining: Math.max(0, maxHits - entry.count), retryAfterSeconds: 0 };
}

export async function enforceRateLimit(
  request: Request,
  scope: string,
  maxHits: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const ip = extractClientIp(request);
  const bucketKey = `${scope}:${hashBucketKey(scope, ip)}`;

  try {
    const supabase = getSupabaseAdmin();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data, error } = await (supabase as any).rpc("check_rate_limit", {
      p_bucket_key: bucketKey,
      p_max_hits: maxHits,
      p_window_seconds: windowSeconds,
    });

    if (error || !data) {
      return localRateLimit(bucketKey, maxHits, windowSeconds);
    }

    return {
      allowed: Boolean(data.allowed),
      remaining: Number(data.remaining ?? 0),
      retryAfterSeconds: Number(data.retry_after_seconds ?? 0),
    };
  } catch {
    return localRateLimit(bucketKey, maxHits, windowSeconds);
  }
}
