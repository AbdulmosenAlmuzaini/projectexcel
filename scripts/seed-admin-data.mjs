import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(root, "data");
const projectsPath = path.join(dataDir, "projects.json");
const settingsPath = path.join(dataDir, "site-settings.json");
const backupDir = path.join(dataDir, "backups");

const defaults = {
  siteName: "معرض مشاريع Excel",
  heroTitle: "معرض مشاريع Excel",
  heroDescription: "نماذج من مشاريع Excel والأنظمة ولوحات المعلومات التي تم تنفيذها.",
  ownerName: "عبدالمحسن المزيني",
  footerText: "إعداد: عبدالمحسن المزيني",
};

await fs.mkdir(backupDir, { recursive: true });
try { await fs.access(projectsPath); } catch { await fs.copyFile(path.join(root, "public", "data", "projects.json"), projectsPath); }
try { await fs.access(settingsPath); } catch { await fs.writeFile(settingsPath, JSON.stringify(defaults, null, 2), "utf8"); }
