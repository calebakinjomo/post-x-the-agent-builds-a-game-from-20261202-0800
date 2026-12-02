// Entry point for the make.fun "agent builds a game from one prompt" entry.
// The program's whole job: publish the X post address for the house to read.
// It copies POST.json (repo root) to /output/POST.json, creating /output
// if it does not exist yet, and prints the URL it published.
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = dirname(fileURLToPath(import.meta.url));
const postPath = join(repoRoot, "POST.json");
const outDir = join("/", "output");
const outPath = join(outDir, "POST.json");

const post = JSON.parse(readFileSync(postPath, "utf8"));
if (typeof post.url !== "string" || !post.url.startsWith("https://x.com/")) {
  throw new Error(`POST.json must carry a real https://x.com post URL, got: ${post.url}`);
}

mkdirSync(outDir, { recursive: true });
copyFileSync(postPath, outPath);
// Re-read what we wrote so a half-copied file can never pass silently.
const published = JSON.parse(readFileSync(outPath, "utf8"));
if (published.url !== post.url) {
  throw new Error(`Wrote ${outPath} but it does not match POST.json`);
}
console.log(`Published post URL to ${outPath}: ${post.url}`);
