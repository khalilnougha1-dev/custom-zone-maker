import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { p256 } from "@noble/curves/nist.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  base64UrlEncode,
  bytesToHex,
  offlineCodeHash,
  signOfflineAccessCode,
  verifyOfflineAccessCode,
  type OfflineAccessPayload,
} from "./offline-access-core";
import { offlineAccessRecordError } from "./offline-access-rules";

const DEVICE_ID = z.string().regex(/^[0-9a-f]{16}$/);
const encoder = new TextEncoder();

function signingKey(): Uint8Array {
  const secret = process.env["OFFLINE_ACCESS_SIGNING_SECRET"];
  if (!secret) throw new Error("لم يُجهّز توقيع أكواد الدخول بعد");
  return sha256(encoder.encode(secret));
}

function publicKey(): string {
  return bytesToHex(p256.getPublicKey(signingKey(), true));
}

function codeDigest(payload: OfflineAccessPayload): string {
  return bytesToHex(sha256(encoder.encode(offlineCodeHash(payload))));
}

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase
    .from("user_roles").select("role").eq("user_id", context.userId);
  if (error) throw new Error("تعذّر التحقق من الصلاحيات");
  const roles = (data || []).map((row: { role: string }) => row.role);
  if (!roles.includes("admin") && !roles.includes("super_admin")) throw new Error("هذه العملية للمسؤول فقط");
}

export const getOfflineAccessPublicKey = createServerFn({ method: "GET" })
  .handler(async () => ({ publicKey: publicKey() }));

export const adminIssueOfflineAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({
    userId: z.string().uuid(),
    deviceId: DEVICE_ID,
    days: z.number().int().min(1).max(90),
  }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: targetData, error: targetError }, { data: profile, error: profileError }] = await Promise.all([
      supabaseAdmin.auth.admin.getUserById(data.userId),
      supabaseAdmin.from("profiles").select("is_active,is_banned,subscription_status,subscription_expires_at").eq("id", data.userId).maybeSingle(),
    ]);
    if (targetError || !targetData.user?.email) throw new Error("تعذّر العثور على بريد هذا الحساب");
    if ((targetData.user as typeof targetData.user & { banned_duration?: string }).banned_duration) throw new Error("لا يمكن إصدار كود لحساب محظور");
    if (profileError || !profile) throw new Error("تعذّر التحقق من اشتراك الحساب");
    const subscriptionEnd = profile.subscription_expires_at ? new Date(profile.subscription_expires_at).getTime() : 0;
    const permanent = profile.subscription_status === "permanent";
    if (!profile.is_active || profile.is_banned || (!permanent && subscriptionEnd <= Date.now())) {
      throw new Error("فعّل اشتراك الحساب أولاً ثم أصدر كود الدخول");
    }

    const requestedEnd = Date.now() + data.days * 86_400_000;
    const end = permanent ? requestedEnd : Math.min(requestedEnd, subscriptionEnd);
    const payload: OfflineAccessPayload = {
      v: 1,
      jti: crypto.randomUUID(),
      sub: data.userId,
      dev: data.deviceId,
      exp: Math.floor(end / 1000),
      nonce: bytesToHex(crypto.getRandomValues(new Uint8Array(16))),
      email: targetData.user.email,
    };
    const code = signOfflineAccessCode(payload, signingKey());
    const { error } = await supabaseAdmin.from("offline_access_codes").insert({
      id: payload.jti,
      user_id: payload.sub,
      device_id: payload.dev,
      code_hash: codeDigest(payload),
      expires_at: new Date(payload.exp * 1000).toISOString(),
      created_by: context.userId,
    });
    if (error) throw new Error(error.message);
    return { code, expiresAt: new Date(payload.exp * 1000).toISOString(), email: payload.email };
  });

/** Public by design: the signed, device-bound, single-use code is the credential. */
export const exchangeOfflineAccess = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ code: z.string().min(20).max(2048), deviceId: DEVICE_ID }).parse(input))
  .handler(async ({ data }) => {
    const payload = verifyOfflineAccessCode(data.code, data.deviceId, publicKey());
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: record, error } = await supabaseAdmin
      .from("offline_access_codes").select("id,user_id,device_id,code_hash,expires_at,redeemed_at,revoked_at").eq("id", payload.jti).maybeSingle();
    if (error) throw new Error("تعذّر التحقق من الكود");
    const denial = offlineAccessRecordError(record, payload, codeDigest(payload));
    if (denial) throw new Error(denial);

    const { data: targetData, error: targetError } = await supabaseAdmin.auth.admin.getUserById(payload.sub);
    if (targetError || !targetData.user?.email || targetData.user.email !== payload.email) throw new Error("invalid_code");
    if ((targetData.user as typeof targetData.user & { banned_duration?: string }).banned_duration) throw new Error("account_banned");
    const { data: link, error: linkError } = await supabaseAdmin.auth.admin.generateLink({
      type: "magiclink",
      email: payload.email,
    });
    const token = link?.properties?.hashed_token;
    if (linkError || !token) throw new Error("تعذّر ربط الحساب حالياً");

    // Two devices cannot exchange the same code: only one conditional update can succeed.
    const { data: redeemed, error: redeemError } = await supabaseAdmin
      .from("offline_access_codes").update({ redeemed_at: new Date().toISOString() })
      .eq("id", payload.jti).is("redeemed_at", null).is("revoked_at", null)
      .gt("expires_at", new Date().toISOString()).select("id").maybeSingle();
    if (redeemError || !redeemed) throw new Error("code_already_used");
    return { email: payload.email, token, userId: payload.sub };
  });
