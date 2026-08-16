import { createAdminSession, sessionCookie } from "@/app/lib/admin-session";

const attempts = new Map<string, number[]>();
const WINDOW = 15 * 60 * 1000;
function limited(request: Request) { const key = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "local"; const now = Date.now(); const recent = (attempts.get(key) || []).filter((time) => now - time < WINDOW); attempts.set(key, recent); if (recent.length >= 5) return true; recent.push(now); attempts.set(key, recent); return false; }
function same(left: string, right: string) { if (left.length !== right.length) return false; let out = 0; for (let i = 0; i < left.length; i += 1) out |= left.charCodeAt(i) ^ right.charCodeAt(i); return out === 0; }
export async function POST(request: Request) {
  if (limited(request)) return Response.json({ error: "محاولات كثيرة. أعد المحاولة بعد قليل." }, { status: 429 });
  const { password } = await request.json().catch(() => ({}));
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected || typeof password !== "string" || !same(password, expected)) return Response.json({ error: "الرقم السري غير صحيح." }, { status: 401 });
  const token = await createAdminSession();
  return Response.json({ ok: true }, { headers: { "Set-Cookie": sessionCookie(token, request), "Cache-Control": "no-store" } });
}
