import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { FormEvent, useState } from "react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { RamaisHeader } from "@/components/RamaisHeader";
import {
  IconChartBar,
  IconEye,
  IconEyeOff,
  IconLock,
  IconPhone,
  IconShieldCheck,
  IconArrowRight,
  IconUser,
} from "@/components/icons";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Acesso administrativo" },
      { name: "description", content: "Acesso administrativo aos ramais." },
    ],
  }),
  component: Login,
});

const features = [
  {
    icon: IconPhone,
    title: "Gerencie ramais",
    description: "Adicione, edite e organize ramais com facilidade.",
  },
  {
    icon: IconShieldCheck,
    title: "Acesso seguro",
    description: "Suas informações protegidas com segurança avançada.",
  },
  {
    icon: IconChartBar,
    title: "Relatórios e dados",
    description: "Acompanhe e obtenha insights sobre o sistema.",
  },
];

function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [lembrar, setLembrar] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    const result = await login(usuario.trim(), senha, lembrar);
    setEnviando(false);
    if (result.ok) {
      navigate({ to: "/gerenciar" });
    } else {
      setErro(result.error);
      setSenha("");
    }
  }

  function handleEsqueciSenha() {
    toast.info(
      "A senha é a mesma do seu login de rede (AD). Para redefinir, entre em contato com o setor de TI.",
    );
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--page-bg)" }}>
      <RamaisHeader showSearch={false} />
      <main className="px-6 pb-10">
        <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-10 items-center py-6">
          {/* Coluna esquerda — boas-vindas */}
          <div>
            <p
              className="font-bold mb-1"
              style={{ color: "var(--brand-green)" }}
            >
              Bem-vindo!
            </p>
            <h1
              className="text-3xl font-extrabold mb-3"
              style={{ color: "#0f2436" }}
            >
              Acesso administrativo
            </h1>
            <div
              style={{
                width: 40,
                height: 3,
                backgroundColor: "var(--brand-green)",
                marginBottom: 16,
              }}
            />
            <p style={{ color: "#555", marginBottom: 28, maxWidth: 340 }}>
              Faça login para acessar o gerenciamento de ramais e configurações do sistema.
            </p>

            <div className="flex flex-col gap-5">
              {features.map(({ icon: Icon, title, description }) => (
                <div key={title} className="flex items-start gap-3">
                  <div
                    className="flex items-center justify-center shrink-0"
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      backgroundColor: "#e7f6ea",
                      color: "var(--brand-green)",
                    }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-semibold" style={{ color: "#0f2436" }}>
                      {title}
                    </p>
                    <p style={{ color: "#666", fontSize: 14 }}>{description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Coluna direita — formulário */}
          <div
            className="bg-white p-8"
            style={{ boxShadow: "0 0 10px #ccc", borderRadius: 12 }}
          >
            <div className="flex flex-col items-center mb-6">
              <div
                className="flex items-center justify-center mb-4"
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: "50%",
                  backgroundColor: "#e7f6ea",
                  color: "var(--brand-green)",
                }}
              >
                <IconLock className="h-7 w-7" />
              </div>
              <h2 className="text-xl font-bold" style={{ color: "#0f2436" }}>
                Acessar sistema
              </h2>
              <p style={{ color: "#777", fontSize: 14 }}>
                Informe suas credenciais para continuar
              </p>
            </div>

            <form onSubmit={handleSubmit}>
              <label
                htmlFor="usuario"
                className="block text-sm mb-1 font-semibold"
                style={{ color: "#333" }}
              >
                Usuário
              </label>
              <div className="relative mb-4">
                <span
                  className="absolute inset-y-0 left-0 flex items-center pl-3"
                  style={{ color: "#9aa5ad" }}
                >
                  <IconUser className="h-4 w-4" />
                </span>
                <input
                  id="usuario"
                  type="text"
                  value={usuario}
                  onChange={(e) => setUsuario(e.target.value)}
                  autoFocus
                  required
                  autoComplete="username"
                  placeholder="Digite seu usuário"
                  style={{
                    border: "1px solid #ccc",
                    borderRadius: 8,
                    padding: "10px 12px 10px 36px",
                    fontFamily: "Arial, sans-serif",
                    width: "100%",
                  }}
                />
              </div>

              <label
                htmlFor="senha"
                className="block text-sm mb-1 font-semibold"
                style={{ color: "#333" }}
              >
                Senha
              </label>
              <div className="relative mb-3">
                <span
                  className="absolute inset-y-0 left-0 flex items-center pl-3"
                  style={{ color: "#9aa5ad" }}
                >
                  <IconLock className="h-4 w-4" />
                </span>
                <input
                  id="senha"
                  type={mostrarSenha ? "text" : "password"}
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="Digite sua senha"
                  style={{
                    border: "1px solid #ccc",
                    borderRadius: 8,
                    padding: "10px 36px 10px 36px",
                    fontFamily: "Arial, sans-serif",
                    width: "100%",
                  }}
                />
                <button
                  type="button"
                  onClick={() => setMostrarSenha((v) => !v)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3"
                  style={{ color: "#9aa5ad", background: "none", border: "none", cursor: "pointer" }}
                  aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
                >
                  {mostrarSenha ? <IconEyeOff className="h-4 w-4" /> : <IconEye className="h-4 w-4" />}
                </button>
              </div>

              <div className="flex items-center justify-between mb-4">
                <label className="flex items-center gap-2" style={{ fontSize: 14, color: "#444" }}>
                  <input
                    type="checkbox"
                    checked={lembrar}
                    onChange={(e) => setLembrar(e.target.checked)}
                  />
                  Lembrar-me
                </label>
                <button
                  type="button"
                  onClick={handleEsqueciSenha}
                  style={{
                    fontSize: 14,
                    color: "var(--brand-blue)",
                    fontWeight: 600,
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    textDecoration: "underline",
                  }}
                >
                  Esqueci minha senha
                </button>
              </div>

              {erro && (
                <div
                  role="alert"
                  style={{
                    backgroundColor: "#fee2e2",
                    color: "#991b1b",
                    padding: "8px 10px",
                    borderRadius: 6,
                    border: "1px solid #fca5a5",
                    marginBottom: 12,
                    fontSize: 14,
                  }}
                >
                  {erro}
                </div>
              )}

              <button
                type="submit"
                disabled={enviando}
                className="flex items-center justify-center gap-2"
                style={{
                  backgroundColor: "var(--brand-blue)",
                  color: "white",
                  padding: "12px 16px",
                  borderRadius: 8,
                  fontWeight: 700,
                  border: "none",
                  cursor: enviando ? "not-allowed" : "pointer",
                  opacity: enviando ? 0.7 : 1,
                  width: "100%",
                }}
              >
                {enviando ? "Entrando..." : "Entrar"}
                {!enviando && <IconArrowRight className="h-4 w-4" />}
              </button>
            </form>
          </div>
        </div>

        <div className="text-center mt-4" style={{ color: "#8a9299", fontSize: 13 }}>
          <div className="flex items-center justify-center gap-1.5 mb-1">
            <IconShieldCheck className="h-4 w-4" />
            Sistema seguro e protegido
          </div>
          <p>© {new Date().getFullYear()} Beneficente Portuguesa do Pará. Todos os direitos reservados.</p>
        </div>
      </main>
    </div>
  );
}
