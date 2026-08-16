import { getProjects } from "@/app/lib/admin-store";
export async function GET() { return Response.json(await getProjects(), { headers: { "Cache-Control": "no-store" } }); }
