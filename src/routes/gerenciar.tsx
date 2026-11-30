import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState, FormEvent } from "react";
import { toast } from "sonner";
import { atualizarRamal, criarRamal, excluirRamal, listarRamais, type Ramal } from "@/lib/api";
import { RamaisHeader } from "@/components/RamaisHeader";
import { useAuth } from "@/hooks/use-auth";
import {
  IconBuilding,
  IconChevronLeft,
  IconChevronRight,
  IconFilter,
  IconList,
  IconPencil,
  IconPhone,
  IconPlus,
  IconSearch,
  IconSort,
  IconTrash,
  IconX,
} from "@/components/icons";

export const Route = createFileRoute("/gerenciar")({
  head: () => ({
    meta: [
      { title: "Gerenciamento de Ramais" },
      { name: "description", content: "Adicione, edite e remova ramais." },
    ],
  }),
  component: Gerenciar,
});

type SortField = "setor" | "ramal" | "ramal_externo";
type SortDir = "asc" | "desc";

function getPageNumbers(current: number, total: number): (number | "...")[] {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 3) return [1, 2, 3, "...", total];
  if (current >= total - 2) return [1, "...", total - 2, total - 1, total];
  return [1, "...", current, "...", total];
}

function Gerenciar() {
  const navigate = useNavigate();
  const { isAdmin, carregado, user } = useAuth();

  const [ramais, setRamais] = useState<Ramal[]>([]);
  const [editingId, setEditingId] = useState<string>("");
  const [setor, setSetor] = useState("");
  const [ramal, setRamal] = useState("");
  const [ramalExterno, setRamalExterno] = useState("");
  const [loading, setLoading] = useState(false);
  const [carregandoLista, setCarregandoLista] = useState(true);
  const [excluindoId, setExcluindoId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [busca, setBusca] = useState("");
  const [filtroSetor, setFiltroSetor] = useState("");
  const [sortField, setSortField] = useState<SortField>("setor");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Proteção de rota: redireciona quem não está autenticado para /login
  useEffect(() => {
    if (carregado && !isAdmin) {
      navigate({ to: "/login" });
    }
  }, [carregado, isAdmin, navigate]);

  async function load() {
    setCarregandoLista(true);
    try {
      const data = await listarRamais();
      setRamais(data);
    } catch {
      toast.error("Não foi possível carregar a lista de ramais.");
    }
    setCarregandoLista(false);
  }

  useEffect(() => {
    if (carregado && isAdmin) {
      load();
    }
  }, [carregado, isAdmin]);

  const setoresDisponiveis = useMemo(() => {
    const unicos = new Set(ramais.map((r) => r.setor));
    return Array.from(unicos).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [ramais]);

  const listaFiltrada = useMemo(() => {
    const q = busca.trim().toLowerCase();
    let lista = ramais;
    if (filtroSetor) lista = lista.filter((r) => r.setor === filtroSetor);
    if (q) {
      lista = lista.filter(
        (r) =>
          r.setor.toLowerCase().includes(q) ||
          r.ramal.toLowerCase().includes(q) ||
          (r.ramal_externo ?? "").toLowerCase().includes(q),
      );
    }
    const dir = sortDir === "asc" ? 1 : -1;
    return [...lista].sort((a, b) => {
      const av = (a[sortField] ?? "").toString();
      const bv = (b[sortField] ?? "").toString();
      return av.localeCompare(bv, "pt-BR", { numeric: true }) * dir;
    });
  }, [ramais, busca, filtroSetor, sortField, sortDir]);

  // Volta para a primeira página sempre que busca/filtro/tamanho mudam
  useEffect(() => {
    setPage(1);
  }, [busca, filtroSetor, pageSize]);

  const totalPaginas = Math.max(1, Math.ceil(listaFiltrada.length / pageSize));
  const paginaAtual = Math.min(page, totalPaginas);
  const paginados = useMemo(() => {
    const start = (paginaAtual - 1) * pageSize;
    return listaFiltrada.slice(start, start + pageSize);
  }, [listaFiltrada, paginaAtual, pageSize]);

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  }

  function limparFiltros() {
    setBusca("");
    setFiltroSetor("");
  }

  function resetForm() {
    setEditingId("");
    setSetor("");
    setRamal("");
    setRamalExterno("");
  }

  function validar(): string | null {
    if (!setor.trim()) return "Informe o setor.";
    if (!ramal.trim()) return "Informe o ramal.";
    if (!/^[\d\s().+-]+$/.test(ramal.trim())) {
      return "O ramal deve conter apenas números e caracteres válidos (espaço, -, (, ), +).";
    }
    if (ramalExterno.trim() && !/^[\d\s().+-]+$/.test(ramalExterno.trim())) {
      return "O ramal externo deve conter apenas números e caracteres válidos (espaço, -, (, ), +).";
    }
    return null;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const erroValidacao = validar();
    if (erroValidacao) {
      toast.error(erroValidacao);
      return;
    }
    setLoading(true);
    const payload = {
      setor: setor.trim(),
      ramal: ramal.trim(),
      ramal_externo: ramalExterno.trim() || null,
    };
    try {
      if (editingId) {
        await atualizarRamal(editingId, payload);
      } else {
        await criarRamal(payload);
      }
      toast.success(editingId ? "Ramal atualizado com sucesso." : "Ramal cadastrado com sucesso.");
      resetForm();
      await load();
    } catch {
      toast.error(editingId ? "Erro ao salvar alterações." : "Erro ao adicionar ramal.");
    }
    setLoading(false);
  }

  function startEdit(r: Ramal) {
    setEditingId(r.id);
    setSetor(r.setor);
    setRamal(r.ramal);
    setRamalExterno(r.ramal_externo ?? "");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function confirmarExclusao() {
    if (!confirmDeleteId) return;
    setExcluindoId(confirmDeleteId);
    try {
      await excluirRamal(confirmDeleteId);
      toast.success("Ramal excluído com sucesso.");
      if (editingId === confirmDeleteId) resetForm();
      await load();
    } catch {
      toast.error("Erro ao excluir ramal.");
    }
    setExcluindoId(null);
    setConfirmDeleteId(null);
  }

  // Não renderiza nada enquanto verifica auth (evita flash da tela)
  if (!carregado || !isAdmin) {
    return null;
  }

  const inputStyle = {
    border: "1px solid #ccc",
    borderRadius: 8,
    padding: "9px 10px",
    fontFamily: "Arial, sans-serif",
    width: "100%",
  } as const;

  const ramalParaExcluir = ramais.find((r) => r.id === confirmDeleteId);
  const inicioRange = listaFiltrada.length === 0 ? 0 : (paginaAtual - 1) * pageSize + 1;
  const fimRange = Math.min(paginaAtual * pageSize, listaFiltrada.length);

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--page-bg)" }}>
      <RamaisHeader showSearch={false} />
      <main className="px-6 pb-10 max-w-6xl mx-auto">
        <div className="relative mb-6 overflow-hidden">
          <h1 className="text-2xl font-bold" style={{ color: "#0f2436" }}>
            Gerenciamento de Ramais
          </h1>
          <p style={{ color: "#666", fontSize: 14 }}>
            Adicione, edite ou remova ramais e mantenha o sistema sempre atualizado.
            {user && (
              <span style={{ color: "#999" }}> Conectado como {user.fullName}.</span>
            )}
          </p>
          <div
            className="hidden md:flex items-center justify-center absolute right-0 top-0"
            style={{
              width: 80,
              height: 80,
              borderRadius: 16,
              backgroundColor: "#eef8ef",
              color: "var(--brand-green)",
            }}
          >
            <IconPhone className="h-9 w-9" />
          </div>
        </div>

        {/* Adicionar novo ramal */}
        <form
          onSubmit={handleSubmit}
          className="bg-white p-4 mb-6"
          style={{ boxShadow: "0 0 10px #ccc", borderRadius: 10 }}
        >
          <h2
            className="flex items-center gap-2 text-lg font-semibold mb-3"
            style={{ color: "#0f2436" }}
          >
            <IconPlus className="h-5 w-5" style={{ color: "var(--brand-green)" }} />
            {editingId ? "Editando ramal" : "Adicionar novo ramal"}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-[2fr_1fr_1fr_auto] gap-3 mb-1 items-end">
            <div>
              <label htmlFor="setor" className="block text-sm mb-1 font-semibold">
                Setor *
              </label>
              <input
                id="setor"
                style={inputStyle}
                value={setor}
                onChange={(e) => setSetor(e.target.value)}
                placeholder="Digite o nome do setor"
                required
                maxLength={120}
                autoComplete="off"
              />
            </div>
            <div>
              <label htmlFor="ramal" className="block text-sm mb-1 font-semibold">
                Ramal *
              </label>
              <input
                id="ramal"
                style={inputStyle}
                value={ramal}
                onChange={(e) => setRamal(e.target.value)}
                placeholder="Digite o número do ramal"
                required
                inputMode="tel"
                maxLength={30}
              />
            </div>
            <div>
              <label htmlFor="ramal_externo" className="block text-sm mb-1 font-semibold">
                Ramal Externo <span style={{ fontWeight: 400, color: "#888" }}>(opcional)</span>
              </label>
              <input
                id="ramal_externo"
                style={inputStyle}
                value={ramalExterno}
                onChange={(e) => setRamalExterno(e.target.value)}
                placeholder="Digite o ramal externo"
                inputMode="tel"
                maxLength={30}
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={loading}
                className="flex items-center justify-center gap-1.5 whitespace-nowrap"
                style={{
                  backgroundColor: "var(--brand-green)",
                  color: "white",
                  padding: "9px 16px",
                  borderRadius: 8,
                  fontWeight: 700,
                  border: "none",
                  cursor: loading ? "not-allowed" : "pointer",
                  opacity: loading ? 0.7 : 1,
                }}
              >
                <IconPlus className="h-4 w-4" />
                {loading ? "Salvando..." : editingId ? "Salvar" : "Adicionar ramal"}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  disabled={loading}
                  style={{
                    backgroundColor: "#888",
                    color: "white",
                    padding: "9px 16px",
                    borderRadius: 8,
                    fontWeight: 700,
                    border: "none",
                    cursor: "pointer",
                  }}
                >
                  Cancelar
                </button>
              )}
            </div>
          </div>
        </form>

        {/* Lista de Ramais */}
        <div
          className="bg-white"
          style={{ boxShadow: "0 0 10px #ccc", borderRadius: 10, overflow: "hidden" }}
        >
          <div className="p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="flex items-center gap-2 text-lg font-semibold" style={{ color: "#0f2436" }}>
                <IconList className="h-5 w-5" style={{ color: "var(--brand-green)" }} />
                Lista de Ramais
              </h2>
              <span
                style={{
                  backgroundColor: "#eaf7ec",
                  color: "var(--brand-green)",
                  fontWeight: 700,
                  fontSize: 12,
                  padding: "3px 10px",
                  borderRadius: 999,
                }}
              >
                {ramais.length} ramais cadastrados
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative">
                <span
                  className="absolute inset-y-0 left-0 flex items-center pl-3"
                  style={{ color: "#9aa5ad" }}
                >
                  <IconSearch className="h-4 w-4" />
                </span>
                <input
                  type="text"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar por setor, ramal ou externo..."
                  style={{ ...inputStyle, padding: "9px 30px 9px 32px", width: 260 }}
                />
                {busca && (
                  <button
                    type="button"
                    onClick={() => setBusca("")}
                    className="absolute inset-y-0 right-0 flex items-center pr-3"
                    style={{ color: "#9aa5ad", background: "none", border: "none", cursor: "pointer" }}
                    aria-label="Limpar busca"
                  >
                    <IconX className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div>
                <select
                  value={filtroSetor}
                  onChange={(e) => setFiltroSetor(e.target.value)}
                  style={{ ...inputStyle, width: 200 }}
                  aria-label="Filtrar por setor"
                >
                  <option value="">Todos os setores</option>
                  {setoresDisponiveis.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={limparFiltros}
                className="flex items-center justify-center gap-1.5 whitespace-nowrap"
                style={{
                  border: "1px solid #ccc",
                  borderRadius: 8,
                  padding: "9px 14px",
                  background: "white",
                  color: "#333",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <IconFilter className="h-4 w-4" />
                Limpar filtros
              </button>
            </div>
          </div>

          <table className="w-full" style={{ borderCollapse: "collapse" }}>
            <thead>
              <tr style={{ backgroundColor: "#eaf3ea" }}>
                <th style={{ padding: 12, width: 36 }} />
                <th className="text-left" style={{ padding: 12, color: "#333" }}>
                  Setor
                </th>
                <th className="text-left" style={{ padding: 12, color: "#333" }}>
                  <button
                    type="button"
                    onClick={() => toggleSort("ramal")}
                    className="flex items-center gap-1 font-semibold"
                    style={{ background: "none", border: "none", cursor: "pointer", color: "#333" }}
                  >
                    Ramal <IconSort className="h-3.5 w-3.5" />
                  </button>
                </th>
                <th className="text-left" style={{ padding: 12, color: "#333" }}>
                  <button
                    type="button"
                    onClick={() => toggleSort("ramal_externo")}
                    className="flex items-center gap-1 font-semibold"
                    style={{ background: "none", border: "none", cursor: "pointer", color: "#333" }}
                  >
                    Ramal Externo <IconSort className="h-3.5 w-3.5" />
                  </button>
                </th>
                <th className="text-left" style={{ padding: 12, color: "#333" }}>
                  Ações
                </th>
              </tr>
            </thead>
            <tbody>
              {carregandoLista ? (
                <tr>
                  <td style={{ padding: 12 }} colSpan={5}>
                    Carregando...
                  </td>
                </tr>
              ) : paginados.length === 0 ? (
                <tr>
                  <td style={{ padding: 12 }} colSpan={5}>
                    Nenhum ramal encontrado.
                  </td>
                </tr>
              ) : (
                paginados.map((r) => (
                  <tr key={r.id} className="ramal-row" style={{ borderBottom: "1px solid #eee" }}>
                    <td style={{ padding: 12, color: "var(--brand-green)" }}>
                      <IconBuilding className="h-4 w-4" />
                    </td>
                    <td style={{ padding: 12, fontWeight: 600, color: "#222" }}>{r.setor}</td>
                    <td style={{ padding: 12 }}>{r.ramal}</td>
                    <td style={{ padding: 12 }}>{r.ramal_externo ?? "-"}</td>
                    <td style={{ padding: 12 }}>
                      <div className="flex gap-2">
                        <button
                          onClick={() => startEdit(r)}
                          disabled={excluindoId === r.id}
                          className="flex items-center gap-1"
                          style={{
                            backgroundColor: "white",
                            color: "var(--brand-blue)",
                            border: "1px solid var(--brand-blue)",
                            padding: "6px 12px",
                            borderRadius: 6,
                            cursor: "pointer",
                            fontWeight: 600,
                          }}
                        >
                          <IconPencil className="h-3.5 w-3.5" />
                          Editar
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(r.id)}
                          disabled={excluindoId === r.id}
                          className="flex items-center gap-1"
                          style={{
                            backgroundColor: "white",
                            color: "#dc2626",
                            border: "1px solid #dc2626",
                            padding: "6px 12px",
                            borderRadius: 6,
                            cursor: excluindoId === r.id ? "not-allowed" : "pointer",
                            fontWeight: 600,
                            opacity: excluindoId === r.id ? 0.7 : 1,
                          }}
                        >
                          <IconTrash className="h-3.5 w-3.5" />
                          {excluindoId === r.id ? "Excluindo..." : "Excluir"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          <div className="p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p style={{ color: "#666", fontSize: 14 }}>
              Mostrando {inicioRange} a {fimRange} de {listaFiltrada.length} ramais
            </p>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={paginaAtual === 1}
                className="flex items-center gap-1"
                style={{
                  border: "1px solid #ccc",
                  borderRadius: 6,
                  padding: "6px 10px",
                  background: "white",
                  color: paginaAtual === 1 ? "#bbb" : "#333",
                  cursor: paginaAtual === 1 ? "not-allowed" : "pointer",
                  fontWeight: 600,
                }}
              >
                <IconChevronLeft className="h-3.5 w-3.5" />
                Anterior
              </button>

              {getPageNumbers(paginaAtual, totalPaginas).map((n, i) =>
                n === "..." ? (
                  <span key={`dots-${i}`} style={{ padding: "0 4px", color: "#999" }}>
                    ...
                  </span>
                ) : (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPage(n)}
                    style={{
                      border: "1px solid " + (n === paginaAtual ? "var(--brand-green)" : "#ccc"),
                      borderRadius: 6,
                      padding: "6px 11px",
                      background: n === paginaAtual ? "var(--brand-green)" : "white",
                      color: n === paginaAtual ? "white" : "#333",
                      cursor: "pointer",
                      fontWeight: 600,
                    }}
                  >
                    {n}
                  </button>
                ),
              )}

              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPaginas, p + 1))}
                disabled={paginaAtual === totalPaginas}
                className="flex items-center gap-1"
                style={{
                  border: "1px solid #ccc",
                  borderRadius: 6,
                  padding: "6px 10px",
                  background: "white",
                  color: paginaAtual === totalPaginas ? "#bbb" : "#333",
                  cursor: paginaAtual === totalPaginas ? "not-allowed" : "pointer",
                  fontWeight: 600,
                }}
              >
                Próxima
                <IconChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <label className="flex items-center gap-2" style={{ color: "#666", fontSize: 14 }}>
              Itens por página:
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                style={{ border: "1px solid #ccc", borderRadius: 6, padding: "6px 8px" }}
              >
                {[10, 25, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </main>

      {/* Modal de confirmação de exclusão */}
      {confirmDeleteId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-title"
          onClick={() => setConfirmDeleteId(null)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0,0,0,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
            zIndex: 50,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: "white",
              borderRadius: 8,
              padding: 24,
              maxWidth: 420,
              width: "100%",
              boxShadow: "0 10px 25px rgba(0,0,0,0.2)",
            }}
          >
            <h2
              id="confirm-delete-title"
              style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: "#111" }}
            >
              Excluir ramal
            </h2>
            <p style={{ color: "#444", fontSize: 14, marginBottom: 16 }}>
              Tem certeza que deseja excluir o ramal{" "}
              <strong>
                {ramalParaExcluir?.setor} ({ramalParaExcluir?.ramal})
              </strong>
              ? Essa ação não pode ser desfeita.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                disabled={excluindoId !== null}
                style={{
                  backgroundColor: "#e5e7eb",
                  color: "#111",
                  padding: "8px 14px",
                  borderRadius: 6,
                  fontWeight: 600,
                  border: "none",
                  cursor: "pointer",
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmarExclusao}
                disabled={excluindoId !== null}
                style={{
                  backgroundColor: "#dc2626",
                  color: "white",
                  padding: "8px 14px",
                  borderRadius: 6,
                  fontWeight: 600,
                  border: "none",
                  cursor: excluindoId !== null ? "not-allowed" : "pointer",
                  opacity: excluindoId !== null ? 0.7 : 1,
                }}
              >
                {excluindoId !== null ? "Excluindo..." : "Excluir"}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`.ramal-row:hover { background-color: var(--row-hover); }`}</style>
    </div>
  );
}
