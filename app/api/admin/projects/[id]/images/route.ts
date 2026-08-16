import { cleanText, getProjects, imagesRoot, validId, writeProjects } from "@/app/lib/admin-store";
import { requireAdmin } from "@/app/lib/admin-session";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const allowed = new Map([["image/png", "png"], ["image/jpeg", "jpg"], ["image/webp", "webp"]]);
const maxBytes = 8 * 1024 * 1024;
function signatureMatches(type: string, bytes: Uint8Array) { if (type === "image/png") return bytes.length > 8 && bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71; if (type === "image/jpeg") return bytes.length > 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255; if (type === "image/webp") return bytes.length > 12 && new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" && new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP"; return false; }
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied = await requireAdmin(request); if (denied) return denied; const { id } = await context.params; if (!validId(id)) return Response.json({ error: "معرف مشروع غير صالح." }, { status: 400 });
  const projects = await getProjects(); const project = projects.find((item) => item.id === id); if (!project) return Response.json({ error: "المشروع غير موجود." }, { status: 404 });
  const form = await request.formData(); const files = form.getAll("images").filter((item): item is File => item instanceof File); if (!files.length) return Response.json({ error: "اختر صورة واحدة على الأقل." }, { status: 400 }); if (files.length > 10) return Response.json({ error: "يمكن رفع 10 صور فقط في المرة الواحدة." }, { status: 400 });
  const dir = path.join(imagesRoot, id); await mkdir(dir, { recursive: true }); const urls: string[] = [];
  for (const file of files) { const ext = allowed.get(file.type); if (!ext || file.size > maxBytes) return Response.json({ error: "يسمح فقط بصور PNG أو JPG أو WEBP حتى 8MB." }, { status: 400 }); const bytes = new Uint8Array(await file.arrayBuffer()); if (!signatureMatches(file.type, bytes)) return Response.json({ error: "تعذر التحقق من نوع الصورة." }, { status: 400 }); const filename = `image-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`; await writeFile(path.join(dir, filename), bytes); urls.push(`/portfolio/${id}/${filename}`); }
  project.previews = [...project.previews, ...urls]; if (!project.cover) project.cover = project.previews[0] || null; await writeProjects(projects); return Response.json({ project, uploaded: urls });
}
