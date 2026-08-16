import { expiredSessionCookie } from "@/app/lib/admin-session";
export async function POST() { return Response.json({ ok: true }, { headers: { "Set-Cookie": expiredSessionCookie() } }); }
