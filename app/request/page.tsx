"use client";

import { FormEvent, useEffect, useState } from "react";

type Project = {
  id: string;
  title_ar: string;
  category: string;
  cover: string | null;
};

type FormValues = {
  name: string;
  phone: string;
  email: string;
  preferredContact: string;
  description: string;
  website: string;
};

const initialValues: FormValues = {
  name: "",
  phone: "",
  email: "",
  preferredContact: "",
  description: "",
  website: "",
};

function validate(values: FormValues) {
  const errors: Partial<Record<keyof FormValues, string>> = {};
  if (!values.name.trim()) errors.name = "يرجى إدخال الاسم.";
  const phoneDigits = values.phone.replace(/[^\d]/g, "");
  if (!values.phone.trim()) errors.phone = "يرجى إدخال رقم الجوال.";
  else if (phoneDigits.length < 8 || phoneDigits.length > 15) errors.phone = "يرجى إدخال رقم جوال صالح.";
  if (values.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = "يرجى إدخال بريد إلكتروني صالح.";
  if (!values.preferredContact) errors.preferredContact = "يرجى اختيار وسيلة التواصل المفضلة.";
  if (!values.description.trim()) errors.description = "يرجى وصف المشروع أو التعديلات المطلوبة.";
  else if (values.description.trim().length < 10) errors.description = "يرجى إضافة تفاصيل أكثر عن الطلب (10 أحرف على الأقل).";
  return errors;
}

export default function RequestPage() {
  const [project, setProject] = useState<Project | null>(null);
  const [projectId, setProjectId] = useState("");
  const [loadingProject, setLoadingProject] = useState(true);
  const [values, setValues] = useState<FormValues>(initialValues);
  const [errors, setErrors] = useState<Partial<Record<keyof FormValues, string>>>({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("project") || "";
    setProjectId(id);
    fetch("/api/projects")
      .then((response) => response.json())
      .then((projects: Project[]) => setProject(projects.find((item) => item.id === id) || null))
      .catch(() => setServerError("تعذر تحميل بيانات المشروع المرجعي."))
      .finally(() => setLoadingProject(false));
  }, []);

  const update = (field: keyof FormValues, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    const nextErrors = validate(values);
    setErrors(nextErrors);
    setServerError("");
    if (Object.keys(nextErrors).length || !project) {
      if (!project) setServerError("المشروع المرجعي غير موجود. ارجع إلى المعرض واختر مشروعًا من جديد.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch("/api/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, projectId }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "تعذر إرسال الطلب حاليًا. حاول مرة أخرى لاحقًا.");
      setSuccess(true);
    } catch (reason) {
      setServerError(reason instanceof Error ? reason.message : "تعذر إرسال الطلب حاليًا.");
    } finally {
      setSubmitting(false);
    }
  };

  if (success) {
    return (
      <main className="request-page success-page">
        <section className="success-card">
          <div className="success-icon">✓</div>
          <span className="request-kicker">تم إرسال الطلب</span>
          <h1>تم استلام طلبك بنجاح ✅</h1>
          <p>سأتواصل معك عبر وسيلة التواصل التي اخترتها.</p>
          <a href="/">العودة إلى المشاريع <span>←</span></a>
        </section>
      </main>
    );
  }

  return (
    <main className="request-page">
      <header className="request-header">
        <div className="request-header-inner">
          <a className="back-link" href="/">→ العودة إلى المشاريع</a>
          <span className="request-kicker">طلب مشروع Excel</span>
          <h1>دعنا نبني مشروعك القادم</h1>
          <p>أرسل احتياجك وسأتواصل معك لمناقشة التفاصيل والخطوات المناسبة.</p>
        </div>
      </header>

      <div className="request-layout">
        <aside className="reference-panel" aria-label="المشروع المرجعي">
          <span className="request-kicker">المشروع المرجعي</span>
          {loadingProject ? <div className="reference-loading">جارٍ تحميل المشروع...</div> : project ? (
            <>
              <div className="reference-image">
                {project.cover ? <img src={project.cover} alt={`معاينة ${project.title_ar}`} /> : <div className="reference-placeholder"><span>⌁</span>معاينة محمية</div>}
              </div>
              <span className="reference-category">{project.category}</span>
              <h2>{project.title_ar}</h2>
              <p>سيُرسل اسم هذا المشروع ومعرّفه تلقائيًا مع طلبك.</p>
            </>
          ) : <div className="reference-missing">لم يتم العثور على المشروع المرجعي.<br /><a href="/">اختر مشروعًا من المعرض</a></div>}
          <div className="privacy-line"><span>▣</span><p><b>بياناتك محمية</b><small>تُستخدم فقط للتواصل بخصوص هذا الطلب.</small></p></div>
        </aside>

        <section className="request-form-card">
          <div className="form-heading"><span>01</span><div><h2>بيانات التواصل</h2><p>الحقول المميزة بعلامة * مطلوبة.</p></div></div>
          <form onSubmit={submit} noValidate>
            <div className="form-grid">
              <label className="field"><span>الاسم *</span><input name="name" autoComplete="name" value={values.name} onChange={(event) => update("name", event.target.value)} aria-invalid={Boolean(errors.name)} aria-describedby="name-error" placeholder="الاسم الكامل" />{errors.name && <small id="name-error" className="field-error">{errors.name}</small>}</label>
              <label className="field"><span>رقم الجوال *</span><input name="phone" autoComplete="tel" inputMode="tel" dir="ltr" value={values.phone} onChange={(event) => update("phone", event.target.value)} aria-invalid={Boolean(errors.phone)} aria-describedby="phone-error" placeholder="05xxxxxxxx" />{errors.phone && <small id="phone-error" className="field-error">{errors.phone}</small>}</label>
              <label className="field field-wide"><span>البريد الإلكتروني <em>اختياري</em></span><input name="email" type="email" autoComplete="email" dir="ltr" value={values.email} onChange={(event) => update("email", event.target.value)} aria-invalid={Boolean(errors.email)} aria-describedby="email-error" placeholder="name@example.com" />{errors.email && <small id="email-error" className="field-error">{errors.email}</small>}</label>
            </div>

            <fieldset className="contact-options"><legend>وسيلة التواصل المفضلة *</legend><div className="contact-grid">{["واتساب", "تيليجرام", "اتصال هاتفي", "بريد إلكتروني"].map((option) => <label key={option} className={values.preferredContact === option ? "selected" : ""}><input type="radio" name="preferredContact" value={option} checked={values.preferredContact === option} onChange={(event) => update("preferredContact", event.target.value)} /><span className="radio-dot" /><b>{option}</b></label>)}</div>{errors.preferredContact && <small className="field-error">{errors.preferredContact}</small>}</fieldset>

            <label className="field description-field"><span>صف لنا المشروع أو التعديلات التي تحتاجها *</span><textarea name="description" rows={6} value={values.description} onChange={(event) => update("description", event.target.value)} aria-invalid={Boolean(errors.description)} aria-describedby="description-error" placeholder="اكتب فكرة المشروع، والمهام التي تريد تنفيذها، وأي تفاصيل مهمة..." />{errors.description && <small id="description-error" className="field-error">{errors.description}</small>}</label>

            <label className="honeypot" aria-hidden="true">اترك هذا الحقل فارغًا<input name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={(event) => update("website", event.target.value)} /></label>
            {serverError && <div className="submit-error" role="alert">{serverError}</div>}
            <button className="submit-request" type="submit" disabled={submitting || !project}>{submitting ? <><span className="button-spinner" /> جارٍ إرسال الطلب...</> : <>إرسال طلب المشروع <span>←</span></>}</button>
          </form>
        </section>
      </div>
      <footer className="request-footer">إعداد: عبدالمحسن المزيني <span>© {new Date().getFullYear()}</span></footer>
    </main>
  );
}
