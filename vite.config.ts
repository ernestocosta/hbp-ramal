import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tsConfigPaths from "vite-tsconfig-paths";

export default defineConfig(({ mode }) => {
  // Carrega .env para que SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY também
  // estejam disponíveis no bundle do servidor (SSR), além das VITE_*.
  const env = loadEnv(mode, process.cwd(), "");

  return {
    plugins: [
      tsConfigPaths({ projects: ["./tsconfig.json"] }),
      tanstackStart(),
      viteReact(),
    ],
    define: {
      "process.env.SUPABASE_URL": JSON.stringify(env.SUPABASE_URL ?? ""),
      "process.env.SUPABASE_PUBLISHABLE_KEY": JSON.stringify(
        env.SUPABASE_PUBLISHABLE_KEY ?? "",
      ),
    },
    server: {
      port: 8080,
      host: true,
    },
  };
});
