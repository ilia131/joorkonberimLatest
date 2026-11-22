export type Page<T> = { count: number; next: string | null; previous: string | null; results: T[] };

let csrf: Promise<string> | undefined;
let refresh: Promise<Response> | undefined;

function csrfToken() {
  csrf ??= fetch("/api/v1/auth/csrf/", { cache: "no-store" })
    .then(async (result) => {
      if (!result.ok) throw new Error("ارتباط با سرور برقرار نشد.");
      return (await result.json()).csrfToken as string;
    })
    .catch((error) => { csrf = undefined; throw error; });
  return csrf;
}

function errorMessages(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(errorMessages);
  if (value && typeof value === "object") return Object.values(value).flatMap(errorMessages);
  return [];
}

export class APIError extends Error {
  constructor(message: string, public status: number, public details?: unknown) { super(message); }
}

export async function api<T = Record<string, unknown>>(path: string, data?: unknown, method?: string): Promise<T> {
  const verb = method || (data === undefined ? "GET" : "POST");
  const multipart = data instanceof FormData;
  const headers = new Headers();
  if (!["GET", "HEAD"].includes(verb) && path.startsWith("/v1/")) {
    headers.set("X-CSRFToken", await csrfToken());
  }
  if (data !== undefined && !multipart) headers.set("Content-Type", "application/json");
  const send = () => fetch(`/api${path}`, {
    method: verb, credentials: "same-origin", headers, cache: "no-store",
    ...(data === undefined ? {} : {body: multipart ? data : JSON.stringify(data)}),
  });
  let result = await send();
  if (result.status === 401 && path.startsWith("/v1/") && !/\/auth\/(login|register|logout|refresh)\//.test(path)) {
    if (!refresh) {
      refresh = csrfToken().then((token) => fetch("/api/v1/auth/refresh/", {
        method: "POST", headers: { "X-CSRFToken": token }, credentials: "same-origin",
      })).finally(() => { refresh = undefined; });
    }
    if ((await refresh).ok) result = await send();
  }
  if (result.status === 204) return undefined as T;
  const body: unknown = await result.json().catch(() => null);
  if (!result.ok) throw new APIError(errorMessages(body).join("؛ ") || "ثبت درخواست انجام نشد.", result.status, body);
  return body as T;
}
