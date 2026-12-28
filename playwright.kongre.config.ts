import base from "./playwright.config";
import { defineConfig } from "@playwright/test";

// Kongre modülü AÇIKKEN koşan spec'ler (KARARLAR §5.24 (g) revizyonu). Doğrudan çağrılmaz:
// `npm run test:e2e:kongre` bayrağı geçici açar ve bu ayarla koşar.
const proje = (name: string, testMatch: string) => ({
  ...base.projects!.find((p) => p.name === name)!,
  testMatch,
  testIgnore: [],
});

export default defineConfig({
  ...base,
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never", outputFolder: "playwright-report-kongre" }]]
    : [["html", { outputFolder: "playwright-report-kongre" }]],
  projects: [
    base.projects!.find((p) => p.name === "setup")!,
    proje("admin", "admin/kongre.spec.ts"),
    proje("seller", "seller/kongre.spec.ts"),
    proje("operasyon", "operasyon/kongre.spec.ts"),
  ],
});
