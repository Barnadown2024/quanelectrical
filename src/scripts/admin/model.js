export function filterProjects(records, filter = "all") {
  return records
    .filter(
      (r) =>
        r.type === "project" &&
        (filter === "archived" ? r.archived : !r.archived) &&
        (filter === "published"
          ? !!r.publishedRevision
          : filter === "drafts"
            ? r.revision !== r.publishedRevision
            : true),
    )
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
}
export function projectSummary(records) {
  const active = filterProjects(records);
  return {
    total: active.length,
    published: active.filter((r) => r.publishedRevision).length,
    drafts: active.filter((r) => r.revision !== r.publishedRevision).length,
  };
}
export function publishedProjects(records) {
  return records
    .filter(
      (r) =>
        r.type === "project" &&
        r.publishedData &&
        r.publishedRevision &&
        !r.archived,
    )
    .map((r) => ({
      ...r,
      data: structuredClone(r.publishedData),
      revision: r.publishedRevision,
    }));
}
