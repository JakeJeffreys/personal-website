import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

// Playwright loads this outside webpack, so find experiments the same way the registry does: a folder with meta.ts.
const lab = join(process.cwd(), "src/app/lab");
const slugs = readdirSync(lab, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(lab, d.name, "meta.ts")))
  .map((d) => d.name);

export const ROUTES = ["/", "/lab", "/work", "/about", ...slugs.map((slug) => `/lab/${slug}`)];
