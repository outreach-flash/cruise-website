import { defineConfig } from "vitest/config";

// The alias lets tests load server actions, which import through "@/".
export default defineConfig({ resolve: { alias: { "@": `${process.cwd()}/src` } }, test: { include: ["src/**/*.test.ts"] } });
