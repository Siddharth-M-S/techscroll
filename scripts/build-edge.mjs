import { build } from "esbuild";
import fs from "node:fs";
const publicKey = fs.readFileSync("edge/public.key", "utf8").trim();
const { outputFiles } = await build({
  entryPoints: ["edge/index.mjs"],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
  target: "es2022",
  packages: "external",
  banner: { js: 'import process from "node:process";' },
  define: {
    VERIFICATION_KEY: JSON.stringify(publicKey),
    "process.env.NODE_ENV": '"production"',
    "process.env.EDGE_SIGNING_KEY": "undefined",
    "process.env.NEXT_PUBLIC_SUPABASE_URL": "process.env.SUPABASE_URL",
    "process.env.SUPABASE_SERVICE_ROLE_KEY":
      "process.env.SUPABASE_SERVICE_ROLE_KEY",
    "process.env.DATABASE_URL": "process.env.SUPABASE_DB_URL",
    "process.env.GEMINI_API_KEY": "process.env.GEMINI_API_KEY",
    "process.env.GEMINI_MODEL": "process.env.GEMINI_MODEL",
    "process.env.TECHSCROLL_EDGE_RUNTIME": "true",
  },
  minifySyntax: true,
});
const source = outputFiles[0].text
  .replace(
    /async function local\(\) \{[\s\S]*?\n\}/,
    "function local(){throw Error()}",
  )
  .replaceAll('"pg"', '"npm:pg@8.16.3"')
  .replaceAll('"zod"', '"npm:zod@4.1.12"')
  .replaceAll('"@supabase/supabase-js"', '"npm:@supabase/supabase-js@2.89.0"');
fs.writeFileSync(".edge-bundle.mjs", source);
