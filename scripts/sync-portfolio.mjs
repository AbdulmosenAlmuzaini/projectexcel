import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(here, "..");
const portfolioRoot = path.resolve(projectRoot, "..", "Excel-Portfolio");
const outputRoot = path.join(projectRoot, "public", "portfolio");
const fontsRoot = path.join(projectRoot, "public", "fonts");
const sourceProjects = JSON.parse(await fs.readFile(path.join(portfolioRoot, "projects.json"), "utf8"));
const entries = await fs.readdir(portfolioRoot, { withFileTypes: true });
const folderById = new Map();

for (const entry of entries) {
  if (!entry.isDirectory()) continue;
  try {
    const project = JSON.parse(await fs.readFile(path.join(portfolioRoot, entry.name, "project.json"), "utf8"));
    folderById.set(project.id, entry.name);
  } catch {
    // Ignore folders that are not portfolio projects.
  }
}

await fs.mkdir(outputRoot, { recursive: true });
await fs.mkdir(fontsRoot, { recursive: true });
for (const weight of [400, 600, 700, 800]) {
  await fs.copyFile(
    path.join(projectRoot, "node_modules", "@fontsource", "cairo", "files", `cairo-arabic-${weight}-normal.woff2`),
    path.join(fontsRoot, `cairo-${weight}.woff2`),
  );
}
const webProjects = [];
let copiedImages = 0;

for (const project of sourceProjects) {
  const sourceFolder = folderById.get(project.id);
  if (!sourceFolder) throw new Error(`No project folder found for ${project.id}`);
  const targetDir = path.join(outputRoot, project.id);
  await fs.mkdir(targetDir, { recursive: true });
  const previews = [];
  for (const preview of project.previews || []) {
    const source = path.join(portfolioRoot, sourceFolder, ...preview.split("/"));
    const filename = path.basename(preview);
    await fs.copyFile(source, path.join(targetDir, filename));
    previews.push(`/portfolio/${project.id}/${filename}`);
    copiedImages += 1;
  }
  webProjects.push({
    ...project,
    cover: previews[0] || null,
    previews,
    source: undefined,
  });
}

await fs.mkdir(path.join(projectRoot, "public", "data"), { recursive: true });
await fs.writeFile(
  path.join(projectRoot, "public", "data", "projects.json"),
  JSON.stringify(webProjects, null, 2),
  "utf8",
);
console.log(`Synced ${webProjects.length} projects and ${copiedImages} preview images.`);
