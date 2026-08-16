"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";

type Project = { id: string; title_ar: string; category: string; description_ar: string; cover: string | null; previews: string[]; features: string[]; sheets: string[]; score?: number };
type Settings = { siteName: string; heroTitle: string; heroDescription: string; ownerName: string; footerText: string; telegramEnabled?: boolean };
type View = "home" | "projects" | "add" | "images" | "requests" | "settings";
type Editor = { id?: string; title_ar: string; category: string; description_ar: string; features: string; sheets: string; score: string };
const blankEditor: Editor = { title_ar: "", category: "", description_ar: "", features: "", sheets: "", score: "7" };
const makeEditor = (project?: Project): Editor => project ? { id: project.id, title_ar: project.title_ar, category: project.category, description_ar: project.description_ar, features: project.features.join("\n"), sheets: project.sheets.join("\n"), score: String(project.score ?? 7) } : blankEditor;
const splitLines = (value: string) => value.split("\n").map((item) => item.trim()).filter(Boolean);

function Icon({ children }: { children: string }) { return <span className="admin-icon" aria-hidden="true">{children}</span>; }

export default function AdminPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<View>("home");
  const [projects, setProjects] = useState<Project[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [editor, setEditor] = useState<Editor>(blankEditor);
  const [editing, setEditing] = useState<Project | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [confirmTarget, setConfirmTarget] = useState<Project | null>(null);

  const stats = useMemo(() => ({ projects: projects.length, images: projects.reduce((total, project) => total + project.previews.length, 0), categories: new Set(projects.map((project) => project.category)).size, protected: projects.filter((project) => !project.previews.length).length }), [projects]);

  const request = async (url: string, options?: RequestInit) => {
    const response = await fetch(url, { ...options, headers: { ...(options?.body instanceof FormData ? {} : { "Content-Type": "application/json" }), ...(options?.headers || {}) } });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || "تعذر إتمام العملية.");
    return body;
  };

  const load = async () => {
    const [projectData, settingsData] = await Promise.all([request("/api/admin/projects"), request("/api/admin/settings")]);
    setProjects(projectData); setSettings(settingsData);
  };

  useEffect(() => {
    fetch("/api/admin/session").then((response) => response.json()).then(async (data) => { setAuthenticated(Boolean(data.authenticated)); if (data.authenticated) await load(); }).catch(() => setAuthenticated(false));
  }, []);

  const login = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setLoginError("");
    try { await request("/api/admin/login", { method: "POST", body: JSON.stringify({ password }) }); setPassword(""); setAuthenticated(true); await load(); }
    catch (reason) { setLoginError(reason instanceof Error ? reason.message : "تعذر تسجيل الدخول."); }
    finally { setBusy(false); }
  };

  const logout = async () => { await fetch("/api/admin/logout", { method: "POST" }); setAuthenticated(false); setProjects([]); setSettings(null); setView("home"); };
  const chooseView = (next: View) => { setNotice(""); setError(""); setView(next); if (next === "add") { setEditing(null); setEditor(blankEditor); setFiles([]); } };
  const openEdit = (project: Project, imagesOnly = false) => { setEditing(project); setEditor(makeEditor(project)); setFiles([]); setNotice(""); setError(""); setView(imagesOnly ? "images" : "add"); };
  const updateEditor = (field: keyof Editor, value: string) => setEditor((current) => ({ ...current, [field]: value }));

  const uploadFiles = async (projectId: string, chosen: File[]) => {
    if (!chosen.length) return null;
    const form = new FormData(); chosen.forEach((file) => form.append("images", file));
    return request(`/api/admin/projects/${encodeURIComponent(projectId)}/images`, { method: "POST", body: form });
  };

  const saveProject = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setNotice(""); setError("");
    const payload = { title_ar: editor.title_ar, category: editor.category, description_ar: editor.description_ar, features: splitLines(editor.features), sheets: splitLines(editor.sheets), score: Number(editor.score) };
    try {
      const saved = editing ? await request(`/api/admin/projects/${encodeURIComponent(editing.id)}`, { method: "PATCH", body: JSON.stringify(payload) }) : await request("/api/admin/projects", { method: "POST", body: JSON.stringify(payload) });
      const upload = await uploadFiles(saved.id, files); const finalProject = upload?.project || saved;
      await load(); setEditing(finalProject); setEditor(makeEditor(finalProject)); setFiles([]); setNotice(editing ? "تم حفظ تعديلات المشروع." : "تمت إضافة المشروع. يمكنك الآن إدارة صوره."); setView(editing ? "projects" : "images");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر حفظ المشروع."); }
    finally { setBusy(false); }
  };

  const refreshCurrent = (project: Project) => { setEditing(project); setEditor(makeEditor(project)); setProjects((current) => current.map((item) => item.id === project.id ? project : item)); };
  const patchImages = async (project: Project, nextPreviews: string[], nextCover: string | null) => { const updated = await request(`/api/admin/projects/${encodeURIComponent(project.id)}`, { method: "PATCH", body: JSON.stringify({ previews: nextPreviews, cover: nextCover }) }); refreshCurrent(updated); return updated as Project; };
  const uploadMore = async (event: ChangeEvent<HTMLInputElement>) => { const chosen = Array.from(event.target.files || []); if (!editing || !chosen.length) return; setBusy(true); setError(""); try { const result = await uploadFiles(editing.id, chosen); refreshCurrent(result.project); setNotice("تم رفع الصور بنجاح."); } catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر رفع الصور."); } finally { setBusy(false); event.target.value = ""; } };
  const removeImage = async (project: Project, url: string) => { setBusy(true); setError(""); try { const filename = url.split("/").pop() || ""; const result = await request(`/api/admin/projects/${encodeURIComponent(project.id)}/images/${encodeURIComponent(filename)}`, { method: "DELETE" }); refreshCurrent(result.project); setNotice("تم حذف الصورة من المعرض."); } catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر حذف الصورة."); } finally { setBusy(false); } };
  const reorderImage = async (project: Project, index: number, direction: -1 | 1) => { const target = index + direction; if (target < 0 || target >= project.previews.length) return; const previews = [...project.previews]; [previews[index], previews[target]] = [previews[target], previews[index]]; await patchImages(project, previews, project.cover); };
  const setCover = async (project: Project, cover: string) => { await patchImages(project, project.previews, cover); setNotice("تم تحديد صورة الغلاف."); };
  const deleteProject = async () => { if (!confirmTarget) return; setBusy(true); try { await request(`/api/admin/projects/${encodeURIComponent(confirmTarget.id)}`, { method: "DELETE" }); setConfirmTarget(null); await load(); setNotice("تم حذف المشروع من المعرض فقط."); setView("projects"); } catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر حذف المشروع."); } finally { setBusy(false); } };
  const saveSettings = async (event: FormEvent) => { event.preventDefault(); if (!settings) return; setBusy(true); setError(""); try { const saved = await request("/api/admin/settings", { method: "PATCH", body: JSON.stringify(settings) }); setSettings(saved); setNotice("تم حفظ إعدادات الموقع."); } catch (reason) { setError(reason instanceof Error ? reason.message : "تعذر حفظ الإعدادات."); } finally { setBusy(false); } };

  if (authenticated === null) return <main className="admin-loading"><span className="loader" />جارٍ التحقق من الجلسة...</main>;
  if (!authenticated) return <main className="admin-login-page"><section className="admin-login-card"><div className="admin-login-mark">X</div><span>Excel Portfolio</span><h1>لوحة الإدارة</h1><p>أدخل الرقم السري للوصول إلى إدارة المعرض.</p><form onSubmit={login}><label>الرقم السري<input type="password" inputMode="numeric" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" placeholder="••••••••••" /></label>{loginError && <div className="admin-form-error">{loginError}</div>}<button disabled={busy}>{busy ? "جارٍ التحقق..." : "دخول"}</button></form></section></main>;

  const nav = [{ id: "home" as View, label: "الرئيسية", icon: "▦" }, { id: "projects" as View, label: "المشاريع", icon: "▤" }, { id: "add" as View, label: "إضافة مشروع", icon: "+" }, { id: "images" as View, label: "الصور", icon: "▧" }, { id: "requests" as View, label: "الطلبات", icon: "◌" }, { id: "settings" as View, label: "الإعدادات", icon: "⚙" }];
  const activeProject = editing && projects.find((item) => item.id === editing.id) || editing;
  return <main className="admin-app"><aside className="admin-sidebar"><a href="/" className="admin-brand"><span>X</span><b>Excel Admin</b></a><nav>{nav.map((item) => <button key={item.id} className={view === item.id ? "active" : ""} onClick={() => chooseView(item.id)}><Icon>{item.icon}</Icon>{item.label}</button>)}</nav><button className="logout-button" onClick={logout}><Icon>↪</Icon>تسجيل الخروج</button></aside><section className="admin-main"><header className="admin-topbar"><div><span>لوحة الإدارة</span><h1>{view === "home" ? "نظرة عامة" : view === "projects" ? "إدارة المشاريع" : view === "add" ? (editing ? "تعديل المشروع" : "إضافة مشروع") : view === "images" ? "إدارة الصور" : view === "requests" ? "الطلبات" : "إعدادات الموقع"}</h1></div><a href="/" target="_blank" rel="noreferrer">فتح المعرض ↗</a></header>{notice && <div className="admin-notice">✓ {notice}</div>}{error && <div className="admin-form-error admin-page-error">{error}</div>}
    {view === "home" && <section><div className="admin-stat-grid"><AdminStat label="عدد المشاريع" value={stats.projects} icon="▤" /><AdminStat label="صور المعاينة" value={stats.images} icon="▧" /><AdminStat label="التصنيفات" value={stats.categories} icon="◈" /><AdminStat label="بدون معاينة" value={stats.protected} icon="⌁" /></div><div className="admin-panel quick-panel"><div><span className="admin-kicker">إدارة سريعة</span><h2>ابدأ من المكان المناسب</h2><p>أضف مشروعًا جديدًا أو حدّث المحتوى والصور الموجودة في المعرض.</p></div><div><button onClick={() => chooseView("add")}>إضافة مشروع +</button><button className="secondary" onClick={() => chooseView("projects")}>إدارة المشاريع</button></div></div></section>}
    {view === "projects" && <section className="admin-projects"><div className="admin-panel-title"><div><span className="admin-kicker">المعرض الحالي</span><h2>كل المشاريع</h2></div><button onClick={() => chooseView("add")}>+ إضافة مشروع</button></div><div className="admin-project-grid">{projects.map((project) => <article key={project.id} className="admin-project-card"><div className="admin-project-image">{project.cover ? <img src={project.cover} alt="" /> : <span>⌁</span>}</div><div><span className="admin-category">{project.category}</span><h3>{project.title_ar}</h3><p><b>{project.score ?? "—"}/10</b> · {project.previews.length} صور</p></div><div className="admin-card-actions"><button onClick={() => openEdit(project)}>تعديل</button><button onClick={() => openEdit(project, true)}>إدارة الصور</button><button className="danger-text" onClick={() => setConfirmTarget(project)}>حذف</button></div></article>)}</div></section>}
    {view === "add" && <section className="admin-editor"><form className="admin-panel editor-form" onSubmit={saveProject}><div className="admin-panel-title"><div><span className="admin-kicker">{editing ? editing.id : "مشروع جديد"}</span><h2>{editing ? "تعديل بيانات المشروع" : "بيانات المشروع الجديد"}</h2></div>{editing && <button type="button" className="secondary" onClick={() => openEdit(editing, true)}>إدارة الصور</button>}</div><div className="admin-fields"><label>اسم المشروع *<input value={editor.title_ar} onChange={(event) => updateEditor("title_ar", event.target.value)} /></label><label>التصنيف *<input value={editor.category} onChange={(event) => updateEditor("category", event.target.value)} /></label><label className="wide">الوصف *<textarea rows={4} value={editor.description_ar} onChange={(event) => updateEditor("description_ar", event.target.value)} /></label><label>التقييم (1 - 10) *<input type="number" min="1" max="10" value={editor.score} onChange={(event) => updateEditor("score", event.target.value)} /></label><label>صور المشروع {editing ? "(إضافة صور جديدة)" : "(اختياري)"}<input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={(event) => setFiles(Array.from(event.target.files || []))} /><small>PNG / JPG / WEBP حتى 8MB للصورة.</small></label><label className="wide">المميزات (ميزة في كل سطر)<textarea rows={5} value={editor.features} onChange={(event) => updateEditor("features", event.target.value)} /></label><label className="wide">أسماء أوراق العمل (اسم في كل سطر)<textarea rows={5} value={editor.sheets} onChange={(event) => updateEditor("sheets", event.target.value)} /></label></div><div className="editor-footer"><button type="button" className="secondary" onClick={() => chooseView("projects")}>إلغاء</button><button disabled={busy}>{busy ? "جارٍ الحفظ..." : editing ? "حفظ التعديلات" : "إضافة المشروع"}</button></div></form></section>}
    {view === "images" && <section className="admin-images">{activeProject ? <div className="admin-panel"><div className="admin-panel-title"><div><span className="admin-kicker">{activeProject.category}</span><h2>صور: {activeProject.title_ar}</h2></div><label className="upload-button">رفع صور<input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={uploadMore} disabled={busy} /></label></div><p className="panel-help">اختر الغلاف، غيّر الترتيب، أو احذف الصور من هذا المشروع فقط.</p>{activeProject.previews.length ? <div className="image-manager-grid">{activeProject.previews.map((image, index) => <article key={image} className={activeProject.cover === image ? "managed-image is-cover" : "managed-image"}><img src={image} alt={`صورة ${index + 1}`} /><div className="image-tag">{activeProject.cover === image ? "صورة الغلاف" : `صورة ${index + 1}`}</div><div className="image-actions"><button onClick={() => setCover(activeProject, image)} disabled={activeProject.cover === image}>تحديد كغلاف</button><button onClick={() => reorderImage(activeProject, index, -1)} disabled={!index}>↑</button><button onClick={() => reorderImage(activeProject, index, 1)} disabled={index === activeProject.previews.length - 1}>↓</button><button className="danger-text" onClick={() => removeImage(activeProject, image)}>حذف</button></div></article>)}</div> : <div className="admin-empty">لا توجد صور بعد. ارفع أول صورة للمشروع.</div>}</div> : <div className="admin-empty">اختر مشروعًا من قسم المشاريع لإدارة صوره.</div>}</section>}
    {view === "requests" && <section className="admin-panel requests-panel"><span className="admin-kicker">الطلبات</span><h2>الطلبات يتم إرسالها حاليًا عبر Telegram.</h2><p>سنضيف قاعدة بيانات للطلبات لاحقًا لعرضها وإدارتها داخل اللوحة.</p></section>}
    {view === "settings" && settings && <section className="admin-settings"><form className="admin-panel editor-form" onSubmit={saveSettings}><div className="admin-panel-title"><div><span className="admin-kicker">إعدادات الواجهة</span><h2>هوية الموقع</h2></div><span className={settings.telegramEnabled ? "telegram-status on" : "telegram-status"}>Telegram: {settings.telegramEnabled ? "مفعّل" : "غير مفعّل"}</span></div><div className="admin-fields"><label>اسم الموقع<input value={settings.siteName} onChange={(event) => setSettings({ ...settings, siteName: event.target.value })} /></label><label>اسم صاحب الموقع<input value={settings.ownerName} onChange={(event) => setSettings({ ...settings, ownerName: event.target.value })} /></label><label className="wide">العنوان الرئيسي<input value={settings.heroTitle} onChange={(event) => setSettings({ ...settings, heroTitle: event.target.value })} /></label><label className="wide">الوصف الرئيسي<textarea rows={4} value={settings.heroDescription} onChange={(event) => setSettings({ ...settings, heroDescription: event.target.value })} /></label><label className="wide">نص Footer<input value={settings.footerText} onChange={(event) => setSettings({ ...settings, footerText: event.target.value })} /></label></div><div className="editor-footer"><button disabled={busy}>{busy ? "جارٍ الحفظ..." : "حفظ الإعدادات"}</button></div></form></section>}
  </section>{confirmTarget && <div className="admin-confirm-backdrop"><section className="admin-confirm"><span>⚠</span><h2>هل أنت متأكد من حذف هذا المشروع من المعرض؟</h2><p>سيُحذف «{confirmTarget.title_ar}» من بيانات المعرض فقط، ولن يتأثر ملف Excel الأصلي.</p><div><button className="secondary" onClick={() => setConfirmTarget(null)}>إلغاء</button><button className="danger-button" disabled={busy} onClick={deleteProject}>حذف المشروع</button></div></section></div>}</main>;
}

function AdminStat({ label, value, icon }: { label: string; value: number; icon: string }) { return <article className="admin-stat"><span><Icon>{icon}</Icon></span><b>{value}</b><p>{label}</p></article>; }
