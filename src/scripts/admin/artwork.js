import { coverCrop } from "../../lib/cms/export.js";
export function socialSize(format) {
  const heights = { square: 1080, portrait: 1350, story: 1920 };
  if (!heights[format]) throw new Error("Unknown image format.");
  return [1080, heights[format]];
}
export function artworkLines(ctx, text, width, maxLines) {
  const words = String(text).trim().split(/\s+/),
    lines = [];
  let line = "";
  for (let word of words) {
    while (ctx.measureText(word).width > width) {
      if (line) {
        lines.push(line);
        line = "";
      }
      let count = word.length;
      while (count > 1 && ctx.measureText(word.slice(0, count)).width > width)
        count--;
      lines.push(word.slice(0, count));
      word = word.slice(count);
    }
    if (
      ctx.measureText(line + (line ? " " : "") + word).width > width &&
      line
    ) {
      lines.push(line);
      line = word;
    } else line += (line ? " " : "") + word;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    let last = lines[maxLines - 1];
    while (last && ctx.measureText(last + "…").width > width)
      last = last.slice(0, -1);
    lines[maxLines - 1] = last + "…";
  }
  return lines;
}
export function drawSocialArtwork(canvas, image, data, format) {
  const [width, height] = socialSize(format);
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d"),
    photoHeight = Math.round(height * 0.79);
  ctx.fillStyle = "#111c2e";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(
    image,
    ...coverCrop(image.width, image.height, width, photoHeight),
    0,
    0,
    width,
    photoHeight,
  );
  const gradient = ctx.createLinearGradient(0, height * 0.32, 0, height * 0.85);
  gradient.addColorStop(0, "rgba(17,28,46,0)");
  gradient.addColorStop(1, "#111c2e");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, height * 0.32, width, height * 0.68);
  const bottom = height - (format === "story" ? 165 : 35);
  ctx.fillStyle = "#f5b528";
  ctx.font = "bold 23px Arial";
  ctx.fillText(
    artworkLines(
      ctx,
      "RECENT WORK · " + (data.location || "KILKENNY").toUpperCase(),
      948,
      1,
    )[0],
    66,
    bottom - 320,
  );
  ctx.fillStyle = "#fff";
  ctx.font = "bold 65px Arial";
  artworkLines(ctx, data.title, 948, 3).forEach((line, i) =>
    ctx.fillText(line, 66, bottom - 255 + i * 74),
  );
  ctx.fillStyle = "#ffffff55";
  ctx.fillRect(66, bottom - 75, 948, 1);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 25px Arial";
  ctx.fillText("QUAN ELECTRICAL", 66, bottom - 28);
  ctx.font = "19px Arial";
  ctx.fillStyle = "#bdcadc";
  ctx.fillText("quanelectrical.com", 66, bottom + 8);
}

export async function checkedExport({ verify, encode, isCurrent }) {
  await verify();
  const check = () => {
    if (!isCurrent())
      throw new Error(
        "The image selection changed. Download the current preview instead.",
      );
  };
  check();
  const blob = await encode();
  check();
  if (!blob) throw new Error("The image could not be saved.");
  return blob;
}
