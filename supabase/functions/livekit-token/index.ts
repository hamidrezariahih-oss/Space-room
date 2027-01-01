import { createClient } from "npm:@supabase/supabase-js@2";
import { AccessToken } from "npm:livekit-server-sdk@2.9.6";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  try {
    const authorization = req.headers.get("Authorization") ?? "";
    if (!authorization.startsWith("Bearer ")) return json(401, { error: "missing_session" });
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const livekitUrl = Deno.env.get("LIVEKIT_URL");
    const livekitKey = Deno.env.get("LIVEKIT_API_KEY");
    const livekitSecret = Deno.env.get("LIVEKIT_API_SECRET");
    if (!supabaseUrl || !serviceKey || !livekitUrl || !livekitKey || !livekitSecret) {
      return json(500, { error: "server_configuration_missing" });
    }
    const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: { user }, error: userError } = await admin.auth.getUser(authorization.slice(7));
    if (userError || !user) return json(401, { error: "invalid_session" });
    const body = await req.json().catch(() => ({}));
    const roomId = String(body.roomId ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(roomId)) return json(400, { error: "invalid_room" });
    const { data: profile, error: profileError } = await admin.from("profiles").select("approval_status,display_name").eq("id", user.id).single();
    if (profileError || profile?.approval_status !== "approved") return json(403, { error: "account_not_approved" });
    const { data: room, error: roomError } = await admin.from("rooms").select("id,is_active").eq("id", roomId).single();
    if (roomError || !room?.is_active) return json(404, { error: "room_not_found" });
    const { data: claimed, error: claimError } = await admin.rpc("claim_room_seat", { p_room: roomId, p_user: user.id });
    if (claimError) return json(403, { error: claimError.message });
    if (claimed !== true) return json(409, { error: "global_capacity_reached" });
    const token = new AccessToken(livekitKey, livekitSecret, {
      identity: user.id,
      name: profile.display_name || user.email || "Member",
      ttl: "10m",
    });
    token.addGrant({ roomJoin: true, room: roomId, canPublish: true, canSubscribe: true, canPublishData: true });
    return json(200, { serverUrl: livekitUrl, token: await token.toJwt() });
  } catch (error) {
    console.error("livekit-token error", error);
    return json(500, { error: "server_error" });
  }
});
