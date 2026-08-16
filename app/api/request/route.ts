import { getProjects } from "@/app/lib/admin-store";

type RequestBody = {
  name?: unknown;
  phone?: unknown;
  email?: unknown;
  preferredContact?: unknown;
  description?: unknown;
  projectId?: unknown;
  website?: unknown;
};

const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 5;
const rateLimit = new Map<string, number[]>();
const allowedContacts = new Set(["واتساب", "تيليجرام", "اتصال هاتفي", "بريد إلكتروني"]);

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] || character);
}

function whatsappNumber(phone: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("05") && digits.length === 10) digits = `966${digits.slice(1)}`;
  else if (digits.startsWith("5") && digits.length === 9) digits = `966${digits}`;
  return digits;
}

function clientKey(request: Request) {
  return request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

function isRateLimited(key: string) {
  const now = Date.now();
  const recent = (rateLimit.get(key) || []).filter((timestamp) => now - timestamp < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) return true;
  recent.push(now);
  rateLimit.set(key, recent);
  return false;
}

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return Response.json({ error: "نوع الطلب غير مدعوم." }, { status: 415 });
  }
  if (isRateLimited(clientKey(request))) {
    return Response.json({ error: "تم إرسال عدة طلبات خلال وقت قصير. يرجى المحاولة بعد قليل." }, { status: 429 });
  }

  let body: RequestBody;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "بيانات الطلب غير صالحة." }, { status: 400 });
  }

  // Silently accept bot submissions caught by the honeypot.
  if (text(body.website, 200)) return Response.json({ ok: true });

  const name = text(body.name, 120);
  const phone = text(body.phone, 30);
  const email = text(body.email, 160);
  const preferredContact = text(body.preferredContact, 40);
  const description = text(body.description, 3000);
  const projectId = text(body.projectId, 120);
  const phoneDigits = phone.replace(/\D/g, "");
  const projects = await getProjects();
  const project = projects.find((item) => item.id === projectId);

  if (!name) return Response.json({ error: "الاسم مطلوب." }, { status: 400 });
  if (phoneDigits.length < 8 || phoneDigits.length > 15) return Response.json({ error: "رقم الجوال غير صالح." }, { status: 400 });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ error: "البريد الإلكتروني غير صالح." }, { status: 400 });
  if (!allowedContacts.has(preferredContact)) return Response.json({ error: "وسيلة التواصل غير صالحة." }, { status: 400 });
  if (description.length < 10) return Response.json({ error: "وصف الطلب مطلوب ويجب أن يكون واضحًا." }, { status: 400 });
  if (!project) return Response.json({ error: "المشروع المرجعي غير موجود." }, { status: 400 });

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return Response.json({ error: "خدمة إرسال الطلبات غير مفعلة بعد. يرجى إضافة إعدادات Telegram." }, { status: 503 });
  }

  const submittedAt = new Intl.DateTimeFormat("ar-SA", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Riyadh",
  }).format(new Date());
  const message = [
    "🔔 <b>طلب مشروع Excel جديد</b>",
    "",
    `👤 <b>الاسم:</b> ${escapeHtml(name)}`,
    `📱 <b>الجوال:</b> ${escapeHtml(phone)}`,
    `📧 <b>البريد:</b> ${escapeHtml(email || "غير محدد")}`,
    `💬 <b>التواصل المفضل:</b> ${escapeHtml(preferredContact)}`,
    "",
    "📊 <b>المشروع المرجعي:</b>",
    escapeHtml(project.title_ar),
    "",
    "📝 <b>وصف الطلب:</b>",
    escapeHtml(description),
    "",
    "🕒 <b>تاريخ الطلب:</b>",
    escapeHtml(submittedAt),
  ].join("\n");

  const waNumber = whatsappNumber(phone);
  const telegramResponse = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: message,
      parse_mode: "HTML",
      disable_web_page_preview: true,
      ...(waNumber ? { reply_markup: { inline_keyboard: [[{ text: "تواصل عبر واتساب", url: `https://wa.me/${waNumber}` }]] } } : {}),
    }),
  });

  if (!telegramResponse.ok) {
    return Response.json({ error: "تعذر إرسال الطلب إلى Telegram. تحقق من إعدادات البوت وحاول مرة أخرى." }, { status: 502 });
  }
  return Response.json({ ok: true });
}
