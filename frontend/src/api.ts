export interface CardLink {
  label: string;
  url: string;
}
export interface Card {
  id?: string;
  assetId: string;
  imageUrl: string;
  alt: string;
  description: string;
  links: CardLink[];
}
export interface Issue {
  id: string;
  title: string;
  year: number;
  month: number;
  description: string;
  published: boolean;
  cards: Card[];
  updatedAt: string;
}
export type IssueInput = Omit<Issue, "id" | "updatedAt">;
export const demoMode = import.meta.env.VITE_DEMO_MODE === "true";
const demoIssue: Issue = {
  id: "sample-december-2026",
  title: "12월 월간샤인",
  year: 2026,
  month: 12,
  description:
    "한 해의 마지막 달, 우리 가운데 오신 빛을 기억하며. 함께 기도하고, 함께 걸어가는 샤인의 12월 이야기를 만나보세요.",
  published: true,
  updatedAt: "2026-11-30T00:00:00Z",
  cards: ["12월 월간샤인 표지", "샤인 기도제목", "사랑애 나눔"].map(
    (alt, i) => ({
      assetId: `sample-${i + 1}`,
      imageUrl: `/samples/0${i + 1}.jpg`,
      alt,
      description: "",
      links: [],
    }),
  ),
};
let token = sessionStorage.getItem("shine-token");
export function setToken(value: string | null) {
  token = value;
  if (value) sessionStorage.setItem("shine-token", value);
  else sessionStorage.removeItem("shine-token");
}
export function hasToken() {
  return Boolean(token);
}
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      headers,
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      "서버에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.",
      0,
    );
  }
  if (!response.ok) {
    let message = "요청을 처리하지 못했어요. 다시 시도해 주세요.";
    try {
      const body = await response.json();
      message = body.message || message;
    } catch {
      /* proxy error */
    }
    if (response.status === 401 && path !== "/auth/login") {
      setToken(null);
      message =
        "로그인이 필요하거나 세션이 만료되었어요. 다시 로그인해 주세요.";
    }
    throw new ApiError(message, response.status);
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}
export const api = {
  issues: (admin = false): Promise<Issue[]> =>
    demoMode && !admin
      ? Promise.resolve([demoIssue])
      : request(admin ? "/admin/issues" : "/issues"),
  issue: (id: string, admin = false): Promise<Issue> =>
    demoMode && !admin
      ? id === demoIssue.id
        ? Promise.resolve(demoIssue)
        : Promise.reject(new ApiError("매거진을 찾을 수 없어요.", 404))
      : request(`${admin ? "/admin" : ""}/issues/${id}`),
  login: async (password: string) => {
    const result = await request<{ token: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ password }),
    });
    setToken(result.token);
  },
  logout: async () => {
    try {
      await request("/admin/logout", { method: "POST" });
    } finally {
      setToken(null);
    }
  },
  save: (id: string | undefined, issue: IssueInput): Promise<Issue> =>
    request(`/admin/issues${id ? `/${id}` : ""}`, {
      method: id ? "PUT" : "POST",
      body: JSON.stringify(issue),
    }),
  delete: (id: string): Promise<void> =>
    request(`/admin/issues/${id}`, { method: "DELETE" }),
  upload: (file: File): Promise<{ id: string; imageUrl: string }> => {
    const form = new FormData();
    form.append("file", file);
    return request("/admin/assets", { method: "POST", body: form });
  },
};
