const COOKIE_NAME = "excel_admin_session";
const SESSION_MS = 8 * 60 * 60 * 1000;

function base64Url(value: Uint8Array) {
  let binary = "";
  for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (value.length % 4)) % 4);
  const binary = atob(normalized);
  return new Uint8Array([...binary].map((character) => character.charCodeAt(0)));
}

async function hmac(value: string, password: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}

function equal(left: Uint8Array, right: Uint8Array) {
  if (left.length !== right.length) return false;
  let result = 0;
  for (let index = 0; index < left.length; index += 1) result |= left[index] ^ right[index];
  return result === 0;
}

function cookieValue(request: Request) {
  const cookie = request.headers.get("cookie") || "";
  return cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`))?.slice(COOKIE_NAME.length + 1) || "";
}

export async function createAdminSession() {
  const password = process.env.ADMIN_PASSWORD;
  if (!password) throw new Error("ADMIN_PASSWORD is missing");
  const payload = base64Url(new TextEncoder().encode(JSON.stringify({ exp: Date.now() + SESSION_MS, nonce: crypto.randomUUID() })));
  const signature = base64Url(await hmac(payload, password));
  return `${payload}.${signature}`;
}

export async function isAdmin(request: Request) {
  const password = process.env.ADMIN_PASSWORD;
  const token = cookieValue(request);
  if (!password || !token.includes(".")) return false;
  const [payload, signature] = token.split(".");
  try {
    if (!equal(fromBase64Url(signature), await hmac(payload, password))) return false;
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(payload))) as { exp?: number };
    return typeof parsed.exp === "number" && parsed.exp > Date.now();
  } catch { return false; }
}

export function sessionCookie(token: string, request: Request) {
  const secure = new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_MS / 1000}${secure ? "; Secure" : ""}`;
}

export function expiredSessionCookie() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
}

export async function requireAdmin(request: Request) {
  return (await isAdmin(request)) ? null : Response.json({ error: "غير مصرح لك بالوصول إلى لوحة الإدارة." }, { status: 401 });
}
