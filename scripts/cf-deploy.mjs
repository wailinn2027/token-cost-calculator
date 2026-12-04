// Build and deploy to Cloudflare without local secrets.
//
// OpenNext copies every .env file it finds (development ones included) into
// the worker bundle. Local files such as .env.local hold personal API keys,
// so they are moved aside for the build and always restored afterwards.
// Production values belong in .env.production (public) or Wrangler secrets.
import { existsSync, renameSync } from "node:fs";
import { spawnSync } from "node:child_process";

const LOCAL_FILES = [".env.local", ".env.development", ".env.development.local", ".env.test.local"];
const SUFFIX = ".deploy-hidden";
const command = process.argv[2] === "upload" ? "upload" : "deploy";

const hidden = [];
try {
  for (const file of LOCAL_FILES) {
    if (existsSync(file)) {
      renameSync(file, file + SUFFIX);
      hidden.push(file);
    }
  }
  for (const step of ["build", command]) {
    const result = spawnSync("npx", ["opennextjs-cloudflare", step], { stdio: "inherit", shell: true });
    if (result.status !== 0) process.exitCode = result.status ?? 1;
    if (process.exitCode) break;
  }
} finally {
  for (const file of hidden) renameSync(file + SUFFIX, file);
}
