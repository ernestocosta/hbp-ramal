/**
 * server.mjs — Servidor de produção para o Ramal Fácil.
 * - Serve arquivos estáticos de dist/client/
 * - Expõe API local em /api usando PostgreSQL
 * - Autentica via Active Directory (LDAP), com fallback local temporário
 * - Delega o restante ao handler SSR do TanStack Start
 */

import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import bcrypt from "bcryptjs";

import { authenticateAD } from "./server/adAuth.mjs";
import { signToken, getAuthUser } from "./server/authUtils.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.join(__dirname, "dist", "client");
const port = Number(process.env.PORT ?? 80);
const { Pool } = pg;

const AD_ENABLED = process.env.AD_ENABLED !== "false";
// Senha do usuário local temporário "dti" (fallback enquanto o AD não está
// disponível). Igual ao padrão usado no sistema de Patrimônio TI.
const DTI_PASSWORD = process.env.DTI_PASSWORD || "troque-aqui";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  host: process.env.DB_HOST ?? "postgres",
  port: Number(process.env.DB_PORT ?? 5432),
  database: process.env.DB_NAME ?? "ramal_facil",
  user: process.env.DB_USER ?? "ramal",
  password: process.env.DB_PASSWORD ?? "troque-aqui",
});

async function ensureDatabase() {
  await pool.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ramais (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      setor TEXT NOT NULL,
      ramal TEXT NOT NULL,
      ramal_externo TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_ramais_setor ON ramais (lower(setor))`);
  await pool.query(`CREATE INDEX IF NOT EXISTS idx_ramais_ramal ON ramais (ramal)`);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      username TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT,
      department TEXT,
      ad_user BOOLEAN NOT NULL DEFAULT true,
      password_hash TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  // Seed do usuário local temporário "dti" — acesso de emergência caso o
  // AD esteja fora do ar. Remova/desative quando o AD estiver 100% estável.
  const hash = await bcrypt.hash(DTI_PASSWORD, 12);
  await pool.query(
    `INSERT INTO users (username, full_name, ad_user, password_hash)
     VALUES ('dti', 'DTI — Acesso temporário', false, $1)
     ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
    [hash],
  );
}

function sendJson(res, status, payload) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(payload));
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (chunks.length === 0) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf-8"));
}

function validarRamal(payload) {
  const setor = String(payload?.setor ?? "").trim();
  const ramal = String(payload?.ramal ?? "").trim();
  const ramal_externo = String(payload?.ramal_externo ?? "").trim() || null;

  if (!setor) return { error: "Informe o setor." };
  if (!ramal) return { error: "Informe o ramal." };
  if (!/^[\d\s().+-]+$/.test(ramal)) {
    return { error: "O ramal deve conter apenas números e caracteres válidos." };
  }
  if (ramal_externo && !/^[\d\s().+-]+$/.test(ramal_externo)) {
    return { error: "O ramal externo deve conter apenas números e caracteres válidos." };
  }

  return { setor, ramal, ramal_externo };
}

function toPublicUser(dbUser) {
  return {
    username: dbUser.username,
    fullName: dbUser.full_name,
    email: dbUser.email,
    department: dbUser.department,
  };
}

async function handleLogin(req, res) {
  const { username, password } = await readJson(req);

  if (!username || !password) {
    return sendJson(res, 400, { error: "Informe usuário e senha." });
  }

  // ── 1. Tenta AD (se habilitado e usuário não for o local "dti") ─────────
  if (AD_ENABLED && username !== "dti") {
    const adResult = await authenticateAD(username, password).catch(() => ({
      ok: false,
      error: "Servidor AD indisponível.",
    }));

    if (adResult.ok && adResult.user) {
      const adUser = adResult.user;
      const { rows } = await pool.query(
        `INSERT INTO users (username, full_name, email, department, ad_user)
         VALUES ($1, $2, $3, $4, true)
         ON CONFLICT (username) DO UPDATE
           SET full_name = EXCLUDED.full_name,
               email = EXCLUDED.email,
               department = EXCLUDED.department,
               ad_user = true,
               updated_at = now()
         RETURNING username, full_name, email, department`,
        [adUser.username, adUser.displayName, adUser.mail || null, adUser.department || null],
      );

      const user = toPublicUser(rows[0]);
      return sendJson(res, 200, { token: signToken(user), user });
    }

    // AD respondeu e recusou a credencial (não foi timeout/indisponibilidade)
    if (!adResult.ok && adResult.error && !adResult.error.includes("indisponível")) {
      return sendJson(res, 401, { error: adResult.error });
    }
    // Se o AD estiver indisponível, cai para o fallback local abaixo.
  }

  // ── 2. Fallback local (usuário "dti") ────────────────────────────────────
  const { rows } = await pool.query("SELECT * FROM users WHERE username = $1", [username]);
  const dbUser = rows[0];
  if (!dbUser || !dbUser.password_hash) {
    return sendJson(res, 401, { error: "Usuário ou senha inválidos." });
  }

  const valid = await bcrypt.compare(password, dbUser.password_hash);
  if (!valid) {
    return sendJson(res, 401, { error: "Usuário ou senha inválidos." });
  }

  const user = toPublicUser(dbUser);
  return sendJson(res, 200, { token: signToken(user), user });
}

async function handleApi(req, res, pathname) {
  if (pathname === "/api/health") {
    await pool.query("SELECT 1");
    return sendJson(res, 200, { ok: true });
  }

  if (pathname === "/api/login" && req.method === "POST") {
    return handleLogin(req, res);
  }

  if (pathname === "/api/me" && req.method === "GET") {
    const user = getAuthUser(req);
    if (!user) return sendJson(res, 401, { error: "Não autenticado." });
    return sendJson(res, 200, { user });
  }

  if (pathname === "/api/ramais" && req.method === "GET") {
    const { rows } = await pool.query(
      "SELECT id, setor, ramal, ramal_externo FROM ramais ORDER BY lower(setor), setor, ramal",
    );
    return sendJson(res, 200, rows);
  }

  // ── A partir daqui, todas as rotas exigem autenticação ───────────────────
  const isWriteRoute =
    (pathname === "/api/ramais" && req.method === "POST") ||
    (/^\/api\/ramais\/[0-9a-fA-F-]{36}$/.test(pathname) && ["PUT", "DELETE"].includes(req.method));

  if (isWriteRoute && !getAuthUser(req)) {
    return sendJson(res, 401, { error: "Não autenticado." });
  }

  if (pathname === "/api/ramais" && req.method === "POST") {
    const payload = validarRamal(await readJson(req));
    if (payload.error) return sendJson(res, 400, payload);

    const { rows } = await pool.query(
      `INSERT INTO ramais (setor, ramal, ramal_externo)
       VALUES ($1, $2, $3)
       RETURNING id, setor, ramal, ramal_externo`,
      [payload.setor, payload.ramal, payload.ramal_externo],
    );
    return sendJson(res, 201, rows[0]);
  }

  const match = pathname.match(/^\/api\/ramais\/([0-9a-fA-F-]{36})$/);
  if (match && req.method === "PUT") {
    const payload = validarRamal(await readJson(req));
    if (payload.error) return sendJson(res, 400, payload);

    const { rows } = await pool.query(
      `UPDATE ramais
       SET setor = $1, ramal = $2, ramal_externo = $3, updated_at = now()
       WHERE id = $4
       RETURNING id, setor, ramal, ramal_externo`,
      [payload.setor, payload.ramal, payload.ramal_externo, match[1]],
    );
    if (!rows[0]) return sendJson(res, 404, { error: "Ramal não encontrado." });
    return sendJson(res, 200, rows[0]);
  }

  if (match && req.method === "DELETE") {
    const result = await pool.query("DELETE FROM ramais WHERE id = $1", [match[1]]);
    if (result.rowCount === 0) return sendJson(res, 404, { error: "Ramal não encontrado." });
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 404, { error: "Rota não encontrada." });
}

// Importa o handler SSR gerado pelo TanStack Start
const { default: ssrServer } = await import("./dist/server/server.js");

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

async function tryServeStatic(req, res, pathname) {
  if (pathname === "/" || pathname === "/index.html") return false;

  const filePath = path.join(clientDir, pathname);
  if (!filePath.startsWith(clientDir)) return false;

  try {
    const fileStat = await stat(filePath);
    if (!fileStat.isFile()) return false;
  } catch {
    return false;
  }

  const ext = path.extname(filePath);
  res.writeHead(200, {
    "Content-Type": contentTypes[ext] ?? "application/octet-stream",
    "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=2592000, immutable",
  });
  createReadStream(filePath)
    .on("error", () => {
      res.writeHead(500);
      res.end("Erro ao ler arquivo.");
    })
    .pipe(res);
  return true;
}

function toWebRequest(req) {
  const protocol = req.headers["x-forwarded-proto"] ?? "http";
  const host = req.headers.host ?? "localhost";
  const url = new URL(req.url ?? "/", `${protocol}://${host}`);

  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value) {
      if (Array.isArray(value)) value.forEach((v) => headers.append(key, v));
      else headers.set(key, value);
    }
  }

  const hasBody = req.method !== "GET" && req.method !== "HEAD";

  return new Request(url.toString(), {
    method: req.method,
    headers,
    body: hasBody ? req : undefined,
    duplex: hasBody ? "half" : undefined,
  });
}

async function sendWebResponse(res, webResponse) {
  res.writeHead(webResponse.status, Object.fromEntries(webResponse.headers));
  if (webResponse.body) {
    const reader = webResponse.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(value);
      }
    } catch {
      // cliente desconectou
    }
  }
  res.end();
}

await ensureDatabase();

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);

    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url.pathname);
      return;
    }

    if (await tryServeStatic(req, res, url.pathname)) return;

    const webRequest = toWebRequest(req);
    const webResponse = await ssrServer.fetch(webRequest);
    await sendWebResponse(res, webResponse);
  } catch (error) {
    console.error("[server] Erro:", error);
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    }
    res.end("Erro interno do servidor.");
  }
}).listen(port, "0.0.0.0", () => {
  console.log(`Ramal Fácil server listening on port ${port}`);
});
