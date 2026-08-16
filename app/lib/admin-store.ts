import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

export type ManagedProject = {
  id: string; title_ar: string; category: string; description_ar: string; cover: string | null;
  previews: string[]; features: string[]; sheets: string[]; score?: number; privacy?: Record<string, unknown>;
};

export type SiteSettings = { siteName: string; heroTitle: string; heroDescription: string; ownerName: string; footerText: string };

const root = process.cwd();
const dataDir = path.join(root, "data");
const projectsPath = path.join(dataDir, "projects.json");
const settingsPath = path.join(dataDir, "site-settings.json");
const backupDir = path.join(dataDir, "backups");
export const imagesRoot = path.join(root, "public", "portfolio");

const defaults: SiteSettings = { siteName: "معرض مشاريع Excel", heroTitle: "معرض مشاريع Excel", heroDescription: "نماذج من مشاريع Excel والأنظمة ولوحات المعلومات التي تم تنفيذها.", ownerName: "عبدالمحسن المزيني", footerText: "إعداد: عبدالمحسن المزيني" };

async function ensureFolders() { await Promise.all([mkdir(dataDir, { recursive: true }), mkdir(backupDir, { recursive: true }), mkdir(imagesRoot, { recursive: true })]); }
async function readJson<T>(file: string, fallback: T): Promise<T> { try { return JSON.parse(await readFile(file, "utf8")) as T; } catch { return fallback; } }
function stamp() { const now = new Date(); return now.toISOString().replace(/[:.]/g, "-").replace("T", "-").slice(0, 19); }

async function backupProjects() {
  await ensureFolders();
  try { await writeFile(path.join(backupDir, `projects-${stamp()}.json`), await readFile(projectsPath)); } catch { /* first write has no prior data */ }
  const files = (await readdir(backupDir)).filter((name) => name.startsWith("projects-")).sort();
  await Promise.all(files.slice(0, Math.max(0, files.length - 20)).map((name) => rm(path.join(backupDir, name), { force: true })));
}

export async function getProjects() { await ensureFolders(); return readJson<ManagedProject[]>(projectsPath, []); }
export async function writeProjects(projects: ManagedProject[]) {
  await backupProjects();
  await writeFile(projectsPath, JSON.stringify(projects, null, 2), "utf8");
}
export async function getSettings() { await ensureFolders(); return { ...defaults, ...(await readJson<Partial<SiteSettings>>(settingsPath, {})) }; }
export async function writeSettings(next: Partial<SiteSettings>) { const settings = { ...(await getSettings()), ...next }; await writeFile(settingsPath, JSON.stringify(settings, null, 2), "utf8"); return settings; }

export function validId(value: string) { return /^[a-z0-9][a-z0-9-]{2,79}$/.test(value); }
export function cleanText(value: unknown, max: number) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
export function cleanList(value: unknown, maxItems = 30) { return Array.isArray(value) ? value.map((item) => cleanText(item, 180)).filter(Boolean).slice(0, maxItems) : []; }
export function slugFromTitle(title: string, existing: Set<string>) { const basis = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || `project-${Date.now().toString(36)}`; let slug = basis.slice(0, 62); let count = 2; while (existing.has(slug)) { slug = `${basis.slice(0, 56)}-${count}`; count += 1; } return slug; }
export function imageUrlIsForProject(url: string, id: string) { return url.startsWith(`/portfolio/${id}/`) && !url.includes("..") && !url.includes("\\"); }
