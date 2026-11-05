import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Static reference design the app was ported from
    "eventvendors-site/**",
    // generated test reports
    "playwright-report/**",
    "e2e-live/report/html/**",
    "e2e-live/.results/**",
  ]),
]);

export default eslintConfig;
