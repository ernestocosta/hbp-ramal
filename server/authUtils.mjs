/**
 * server/authUtils.mjs — Emissão e verificação de tokens JWT de sessão.
 */
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || (() => { throw new Error("JWT_SECRET nao definido no .env"); })();
const EXPIRES_IN = "12h";

export function signToken(payload) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: EXPIRES_IN });
}

export function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET);
}

/**
 * Extrai e valida o usuário autenticado a partir do header Authorization.
 * Retorna o payload do token, ou null se ausente/inválido.
 */
export function getAuthUser(req) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return null;
  const token = header.slice(7);
  try {
    return verifyToken(token);
  } catch {
    return null;
  }
}
