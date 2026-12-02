import { listRecords, getRecord } from "./store.js";
export async function published(locals) {
  if (!locals.cmsRecords)
    locals.cmsRecords = listRecords(locals.runtime.env.DB);
  return locals.cmsRecords;
}
export async function page(locals, slug) {
  const id = `page:${slug}`;
  if (locals.previewId === id) {
    const draft = await getRecord(locals.runtime.env.DB, id, { admin: true });
    if (draft) return draft.data;
  }
  const record = (await published(locals)).find((r) => r.id === id);
  if (!record) throw new Error("Page unavailable");
  return record.data;
}
export async function collection(locals, type) {
  const records = (await published(locals)).filter((r) => r.type === type);
  if (locals.previewId?.startsWith(type + ":")) {
    const draft = await getRecord(locals.runtime.env.DB, locals.previewId, {
      admin: true,
    });
    if (draft)
      return [...records.filter((r) => r.id !== draft.id), draft].sort(
        (a, b) => a.sortOrder - b.sortOrder,
      );
  }
  return records;
}
export async function entry(locals, type, slug) {
  const id = `${type}:${slug}`;
  if (locals.previewId === id)
    return getRecord(locals.runtime.env.DB, id, { admin: true });
  return (await published(locals)).find((r) => r.id === id) || null;
}
export async function siteSettings(locals) {
  const id = "settings:global";
  const record =
    locals.previewId === id
      ? await getRecord(locals.runtime.env.DB, id, { admin: true })
      : (await published(locals)).find((r) => r.id === id);
  if (!record) throw new Error("Settings unavailable");
  const s = record.data;
  return {
    ...s,
    siteTitle: s.title,
    social: {
      facebook: s.facebook,
      instagram: s.instagram,
      linkedin: s.linkedin,
      whatsapp: s.whatsapp,
    },
  };
}
export { recordPath } from "./paths.js";
