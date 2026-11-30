import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { listarRamais, type Ramal } from "@/lib/api";
import { RamaisHeader } from "@/components/RamaisHeader";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Lista de Ramais" },
      {
        name: "description",
        content: "Consulte os ramais da empresa por setor.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  const [ramais, setRamais] = useState<Ramal[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let ativo = true;
    (async () => {
      try {
        const data = await listarRamais();
        if (!ativo) return;
        setRamais(data);
      } catch {
        if (ativo) setErro("Erro de conexão com o servidor.");
      } finally {
        if (ativo) setLoading(false);
      }
    })();
    return () => {
      ativo = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ramais;
    return ramais.filter(
      (r) =>
        r.setor.toLowerCase().includes(q) ||
        r.ramal.toLowerCase().includes(q) ||
        (r.ramal_externo ?? "").toLowerCase().includes(q),
    );
  }, [ramais, search]);

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--page-bg)" }}>
      <RamaisHeader search={search} onSearchChange={setSearch} />
      <main className="px-6 pb-10">
        <h1 className="sr-only">Lista de Ramais</h1>

        {erro && (
          <div
            role="alert"
            className="mb-4"
            style={{
              backgroundColor: "#fee2e2",
              color: "#991b1b",
              padding: "10px 12px",
              borderRadius: 6,
              border: "1px solid #fca5a5",
            }}
          >
            {erro}
          </div>
        )}

        <div
          className="bg-white"
          style={{
            boxShadow: "0 0 10px #ccc",
            borderRadius: 6,
            overflow: "hidden",
          }}
        >
          <table className="w-full" style={{ borderCollapse: "collapse" }}>
            <thead>
              <tr
                style={{
                  backgroundColor: "var(--brand-green)",
                  color: "white",
                }}
              >
                <th className="text-left" style={{ padding: 12 }}>
                  Setor
                </th>
                <th className="text-left" style={{ padding: 12 }}>
                  Ramal
                </th>
                <th className="text-left" style={{ padding: 12 }}>
                  Ramal Externo
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td style={{ padding: 12 }} colSpan={3}>
                    Carregando...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td style={{ padding: 12 }} colSpan={3}>
                    Nenhum ramal encontrado.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => (
                  <tr
                    key={r.id}
                    className="ramal-row"
                    style={{ borderBottom: "1px solid #ccc" }}
                  >
                    <td style={{ padding: 12 }}>{r.setor}</td>
                    <td style={{ padding: 12 }}>{r.ramal}</td>
                    <td style={{ padding: 12 }}>{r.ramal_externo ?? "-"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>
      <style>{`.ramal-row:hover { background-color: var(--row-hover); }`}</style>
    </div>
  );
}
