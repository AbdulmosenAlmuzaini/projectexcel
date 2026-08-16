"use client";

import { useEffect, useMemo, useState } from "react";

type Privacy = {
  needs_data_cleaning_before_publication?: boolean;
  sensitive_sheets_excluded_from_previews?: string[];
};

type Project = {
  id: string;
  title_ar: string;
  category: string;
  description_ar: string;
  cover: string | null;
  previews: string[];
  features: string[];
  sheets: string[];
  score?: number;
  privacy?: Privacy;
};

type SiteSettings = { siteName: string; heroTitle: string; heroDescription: string; ownerName: string; footerText: string };

const defaultSettings: SiteSettings = {
  siteName: "معرض مشاريع Excel",
  heroTitle: "معرض مشاريع Excel",
  heroDescription: "نماذج من مشاريع Excel والأنظمة ولوحات المعلومات التي تم تنفيذها.",
  ownerName: "عبدالمحسن المزيني",
  footerText: "إعداد: عبدالمحسن المزيني",
};

function ExcelMark({ privateMode = false }: { privateMode?: boolean }) {
  return (
    <div className={`excel-mark ${privateMode ? "private" : ""}`} aria-hidden="true">
      <span>{privateMode ? "⌁" : "X"}</span>
    </div>
  );
}

function Score({ value }: { value?: number }) {
  if (value == null) return null;
  return <span className="score" aria-label={`التقييم ${value} من 10`}><b>{value}</b><small>/10</small></span>;
}

export function PortfolioApp() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("الكل");
  const [selected, setSelected] = useState<Project | null>(null);
  const [lightbox, setLightbox] = useState<number | null>(null);

  useEffect(() => {
    Promise.all([fetch("/api/projects"), fetch("/api/site-settings")])
      .then(async ([projectsResponse, settingsResponse]) => {
        if (!projectsResponse.ok || !settingsResponse.ok) throw new Error("تعذر تحميل بيانات المشاريع");
        setProjects(await projectsResponse.json());
        setSiteSettings(await settingsResponse.json());
      })
      .catch((reason) => setError(reason instanceof Error ? reason.message : "حدث خطأ غير متوقع"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (lightbox !== null) setLightbox(null);
        else setSelected(null);
      }
      if (lightbox !== null && selected?.previews.length) {
        if (event.key === "ArrowLeft") setLightbox((lightbox + 1) % selected.previews.length);
        if (event.key === "ArrowRight") setLightbox((lightbox - 1 + selected.previews.length) % selected.previews.length);
      }
    };
    window.addEventListener("keydown", onKey);
    document.body.classList.toggle("modal-open", Boolean(selected));
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, lightbox]);

  const categories = useMemo(
    () => ["الكل", ...Array.from(new Set(projects.map((project) => project.category)))],
    [projects],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return projects.filter((project) => {
      const matchesCategory = category === "الكل" || project.category === category;
      const haystack = [project.title_ar, project.category, project.description_ar, ...project.features, ...project.sheets]
        .join(" ")
        .toLowerCase();
      return matchesCategory && (!needle || haystack.includes(needle));
    });
  }, [projects, query, category]);

  const openProject = (project: Project) => {
    setSelected(project);
    setLightbox(null);
  };

  return (
    <main>
      <header className="hero">
        <div className="hero-orb hero-orb-one" />
        <div className="hero-orb hero-orb-two" />
        <div className="hero-inner">
          <div className="brand-chip"><ExcelMark /><span>{siteSettings.siteName}</span></div>
          <h1>{siteSettings.heroTitle}</h1>
          <p>{siteSettings.heroDescription}</p>
          <div className="hero-stats" aria-label="ملخص المعرض">
            <span><b>{projects.length}</b> مشاريع مختارة</span>
            <i />
            <span>حلول عملية قابلة للتطوير</span>
          </div>
        </div>
      </header>

      <section className="portfolio-section" aria-labelledby="projects-heading">
        <div className="section-heading">
          <div>
            <span className="eyebrow">أعمال مختارة</span>
            <p className="section-intro" id="projects-heading">استعرض الأنظمة ولوحات التحكم والتقارير، وافتح أي مشروع لرؤية تفاصيله.</p>
          </div>
        </div>

        <div className="controls">
          <label className="search-box">
            <span aria-hidden="true">⌕</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث عن مشروع..." aria-label="ابحث عن مشروع" />
            {query && <button onClick={() => setQuery("")} aria-label="مسح البحث">×</button>}
          </label>
          <div className="filters" aria-label="تصفية حسب التصنيف">
            {categories.map((item) => (
              <button key={item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>
            ))}
          </div>
        </div>

        {loading && <div className="status-card"><span className="loader" /> جارٍ تحميل المشاريع...</div>}
        {error && <div className="status-card error">{error}</div>}
        {!loading && !error && (
          <>
            <div className="result-count">عرض <b>{filtered.length}</b> من {projects.length} مشاريع</div>
            <div className="projects-grid">
              {filtered.map((project, index) => (
                <article
                  className="project-card"
                  key={project.id}
                  style={{ "--delay": `${index * 45}ms` } as React.CSSProperties}
                  onClick={() => openProject(project)}
                >
                  <button className="card-hit" aria-label={`عرض مشروع ${project.title_ar}`} />
                  <div className="card-media">
                    {project.cover ? (
                      <img src={project.cover} alt={`معاينة ${project.title_ar}`} loading="lazy" />
                    ) : (
                      <div className="privacy-placeholder"><ExcelMark privateMode /><strong>معاينة محمية</strong><span>حفاظًا على خصوصية البيانات</span></div>
                    )}
                    <div className="category-badge">{project.category}</div>
                    <Score value={project.score} />
                  </div>
                  <div className="card-content">
                    <h3>{project.title_ar}</h3>
                    <p>{project.description_ar}</p>
                    <div className="card-meta"><span>▦ {project.sheets.length} أوراق عمل</span><span>{project.previews.length ? `◫ ${project.previews.length} صور` : "⌁ خاص"}</span></div>
                    <div className="card-link">عرض المشروع <span>←</span></div>
                  </div>
                </article>
              ))}
            </div>
            {!filtered.length && <div className="empty-state"><ExcelMark /><h3>لا توجد نتائج مطابقة</h3><p>جرّب كلمة بحث أخرى أو اختر تصنيفًا مختلفًا.</p><button onClick={() => { setQuery(""); setCategory("الكل"); }}>عرض كل المشاريع</button></div>}
          </>
        )}
      </section>

      <footer><div className="footer-mark"><ExcelMark /></div><p>{siteSettings.footerText}</p><span>© {new Date().getFullYear()}</span></footer>

      {selected && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
          <section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <button className="close-button" onClick={() => setSelected(null)} aria-label="إغلاق التفاصيل">×</button>
            <div className="modal-header">
              <div><span className="eyebrow">{selected.category}</span><h2 id="modal-title">{selected.title_ar}</h2><p>{selected.description_ar}</p></div>
              <Score value={selected.score} />
            </div>
            <div className="modal-columns">
              <div className="detail-block"><h3>أبرز الميزات</h3><ul>{selected.features.length ? selected.features.map((feature) => <li key={feature}><span>✓</span>{feature}</li>) : <li>تفاصيل الميزات قيد التوثيق.</li>}</ul></div>
              <div className="detail-block"><h3>أوراق العمل</h3><div className="sheet-tags">{selected.sheets.map((sheet) => <span key={sheet}>{sheet}</span>)}</div></div>
            </div>
            <div className="gallery-heading"><div><span className="eyebrow">معرض المشروع</span><h3>لقطات من النظام</h3></div>{selected.previews.length > 0 && <span>{selected.previews.length} صور</span>}</div>
            {selected.previews.length ? (
              <div className="gallery-grid">{selected.previews.map((image, index) => <button key={image} onClick={() => setLightbox(index)} aria-label={`فتح الصورة ${index + 1}`}><img src={image} alt={`لقطة ${index + 1} من ${selected.title_ar}`} /></button>)}</div>
            ) : (
              <div className="private-notice"><ExcelMark privateMode /><div><h3>المعاينة غير متاحة حفاظًا على خصوصية البيانات.</h3><p>يحتوي هذا المشروع على بيانات مرتبطة بالأفراد، لذلك لم تُنشر لقطات الشاشة.</p></div></div>
            )}
            <div className="modal-footer"><div><b>هل تحتاج نظامًا مشابهًا؟</b><span>يمكن تخصيص الفكرة بما يناسب احتياجك.</span></div><a className="request-button" href={`/request?project=${encodeURIComponent(selected.id)}`}>اطلب مشروعًا مشابهًا <span>←</span></a></div>
          </section>
        </div>
      )}

      {selected && lightbox !== null && selected.previews[lightbox] && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="عارض الصور" onMouseDown={(event) => { if (event.target === event.currentTarget) setLightbox(null); }}>
          <button className="lightbox-close" onClick={() => setLightbox(null)} aria-label="إغلاق معرض الصور">×</button>
          {selected.previews.length > 1 && <button className="lightbox-nav previous" onClick={() => setLightbox((lightbox - 1 + selected.previews.length) % selected.previews.length)} aria-label="الصورة السابقة">→</button>}
          <figure><img src={selected.previews[lightbox]} alt={`الصورة ${lightbox + 1} من ${selected.title_ar}`} /><figcaption>{selected.title_ar} — {lightbox + 1} / {selected.previews.length}</figcaption></figure>
          {selected.previews.length > 1 && <button className="lightbox-nav next" onClick={() => setLightbox((lightbox + 1) % selected.previews.length)} aria-label="الصورة التالية">←</button>}
        </div>
      )}
    </main>
  );
}
