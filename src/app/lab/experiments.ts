export type Experiment = {
  slug: string;
  title: string;
  blurb: string;
  // When it was added, in UTC (YYYY-MM-DDTHH:MMZ). Pages show only the date.
  added: string;
};

type Context = { keys(): string[]; (id: string): unknown };
type WebpackRequire = { context(directory: string, useSubdirectories: boolean, regExp: RegExp): Context };

// Each experiment registers itself in src/app/lab/<slug>/meta.ts, so lab PRs never edit a shared file and can't
// conflict with each other. webpack resolves this at build time.
const metas = (require as unknown as WebpackRequire).context("./", true, /^\.\/[^/]+\/meta\.ts$/);

// Newest first.
export const experiments: Experiment[] = metas
  .keys()
  .map((key) => (metas(key) as { meta: Experiment }).meta)
  .sort((a, b) => b.added.localeCompare(a.added) || a.slug.localeCompare(b.slug));

// Optional cover art, found the same way: src/app/lab/<slug>/cover.tsx default-exports a decorative component.
const coverContext = (require as unknown as WebpackRequire).context("./", true, /^\.\/[^/]+\/cover\.tsx$/);

export const covers: Record<string, React.ComponentType> = Object.fromEntries(
  coverContext.keys().map((key) => [key.split("/")[1], (coverContext(key) as { default: React.ComponentType }).default])
);
