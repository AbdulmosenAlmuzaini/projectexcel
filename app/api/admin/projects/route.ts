import { cleanList, cleanText, getProjects, ManagedProject, slugFromTitle, writeProjects } from "@/app/lib/admin-store";
import { requireAdmin } from "@/app/lib/admin-session";

export async function GET(request: Request) { const denied = await requireAdmin(request); if (denied) return denied; return Response.json(await getProjects(), { headers: { "Cache-Control": "no-store" } }); }

export async function POST(request: Request) {
  const denied = await requireAdmin(request); if (denied) return denied;
  const body = await request.json().catch(() => ({}));
  const title_ar = cleanText(body.title_ar, 140); const category = cleanText(body.category, 100); const description_ar = cleanText(body.description_ar, 900);
  if (!title_ar || !category || !description_ar) return Response.json({ error: "اسم المشروع والتصنيف والوصف حقول مطلوبة." }, { status: 400 });
  const score = Number(body.score); if (!Number.isFinite(score) || score < 1 || score > 10) return Response.json({ error: "التقييم يجب أن يكون بين 1 و10." }, { status: 400 });
  const projects = await getProjects(); const id = slugFromTitle(title_ar, new Set(projects.map((project) => project.id)));
  const project: ManagedProject = { id, title_ar, category, description_ar, features: cleanList(body.features), sheets: cleanList(body.sheets), score: Math.round(score), cover: null, previews: [] };
  projects.push(project); await writeProjects(projects); return Response.json(project, { status: 201 });
}
