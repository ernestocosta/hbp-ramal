import { useCallback, useEffect, useState } from "react";
import { ApiError, login as apiLogin, me as apiMe, type AuthUser } from "@/lib/api";
import { clearToken, getToken, saveToken } from "@/lib/auth-storage";

/**
 * Autenticação via Active Directory (AD/LDAP).
 * O servidor valida usuário/senha no AD (com fallback local temporário
 * "dti") e devolve um token de sessão (JWT) — igual ao Patrimônio TI.
 */
export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [carregado, setCarregado] = useState(false);

  useEffect(() => {
    let ativo = true;
    (async () => {
      const token = getToken();
      if (!token) {
        if (ativo) setCarregado(true);
        return;
      }
      try {
        const { user: sessionUser } = await apiMe();
        if (ativo) setUser(sessionUser);
      } catch {
        clearToken();
      } finally {
        if (ativo) setCarregado(true);
      }
    })();
    return () => {
      ativo = false;
    };
  }, []);

  const login = useCallback(async (username: string, password: string, remember: boolean) => {
    try {
      const { token, user: loggedUser } = await apiLogin(username, password);
      saveToken(token, remember);
      setUser(loggedUser);
      return { ok: true as const };
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Erro ao conectar com o servidor.";
      return { ok: false as const, error: message };
    }
  }, []);

  const logout = useCallback(() => {
    clearToken();
    setUser(null);
  }, []);

  return { user, isAdmin: !!user, carregado, login, logout };
}
