// Builds this GitHub Pages site from the rendered tutorials: copies every finished 720p video (and its poster) from
// C:\Users\dell\Downloads\plg-tutorials\<role>\ into <role>\<slug>.mp4 / .jpg here, and writes videos.json (the list
// the platform reads) and the gallery (index.html reads videos.json). Only videos made with the current pipeline
// (`lib` hash in <slug>.json) and that ffprobe can open are taken; anything else is left out until it is re-rendered.
//   node build.mjs
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const OUT = "C:/Users/dell/Downloads/plg-tutorials";
const SCRIPTS = "C:/Users/dell/Downloads/plgirlsv2/plgirls-v1/frontend/scripts/tutorials/videos";
const FFPROBE = "C:/Users/dell/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg.Essentials_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.0.1-essentials_build/bin/ffprobe.exe";
const HERE = new URL(".", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");

const { ROLES } = await import(pathToFileURL(join(SCRIPTS, "common.mjs")).href);

const probe = (f) => {
  try {
    return Number(execFileSync(FFPROBE, ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim());
  } catch { return 0; }
};

// The current pipeline: the newest `lib` hash among the rendered videos.
const metas = [];
for (const role of Object.keys(ROLES)) {
  const dir = join(OUT, role);
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".json") && n !== "manifest.json")) {
    try { metas.push(JSON.parse(readFileSync(join(dir, f), "utf8"))); } catch { /* */ }
  }
}
const lib = process.env.LIB || metas.sort((a, b) => String(b.at).localeCompare(String(a.at)))[0]?.lib;
console.log("current lib:", lib);

const list = [];
const skipped = [];
for (const role of Object.keys(ROLES)) {
  const sdir = join(SCRIPTS, role);
  if (!existsSync(sdir)) continue;
  for (const f of readdirSync(sdir).filter((n) => /^\d\d-.*\.mjs$/.test(n)).sort()) {
    const v = (await import(pathToFileURL(join(sdir, f)).href)).default;
    const key = `${role}/${v.slug}`;
    const src = join(OUT, role, `${v.slug}-720.mp4`);
    const poster = join(OUT, role, `${v.slug}.jpg`);
    const metaFile = join(OUT, role, `${v.slug}.json`);
    const meta = existsSync(metaFile) ? JSON.parse(readFileSync(metaFile, "utf8")) : null;
    if (!existsSync(src) || !meta) { skipped.push(`${key} (not rendered)`); continue; }
    if (meta.lib !== lib) { skipped.push(`${key} (old pipeline ${meta.lib})`); continue; }
    if (!(meta.at && statSync(src).mtimeMs >= Date.parse(meta.at) - 5 * 60e3)) { skipped.push(`${key} (720p older than its render)`); continue; }
    const seconds = probe(src);
    if (!seconds) { skipped.push(`${key} (broken file)`); continue; }
    mkdirSync(join(HERE, role), { recursive: true });
    copyFileSync(src, join(HERE, role, `${v.slug}.mp4`));
    if (existsSync(poster)) copyFileSync(poster, join(HERE, role, `${v.slug}.jpg`));
    list.push({
      role, role_label: ROLES[role].label, order: Number(f.slice(0, 2)), slug: v.slug, title: v.title,
      description: v.description ?? "", seconds: Math.round(seconds),
      video: `${role}/${v.slug}.mp4`, poster: existsSync(poster) ? `${role}/${v.slug}.jpg` : null,
      updated: meta.at,
    });
  }
}

// Files of videos no longer in the list (renamed / dropped) go away.
const keep = new Set(list.flatMap((v) => [v.video, v.poster].filter(Boolean)));
for (const role of Object.keys(ROLES)) {
  const dir = join(HERE, role);
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir)) if (!keep.has(`${role}/${f}`)) rmSync(join(dir, f));
}

writeFileSync(join(HERE, "videos.json"), JSON.stringify({ updated: new Date().toISOString(), roles: Object.fromEntries(Object.entries(ROLES).map(([k, r]) => [k, r.label])), videos: list }, null, 1));
console.log(`${list.length} videos`);
if (skipped.length) console.log(`left out (${skipped.length}):\n  ${skipped.join("\n  ")}`);
