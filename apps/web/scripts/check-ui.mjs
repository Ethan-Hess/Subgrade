import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const WEB_SRC = new URL("../src", import.meta.url).pathname;
const TARGET_DIRS = [join(WEB_SRC, "components")];
const TARGET_FILES = [join(WEB_SRC, "App.tsx")];

const RAW_ELEMENT_RE = /<(input|select|textarea|button)\b/g;

function collectTsxFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      out.push(...collectTsxFiles(full));
    } else if (/\.tsx$/.test(entry) && !entry.endsWith(".test.tsx")) {
      out.push(full);
    }
  }
  return out;
}

const files = [...TARGET_FILES, ...TARGET_DIRS.flatMap(collectTsxFiles)];
const violations = [];

for (const file of files) {
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, idx) => {
    const prevLine = idx > 0 ? lines[idx - 1] : "";
    if (
      line.includes("sg-ui-allow-raw") ||
      prevLine.includes("sg-ui-allow-raw") ||
      line.trim().startsWith("//")
    ) {
      return;
    }
    const matches = line.match(RAW_ELEMENT_RE);
    if (matches) {
      violations.push({
        file: relative(WEB_SRC, file),
        line: idx + 1,
        tags: matches.join(", "),
      });
    }
  });
}

if (violations.length > 0) {
  console.error("Raw HTML form/button elements found outside apps/web/src/ui/:");
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line} -> ${v.tags}`);
  }
  process.exit(1);
}

console.log(`lint:ui passed (${files.length} files checked, 0 raw form/button elements).`);
