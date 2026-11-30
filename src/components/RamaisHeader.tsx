import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import {
  IconGear,
  IconHeadset,
  IconLogout,
  IconPhone,
  IconWarningTriangle,
} from "@/components/icons";

interface Props {
  search?: string;
  onSearchChange?: (v: string) => void;
  showSearch?: boolean;
}

// URL configurável via variável de ambiente; valor padrão como fallback.
const GLPI_URL =
  (import.meta.env.VITE_GLPI_URL as string | undefined) ??
  "http://10.0.x.x/glpi/marketplace/formcreator/front/formdisplay.php?id=12";

const navLinkStyle = {
  color: "var(--brand-blue)",
  textDecoration: "none",
} as const;

function NavLink({
  active,
  children,
  ...rest
}: React.ComponentProps<typeof Link> & { active?: boolean }) {
  return (
    <Link
      {...rest}
      className="flex items-center gap-1.5 font-bold no-underline pb-1"
      style={{
        ...navLinkStyle,
        borderBottom: active ? "2px solid var(--brand-green)" : "2px solid transparent",
      }}
    >
      {children}
    </Link>
  );
}

export function RamaisHeader({ search, onSearchChange, showSearch = true }: Props) {
  const { isAdmin, carregado, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    toast.success("Sessão encerrada.");
    navigate({ to: "/" });
  }

  return (
    <header
      className="w-full bg-white px-6 py-4 mb-6"
      style={{ boxShadow: "0 0 10px #ccc" }}
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-4">
          <Link to="/" className="flex items-center gap-2">
            <img
              src="/logo-bp.png"
              alt="Hospital Beneficente Portuguesa"
              style={{ height: 56, width: "auto", display: "block" }}
            />
          </Link>
          {showSearch && (
            <input
              type="text"
              value={search ?? ""}
              onChange={(e) => onSearchChange?.(e.target.value)}
              placeholder="Pesquisar por setor, ramal ou externo..."
              className="px-3 py-2 w-full md:w-80 outline-none"
              style={{
                border: "1px solid #ccc",
                borderRadius: "6px",
                fontFamily: "Arial, sans-serif",
              }}
              aria-label="Pesquisar ramais"
            />
          )}
        </div>
        <nav className="flex flex-col md:flex-row gap-3 md:gap-6 md:items-center">
          <NavLink to="/">
            <IconPhone className="h-4 w-4" />
            Ramais
          </NavLink>

          {carregado && isAdmin ? (
            <NavLink to="/gerenciar" active>
              <IconGear className="h-4 w-4" />
              Gerenciar
            </NavLink>
          ) : (
            <NavLink to="/login">
              <IconGear className="h-4 w-4" />
              Acesso admin
            </NavLink>
          )}

          <a
            href={GLPI_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 font-bold no-underline"
            style={navLinkStyle}
          >
            <IconHeadset className="h-4 w-4" />
            Falta um ramal?
          </a>
          <a
            href={GLPI_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 font-bold no-underline"
            style={navLinkStyle}
          >
            <IconWarningTriangle className="h-4 w-4" />
            Ramal errado?
          </a>

          {carregado && isAdmin && (
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1.5 font-semibold"
              style={{
                color: "var(--brand-blue)",
                border: "1px solid #ccc",
                borderRadius: 8,
                padding: "8px 14px",
                background: "white",
                cursor: "pointer",
              }}
            >
              <IconLogout className="h-4 w-4" />
              Sair
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
