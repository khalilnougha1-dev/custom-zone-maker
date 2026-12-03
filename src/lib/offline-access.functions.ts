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
import { offlineAccessRecordError, offlineCodeWindow } from "./offline-access-rules";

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
    userId: z.string().uuid().optional(),
    email: z.string().trim().toLowerCase().email().max(255).optional(),
    deviceId: DEVICE_ID,
    days: z.number().int().min(1).max(366),
  }).refine((value) => Boolean(value.userId || value.email), { message: "أدخل بريد المستخدم" }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // The code belongs to one account: the one with this email, created now when it is new.
    let userId = data.userId;
    let created = false;
    if (!userId && data.email) {
      const { data: found, error: findError } = await context.supabase.rpc("find_user_id_by_email", { _email: data.email });
      if (findError) throw new Error("تعذّر البحث عن الحساب");
      if (typeof found === "string") {
        userId = found;
      } else {
        const { data: createdUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
          email: data.email,
          email_confirm: true,
        });
        if (createError || !createdUser.user) throw new Error("تعذّر إنشاء حساب بهذا البريد");
        userId = createdUser.user.id;
        created = true;
      }
    }
    if (!userId) throw new Error("أدخل بريد المستخدم");

    const [{ data: targetData, error: targetError }, { data: profile, error: profileError }] = await Promise.all([
      supabaseAdmin.auth.admin.getUserById(userId),
      supabaseAdmin.from("profiles").select("is_active,is_banned,subscription_status,subscription_expires_at").eq("id", userId).maybeSingle(),
    ]);
    if (targetError || !targetData.user?.email) throw new Error("تعذّر العثور على بريد هذا الحساب");
    if ((targetData.user as typeof targetData.user & { banned_duration?: string }).banned_duration) throw new Error("لا يمكن إصدار كود لحساب محظور");
    if (profileError || !profile) throw new Error("تعذّر التحقق من اشتراك الحساب");
    if (profile.is_banned) throw new Error("لا يمكن إصدار كود لحساب محظور");

    const now = Date.now();
    const period = offlineCodeWindow({
      now,
      days: data.days,
      subscriptionEnd: profile.subscription_expires_at ? new Date(profile.subscription_expires_at).getTime() : 0,
      permanent: profile.subscription_status === "permanent",
      active: profile.is_active && profile.subscription_status !== "expired",
    });
    if (period.newSubscriptionEnd !== null) {
      const expiresAt = new Date(period.newSubscriptionEnd).toISOString();
      const { error: updateError } = await supabaseAdmin.from("profiles").update({
        subscription_expires_at: expiresAt,
        subscription_status: data.days === 1 ? "trial" : "active",
        is_active: true,
      }).eq("id", userId);
      if (updateError) throw new Error("تعذّر تفعيل الحساب");
      await supabaseAdmin.from("subscription_audit_log").insert({
        target_user_id: userId,
        changed_by: context.userId,
        action: "app_code_issued",
        old_value: { expires_at: profile.subscription_expires_at },
        new_value: { expires_at: expiresAt, days: data.days },
        notes: "تفعيل عبر كود التطبيق",
      });
    }

    const payload: OfflineAccessPayload = {
      v: 1,
      jti: crypto.randomUUID(),
      sub: userId,
      dev: data.deviceId,
      exp: Math.floor(period.codeEnd / 1000),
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
    if (error) throw new Error("تعذّر حفظ الكود");
    return {
      code,
      expiresAt: new Date(payload.exp * 1000).toISOString(),
      email: payload.email,
      created,
      activated: period.newSubscriptionEnd !== null,
    };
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
