import MarkdownIt from "markdown-it";
const markdown = new MarkdownIt({ html: false, linkify: false, breaks: true });
export const renderBody = (value) =>
  markdown.render(typeof value === "string" ? value : "");
export function safeUrl(value, { image = false } = {}) {
  if (typeof value !== "string" || /[\u0000-\u0020<>"'\\]/.test(value))
    return "";
  if (value.startsWith("/") && !value.startsWith("//")) {
    try {
      const decoded = decodeURIComponent(value);
      if (
        decoded.split("/").some((s) => s === ".." || s === ".") ||
        /[\\\u0000-\u0020]/.test(decoded)
      )
        return "";
      return value;
    } catch {
      return "";
    }
  }
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password
      ? u.href
      : !image && ["tel:", "mailto:"].includes(u.protocol)
        ? value
        : "";
  } catch {
    return "";
  }
}
export function mediaIds(data) {
  const ids = new Set();
  function visit(v) {
    if (typeof v === "string") {
      const match = /^\/media\/([a-f0-9-]{36})$/.exec(v);
      if (match) ids.add(match[1]);
    } else if (Array.isArray(v)) v.forEach(visit);
    else if (v && typeof v === "object") Object.values(v).forEach(visit);
  }
  visit(data);
  return [...ids];
}
export function projectBody(data) {
  return (
    renderBody(data.body || "") +
    (data.problem ? "\n<h2>The brief</h2>\n" + renderBody(data.problem) : "") +
    (data.solution ? "\n<h2>The work</h2>\n" + renderBody(data.solution) : "")
  );
}
