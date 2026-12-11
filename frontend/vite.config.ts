import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vitest/config"

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  // Porta fixa: o CORS do back só libera http://localhost:5173.
  server: { port: 5173, strictPort: true },
  test: {
    environment: "jsdom",
    setupFiles: ["src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["src/**/*.{ts,tsx}"],
      // Fora do cálculo: o código gerado pelo shadcn, o apoio aos testes, o
      // ponto de entrada e os próprios testes.
      exclude: [
        "src/components/ui/**",
        "src/test/**",
        "src/main.tsx",
        "src/**/*.test.{ts,tsx}",
      ],
      // Mínimo para a CI quebrar se a cobertura cair. Fica abaixo do que o
      // projeto mede hoje (cerca de 96% / 88% / 96% / 96%), para não quebrar
      // por uma variação pequena, mas alto o bastante para pegar tela sem teste.
      thresholds: {
        statements: 90,
        branches: 80,
        functions: 90,
        lines: 90,
      },
    },
  },
})
