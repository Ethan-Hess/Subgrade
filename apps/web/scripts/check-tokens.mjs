import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const WEB_SRC = new URL("../src", import.meta.url).pathname;
const TARGET_DIRS = [join(WEB_SRC, "components"), join(WEB_SRC, "ui"), join(WEB_SRC, "styles")];
const TARGET_FILES = [join(WEB_SRC, "App.css")];

const COLOR_LITERAL_RE = /#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(/g;

function collectFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      out.push(...collectFiles(full));
    } else if (/\.(ts|tsx|css)$/.test(entry) && !entry.endsWith(".test.ts")) {
      out.push(full);
    }
  }
  return out;
}

const files = [...TARGET_FILES, ...TARGET_DIRS.flatMap(collectFiles)];
const violations = [];

for (const file of files) {
  const content = readFileSync(file, "utf8");
  const lines = content.split("\n");
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*")) {
      return;
    }
    const matches = line.match(COLOR_LITERAL_RE);
    if (matches) {
      violations.push({
        file: relative(WEB_SRC, file),
        line: idx + 1,
        matches: matches.join(", "),
      });
    }
  });
}

if (violations.length > 0) {
  console.error("Raw color literals found outside design-system/tokens.*:");
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line} -> ${v.matches}`);
  }
  process.exit(1);
}

console.log(`lint:tokens passed (${files.length} files checked, 0 raw color literals).`);
