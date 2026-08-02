/**
 * Copies the pretrained face-api model weights that ship inside the
 * @vladmandic/face-api package into Frontend/public/models so Vite can serve
 * them at /models. Runs automatically after `npm install` (postinstall) and
 * can be re-run manually with `npm run setup:models`.
 *
 * It never fails the install: if the source folder isn't there yet, it just
 * prints a hint and exits 0.
 */
import { cp, mkdir, access } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, "..");
const source = resolve(projectRoot, "node_modules/@vladmandic/face-api/model");
const dest = resolve(projectRoot, "public/models");

async function main() {
  try {
    await access(source);
  } catch {
    console.warn(
      "[setup:models] @vladmandic/face-api model folder not found yet.\n" +
        "              Run `npm install` first, then `npm run setup:models`."
    );
    return;
  }

  await mkdir(dest, { recursive: true });
  await cp(source, dest, { recursive: true });
  console.log(`[setup:models] Copied face-api model weights -> ${dest}`);
}

main().catch((err) => {
  console.warn("[setup:models] Skipped:", err.message);
});
