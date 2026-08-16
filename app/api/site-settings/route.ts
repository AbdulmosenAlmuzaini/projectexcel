import { getSettings } from "@/app/lib/admin-store";
export async function GET() { return Response.json(await getSettings(), { headers: { "Cache-Control": "no-store" } }); }
