import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "unit",
          include: ["src/**/*.test.ts"],
          exclude: ["src/**/*.integration.test.ts", "node_modules/**"],
        },
      },
      {
        test: {
          name: "integration",
          include: ["src/**/*.integration.test.ts"],
          globalSetup: ["src/test/globalSetup.ts"],
          setupFiles: ["src/test/setup.ts"],
          // Todos os arquivos usam o mesmo MySQL e o mesmo Redis.
          fileParallelism: false,
          // O bcrypt do cadastro (12 rodadas) é lento de propósito.
          testTimeout: 30_000,
          hookTimeout: 30_000,
        },
      },
    ],
    // A cobertura junta os dois projetos: por isso só vale rodando tudo (npm test).
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: [
        // Código gerado pelo Prisma.
        "src/generated/**",
        // Apoio aos testes e os próprios arquivos de teste.
        "src/test/**",
        "src/**/*.test.ts",
        // Só tipos.
        "src/**/*.d.ts",
        // Pontos de entrada: um sobe o servidor, o outro carrega os dados de
        // demonstração. Quem testa os dois é uma execução de verdade.
        "src/main.ts",
        "src/seed/seed.ts",
      ],
      reporter: ["text", "html"],
      // Não lista no terminal os arquivos que estão com 100%.
      skipFull: true,
      // Se a cobertura cair abaixo disto, o comando falha (e a CI quebra).
      // O valor medido hoje está uns 6 a 9 pontos acima, para dar folga.
      thresholds: {
        statements: 90,
        branches: 80,
        functions: 90,
        lines: 90,
      },
    },
  },
})