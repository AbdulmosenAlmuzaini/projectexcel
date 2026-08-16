import { isAdmin } from "@/app/lib/admin-session";
export async function GET(request: Request) { return Response.json({ authenticated: await isAdmin(request), telegramEnabled: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) }, { headers: { "Cache-Control": "no-store" } }); }
