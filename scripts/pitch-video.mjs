// Cada toma proviene del screencast real de Playwright. Las bandas inferiores
// explican el caso en silencio y se añaden durante la edición, fuera de la PWA.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rename,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";

const width = 1440;
const height = 900;
const footer = 88;
const escape = (s) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function probe(path) {
  return JSON.parse(
    execFileSync(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_entries",
        "format=duration,size:stream=codec_name,width,height",
        "-of",
        "json",
        path,
      ],
      { encoding: "utf8" },
    ),
  );
}

export async function pitchRecorder() {
  const dir = await mkdtemp(join(tmpdir(), "el-valle-pitch-"));
  const shots = [];
  return {
    async shot(page, title, caption, seconds, action) {
      const path = join(dir, String(shots.length + 1) + ".webm");
      await page.bringToFront();
      await page.screencast.start({ path, size: { width, height }, fps: 15 });
      try {
        await action();
        await page.waitForTimeout(600);
      } finally {
        await page.screencast.stop();
      }
      shots.push({ path, title, caption, seconds });
      await writeFile(join(dir, "tomas.json"), JSON.stringify(shots, null, 2));
    },
    render: (dest) => renderPitch(dir, dest),
  };
}

export async function renderPitch(dir, dest) {
  const shots = JSON.parse(await readFile(join(dir, "tomas.json")));
  await mkdir(join(dir, "edicion"), { recursive: true });
  const clips = [];
  for (const [i, shot] of shots.entries()) {
    const band = join(dir, "edicion", i + ".png");
    const output = join(dir, "edicion", i + ".webm");
    const rawSeconds = Number(probe(shot.path).format.duration);
    assert.ok(rawSeconds > 0 && shot.seconds > 1);
    const legend =
      '<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="88"><rect width="1440" height="88" fill="#123e31"/><text x="28" y="30" fill="#b6ddba" font-family="Arial, sans-serif" font-size="19" font-weight="bold">' +
      escape(shot.title) +
      '</text><text x="28" y="66" fill="#fff" font-family="Arial, sans-serif" font-size="27">' +
      escape(shot.caption) +
      "</text></svg>";
    await sharp(Buffer.from(legend)).png().toFile(band);
    // Sostener el último cuadro permite leer la cifra sin alargar la filmación.
    const speed = Math.min(1, (shot.seconds - 1) / rawSeconds);
    const filters =
      "[0:v]setpts=" +
      speed +
      "*PTS,fps=15,tpad=stop_mode=clone:stop_duration=" +
      shot.seconds +
      ",pad=" +
      width +
      ":" +
      (height + footer) +
      "[screen];[screen][1:v]overlay=0:" +
      height;
    execFileSync("ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "error",
      "-y",
      "-i",
      shot.path,
      "-i",
      band,
      "-filter_complex",
      filters,
      "-t",
      String(shot.seconds),
      "-an",
      "-c:v",
      "libvpx-vp9",
      "-crf",
      "32",
      "-b:v",
      "750k",
      "-row-mt",
      "1",
      "-deadline",
      "realtime",
      "-cpu-used",
      "7",
      "-pix_fmt",
      "yuv420p",
      output,
    ]);
    clips.push("file 'edicion/" + i + ".webm'");
  }
  await writeFile(join(dir, "lista.txt"), clips.join("\n") + "\n");
  const file = join(dir, "pitch.webm");
  execFileSync("ffmpeg", [
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    "-f",
    "concat",
    "-safe",
    "1",
    "-i",
    join(dir, "lista.txt"),
    "-c",
    "copy",
    file,
  ]);
  const info = probe(file);
  const seconds = Number(info.format.duration);
  const bytes = (await stat(file)).size;
  assert.ok(seconds > 0 && seconds < 180 && bytes < 25_000_000);
  assert.equal(info.streams[0].codec_name, "vp9");
  assert.deepEqual(
    [info.streams[0].width, info.streams[0].height],
    [width, height + footer],
  );
  await copyFile(file, dest + ".partial");
  await rename(dest + ".partial", dest);
  return {
    segundos: seconds,
    bytes,
    ancho: width,
    alto: height + footer,
    tomas: shots.length,
  };
}
