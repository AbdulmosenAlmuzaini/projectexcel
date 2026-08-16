import { cleanList, cleanText, getProjects, imageUrlIsForProject, ManagedProject, validId, writeProjects } from "@/app/lib/admin-store";
import { requireAdmin } from "@/app/lib/admin-session";

type Context = { params: Promise<{ id: string }> };
async function projectFor(request: Request, context: Context) { const denied = await requireAdmin(request); if (denied) return { denied }; const { id } = await context.params; if (!validId(id)) return { denied: Response.json({ error: "معرف مشروع غير صالح." }, { status: 400 }) }; const projects = await getProjects(); const index = projects.findIndex((project) => project.id === id); if (index < 0) return { denied: Response.json({ error: "المشروع غير موجود." }, { status: 404 }) }; return { projects, index, id }; }

export async function PATCH(request: Request, context: Context) {
  const result = await projectFor(request, context); if (result.denied) return result.denied; const body = await request.json().catch(() => ({})); const current = result.projects![result.index!];
  const title_ar = body.title_ar === undefined ? current.title_ar : cleanText(body.title_ar, 140); const category = body.category === undefined ? current.category : cleanText(body.category, 100); const description_ar = body.description_ar === undefined ? current.description_ar : cleanText(body.description_ar, 900);
  if (!title_ar || !category || !description_ar) return Response.json({ error: "اسم المشروع والتصنيف والوصف حقول مطلوبة." }, { status: 400 });
  const score = body.score === undefined ? current.score : Number(body.score); if (score !== undefined && (!Number.isFinite(score) || score < 1 || score > 10)) return Response.json({ error: "التقييم يجب أن يكون بين 1 و10." }, { status: 400 });
  const previews = body.previews === undefined ? current.previews : cleanList(body.previews, 40).filter((url) => imageUrlIsForProject(url, result.id!));
  const cover = body.cover === undefined ? current.cover : (typeof body.cover === "string" && imageUrlIsForProject(body.cover, result.id!) && previews.includes(body.cover) ? body.cover : previews[0] || null);
  const updated: ManagedProject = { ...current, title_ar, category, description_ar, features: body.features === undefined ? current.features : cleanList(body.features), sheets: body.sheets === undefined ? current.sheets : cleanList(body.sheets), score: score === undefined ? undefined : Math.round(score), previews, cover };
  result.projects![result.index!] = updated; await writeProjects(result.projects!); return Response.json(updated);
}

export async function DELETE(request: Request, context: Context) { const result = await projectFor(request, context); if (result.denied) return result.denied; const removed = result.projects!.splice(result.index!, 1)[0]; await writeProjects(result.projects!); return Response.json({ ok: true, id: removed.id }); }
