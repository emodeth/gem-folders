import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

import {
  resolveAccess,
  type PolarEvent,
  type ProductConfig,
  type UserAccessRow
} from "./resolveAccess.ts"

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!

const env = (name: string) => (Deno.env.get(name) || "").trim()
const list = (name: string) =>
  env(name)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)

type PolarEnv = "production" | "sandbox"

const SECRETS: Array<[PolarEnv, string]> = [
  ["production", env("POLAR_WEBHOOK_SECRET")],
  ["sandbox", env("POLAR_SANDBOX_WEBHOOK_SECRET")]
]

// Product ids are not secret; env vars override the defaults.
const listOr = (name: string, fallback: string) => {
  const v = list(name)
  return v.length ? v : [fallback]
}

const PRODUCTS: Record<PolarEnv, ProductConfig> = {
  production: {
    lifetime: listOr("POLAR_LIFETIME_PRODUCT_ID", "62a9e785-13d9-4423-9387-4f0bdc86cbc9"),
    yearly: listOr("POLAR_YEARLY_PRODUCT_ID", "f1e5edfa-6537-4943-a360-bc914b894953"),
    monthly: listOr("POLAR_MONTHLY_PRODUCT_ID", "0d78b032-6adb-4f12-8f47-91347d6a42d2")
  },
  sandbox: {
    lifetime: listOr("POLAR_SANDBOX_LIFETIME_PRODUCT_ID", "a6703cf9-fd42-4522-bf46-62f59b10af05"),
    yearly: listOr("POLAR_SANDBOX_YEARLY_PRODUCT_ID", "12e02143-5a02-4e4d-b2ff-062fd336fe4d"),
    monthly: listOr("POLAR_SANDBOX_MONTHLY_PRODUCT_ID", "0eb79890-b299-4d74-bf1d-7d4d07c540b8")
  }
}

// Sandbox purchases write to the production database, so only these users
// may receive access from sandbox events.
const SANDBOX_ALLOWED_USER_IDS = new Set(list("SANDBOX_ALLOWED_USER_IDS"))

const SIGNATURE_TOLERANCE_SECONDS = 5 * 60

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Polar has issued secrets in different formats over time. Try the raw secret
// string as the HMAC key (what the previous version did successfully) and, for
// "whsec_<base64>" secrets, the decoded bytes (Standard Webhooks).
function candidateKeys(secret: string): Uint8Array[] {
  const keys = [new TextEncoder().encode(secret)]
  if (secret.startsWith("whsec_")) {
    try {
      keys.push(Uint8Array.from(atob(secret.slice(6)), (c) => c.charCodeAt(0)))
    } catch {
      // not base64: raw key only
    }
  }
  return keys
}

async function hmacBase64(key: Uint8Array, message: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    key,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  )
  const sig = await crypto.subtle.sign(
    "HMAC",
    cryptoKey,
    new TextEncoder().encode(message)
  )
  return btoa(String.fromCharCode(...new Uint8Array(sig)))
}

/** Standard Webhooks verification. Returns which Polar environment signed it. */
async function verify(
  body: string,
  id: string | null,
  timestamp: string | null,
  signatureHeader: string | null
): Promise<PolarEnv | null> {
  if (!id || !timestamp || !signatureHeader) return null
  const ts = Number(timestamp)
  if (
    !Number.isFinite(ts) ||
    Math.abs(Date.now() / 1000 - ts) > SIGNATURE_TOLERANCE_SECONDS
  ) {
    return null
  }
  const received = signatureHeader
    .split(" ")
    .map((part) => part.split(",")[1])
    .filter(Boolean)
  for (const [polarEnv, secret] of SECRETS) {
    if (!secret) continue
    for (const key of candidateKeys(secret)) {
      const expected = await hmacBase64(key, `${id}.${timestamp}.${body}`)
      if (received.includes(expected)) return polarEnv
    }
  }
  return null
}

interface PolarPayload extends PolarEvent {
  data: PolarEvent["data"] & {
    metadata?: Record<string, unknown>
    customer?: { email?: string | null; external_id?: string | null } | null
  }
}

async function resolveUserId(
  supabase: ReturnType<typeof createClient>,
  data: PolarPayload["data"]
): Promise<string | null> {
  const candidates = [
    data.metadata?.user_id,
    data.metadata?.reference_id,
    data.customer?.external_id
  ].filter((v): v is string => typeof v === "string" && UUID_RE.test(v))

  for (const id of candidates) {
    const { data: found } = await supabase.auth.admin.getUserById(id)
    if (found?.user) return found.user.id
  }

  const email = data.customer?.email
  if (email) {
    const { data: id, error } = await supabase.rpc("find_user_id_by_email", {
      p_email: email.toLowerCase()
    })
    if (error) throw new Error(`find_user_id_by_email failed: ${error.code}`)
    if (typeof id === "string") return id
  }
  return null
}

const RELEVANT = new Set([
  "order.paid",
  "subscription.created",
  "subscription.updated",
  "subscription.active",
  "subscription.canceled",
  "subscription.uncanceled",
  "subscription.revoked"
])

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 })
  }

  const webhookId = req.headers.get("webhook-id")
  try {
    const body = await req.text()
    const polarEnv = await verify(
      body,
      webhookId,
      req.headers.get("webhook-timestamp"),
      req.headers.get("webhook-signature")
    )
    if (!polarEnv) {
      console.warn(`[polar-webhook] invalid signature id=${webhookId}`)
      return new Response("Invalid signature", { status: 401 })
    }

    const payload: PolarPayload = JSON.parse(body)
    const log = (msg: string) =>
      console.log(
        `[polar-webhook] env=${polarEnv} type=${payload.type} id=${webhookId} ${msg}`
      )

    if (!RELEVANT.has(payload.type)) {
      log("ignored")
      return new Response("OK", { status: 200 })
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
    const userId = await resolveUserId(supabase, payload.data)
    if (!userId) {
      log("user=unmatched")
      return new Response("User not found", { status: 404 })
    }

    if (polarEnv === "sandbox" && !SANDBOX_ALLOWED_USER_IDS.has(userId)) {
      log(`user=${userId} sandbox-not-allowed`)
      return new Response("OK", { status: 200 })
    }

    const { data: current, error: readError } = await supabase
      .from("user_access")
      .select(
        "access_status, polar_order_id, polar_subscription_id, current_period_end, last_polar_event_at"
      )
      .eq("user_id", userId)
      .maybeSingle()
    if (readError) {
      log(`user=${userId} read-error=${readError.code}`)
      return new Response("Database error", { status: 500 })
    }

    const update = resolveAccess(
      payload,
      (current as UserAccessRow | null) ?? null,
      PRODUCTS[polarEnv]
    )
    if (!update) {
      log(`user=${userId} no-change`)
      return new Response("OK", { status: 200 })
    }

    const { error: writeError } = await supabase.from("user_access").upsert(
      { user_id: userId, ...update, updated_at: new Date().toISOString() },
      { onConflict: "user_id" }
    )
    if (writeError) {
      log(`user=${userId} write-error=${writeError.code}`)
      return new Response("Database error", { status: 500 })
    }

    log(`user=${userId} access=${update.access_status}`)
    return new Response("OK", { status: 200 })
  } catch (error) {
    console.error(
      `[polar-webhook] id=${webhookId} error=${error instanceof Error ? error.message : "unknown"}`
    )
    return new Response("Internal server error", { status: 500 })
  }
})
