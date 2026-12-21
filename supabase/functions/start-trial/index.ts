import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

import { corsHeaders } from "../_shared/cors.ts"

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  })

// Starts the 7-day trial for the calling user (once per user). Idempotent:
// always returns the user's current access.
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders })
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405)

  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "")
  if (!token) return json({ error: "Unauthorized" }, 401)

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)
  const { data: userData, error: userError } = await admin.auth.getUser(token)
  if (userError || !userData?.user) return json({ error: "Unauthorized" }, 401)
  const userId = userData.user.id

  const { data, error } = await admin.rpc("grant_trial", { p_user_id: userId, p_days: 7 })
  if (error) {
    console.error(`[start-trial] user=${userId} error=${error.code}`)
    return json({ error: "Could not start trial" }, 500)
  }
  const row = Array.isArray(data) ? data[0] : data
  console.log(`[start-trial] user=${userId} granted=${row?.granted === true}`)
  return json({
    granted: row?.granted === true,
    access_status: row?.access_status ?? "free",
    current_period_end: row?.current_period_end ?? null,
    trial_used_at: row?.trial_used_at ?? null
  })
})
