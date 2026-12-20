import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const FORBIDDEN = [
  ["Are", "you", "up?"].join(" "),
  ["are", "you", "up?"].join(" "),
  ["Are", "You", "Up?"].join(" "),
];

function walk(dir: string, files: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".next", ".git", "data"].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

describe("copy rules", () => {
  it("never uses the forbidden alternate question anywhere in the repo", () => {
    const root = path.resolve(__dirname, "..");
    const hits: string[] = [];
    for (const file of walk(root)) {
      if (!/\.(ts|tsx|js|jsx|md|sql|json|css|html|txt)$/.test(file)) continue;
      const text = fs.readFileSync(file, "utf8");
      for (const phrase of FORBIDDEN) {
        if (text.includes(phrase)) hits.push(`${file}: ${phrase}`);
      }
    }
    expect(hits).toEqual([]);
  });
});
