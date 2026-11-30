import { getToken } from "@/lib/auth-storage";

export interface Ramal {
  id: string;
  setor: string;
  ramal: string;
  ramal_externo: string | null;
}

export interface AuthUser {
  username: string;
  fullName: string;
  email: string | null;
  department: string | null;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(url: string, options?: RequestInit, auth = false): Promise<T> {
  const headers: HeadersInit = {
    "Content-Type": "application/json",
    ...(options?.headers ?? {}),
  };

  if (auth) {
    const token = getToken();
    if (token) (headers as Record<string, string>).Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, { ...options, headers });
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(payload?.error || "Erro ao comunicar com o servidor.", response.status);
  }

  return payload as T;
}

// ── Ramais ───────────────────────────────────────────────────────────────

export async function listarRamais(): Promise<Ramal[]> {
  return request<Ramal[]>("/api/ramais");
}

export async function criarRamal(payload: Omit<Ramal, "id">): Promise<Ramal> {
  return request<Ramal>(
    "/api/ramais",
    { method: "POST", body: JSON.stringify(payload) },
    true,
  );
}

export async function atualizarRamal(id: string, payload: Omit<Ramal, "id">): Promise<Ramal> {
  return request<Ramal>(
    `/api/ramais/${id}`,
    { method: "PUT", body: JSON.stringify(payload) },
    true,
  );
}

export async function excluirRamal(id: string): Promise<{ ok: true }> {
  return request<{ ok: true }>(`/api/ramais/${id}`, { method: "DELETE" }, true);
}

// ── Autenticação (AD) ───────────────────────────────────────────────────

export async function login(
  username: string,
  password: string,
): Promise<{ token: string; user: AuthUser }> {
  return request<{ token: string; user: AuthUser }>("/api/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export async function me(): Promise<{ user: AuthUser }> {
  return request<{ user: AuthUser }>("/api/me", {}, true);
}
