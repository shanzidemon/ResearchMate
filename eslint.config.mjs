import { defineConfig, globalIgnores } from "eslint/config";
import next from "@next/eslint-plugin-next";
import ts from "typescript-eslint";
import hooks from "eslint-plugin-react-hooks";
export default defineConfig([
  globalIgnores([
    ".next/**",
    ".local/**",
    "test-results/**",
    "playwright-report/**",
    "next-env.d.ts",
  ]),
  ...ts.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    extends: [next.configs["core-web-vitals"], hooks.configs.flat.recommended],
  },
]);
