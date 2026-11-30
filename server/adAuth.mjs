/**
 * server/adAuth.mjs — Autenticação via Active Directory (LDAP).
 * Mesma lógica usada no sistema de Patrimônio TI, adaptada para o
 * servidor Node "puro" (sem Express/Prisma) do Ramal Fácil.
 */
import ldap from "ldapjs";

const LDAP_HOST  = process.env.LDAP_HOST  || "ldap://10.0.x.x";
const AD_DOMAIN  = process.env.AD_DOMAIN  || "exemplo.local";
const BASE_DN    = process.env.AD_BASE_DN || "DC=exemplo,DC=local";
const NETBIOS    = process.env.AD_NETBIOS || "HBP";
const TIMEOUT_MS = 5_000;

function ldapEscape(value) {
  return value
    .replace(/\\/g, "\\5c")
    .replace(/\*/g, "\\2a")
    .replace(/\(/g, "\\28")
    .replace(/\)/g, "\\29")
    .replace(/\x00/g, "\\00");
}

/**
 * Autentica um usuário no Active Directory.
 * Aceita username nos formatos: "usuario", "usuario@exemplo.local" ou "HBP\usuario".
 * Retorna { ok: boolean, user?, error? }.
 */
export function authenticateAD(userRaw, password) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      try {
        client.destroy();
      } catch {
        // ignore
      }
      resolve({ ok: false, error: "Servidor AD indisponível." });
    }, TIMEOUT_MS);

    const done = (result) => {
      clearTimeout(timer);
      resolve(result);
    };

    let username = String(userRaw ?? "").trim();
    if (username.includes("\\")) username = username.split("\\").pop();

    const bindDN = username.includes("@") ? username : `${username}@${AD_DOMAIN}`;

    const client = ldap.createClient({
      url: LDAP_HOST,
      timeout: TIMEOUT_MS,
      connectTimeout: TIMEOUT_MS,
      reconnect: false,
    });

    client.on("error", (err) => {
      try {
        client.destroy();
      } catch {
        // ignore
      }
      done({ ok: false, error: `Erro LDAP: ${err.message}` });
    });

    client.bind(bindDN, password, (bindErr) => {
      if (bindErr) {
        // Fallback: tenta bind no formato NETBIOS\usuario
        const fallbackDN = `${NETBIOS}\\${username}`;
        client.bind(fallbackDN, password, (bindErr2) => {
          if (bindErr2) {
            try {
              client.destroy();
            } catch {
              // ignore
            }
            const msg = String(bindErr2.message || "");
            if (msg.includes("49") || msg.toLowerCase().includes("invalid")) {
              done({ ok: false, error: "Usuário ou senha inválidos." });
            } else {
              done({ ok: false, error: "Servidor AD indisponível." });
            }
            return;
          }
          searchUser(client, username, done);
        });
        return;
      }
      searchUser(client, username, done);
    });
  });
}

function searchUser(client, username, done) {
  const opts = {
    filter: `(sAMAccountName=${ldapEscape(username)})`,
    scope: "sub",
    attributes: ["displayName", "mail", "department", "memberOf"],
    sizeLimit: 1,
    timeLimit: 5,
  };

  client.search(BASE_DN, opts, (searchErr, res) => {
    if (searchErr) {
      try {
        client.destroy();
      } catch {
        // ignore
      }
      done({ ok: true, user: { username, displayName: username, mail: "", department: "" } });
      return;
    }

    let displayName = username;
    let mail = "";
    let department = "";

    res.on("searchEntry", (entry) => {
      for (const attr of entry.pojo.attributes) {
        const name = attr.type.toLowerCase();
        if (name === "displayname" && attr.values[0]) displayName = attr.values[0];
        if (name === "mail" && attr.values[0]) mail = attr.values[0];
        if (name === "department" && attr.values[0]) department = attr.values[0];
      }
    });

    res.on("end", () => {
      try {
        client.destroy();
      } catch {
        // ignore
      }
      done({ ok: true, user: { username, displayName, mail, department } });
    });

    res.on("error", () => {
      try {
        client.destroy();
      } catch {
        // ignore
      }
      done({ ok: true, user: { username, displayName: username, mail: "", department: "" } });
    });
  });
}
