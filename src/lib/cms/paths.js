export function recordPath(record) {
  if (
    record.type === "review" ||
    record.id === "page:reviews" ||
    record.type === "settings"
  )
    return "/";
  if (record.type === "page")
    return record.slug === "home" ? "/" : `/${record.slug}/`;
  return `/${record.type === "project" ? "projects" : record.type === "service" ? "services" : "faqs"}/${record.type === "faq" ? "" : record.slug + "/"}`;
}
