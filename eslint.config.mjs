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
    // Supabase Edge Functions run on Deno and are checked by Supabase, not this app.
    "supabase/**",
  ]),
  {
    rules: {
      // Photos come ready-sized from Supabase Storage (see src/components/stay-image.tsx),
      // so plain <img> is intended: next/image would route them through Vercel's metered optimiser.
      "@next/next/no-img-element": "off",
    },
  },
]);

export default eslintConfig;
