import { modules } from "../../lib/cms/schema.js";
import { recordPath } from "../../lib/cms/paths.js";
import { element, button, renderEditor } from "./editor.js";
import { renderSharing } from "./sharing.js";
import { renderProjects } from "./projects.js";
import { icon } from "./icons.js";
const login = document.querySelector("#login"),
  dashboard = document.querySelector("#dashboard"),
  workspace = document.querySelector("#workspace"),
  tabs = document.querySelector("#module-tabs"),
  status = document.querySelector("#status"),
  signout = document.querySelector("#signout");
let records = [],
  active = modules.some((m) => m.id === location.hash.slice(1))
    ? location.hash.slice(1)
    : "projects",
  dirty = false,
  busy = false,
  challenge;
function notify(message, error = false) {
  status.hidden = false;
  status.className = "notice" + (error ? " error" : "");
  status.textContent = message;
}
async function api(action, data) {
  const res = await fetch("/api/admin/" + action, {
    method: data ? "POST" : "GET",
    credentials: "same-origin",
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    cache: "no-store",
  });
  const body = await res.json();
  if (!res.ok) {
    if (res.status === 401) {
      showLogin();
      throw new Error("Your session has ended. Sign in again.");
    }
    throw new Error(body.error || "The request failed.");
  }
  return body;
}
function showLogin() {
  document.body.classList.remove("signed-in");
  document.querySelector("#admin-sidebar").hidden = true;
  document.querySelector("#current-section").textContent = "Welcome";
  login.hidden = false;
  dashboard.hidden = true;
  signout.hidden = true;
}
async function load() {
  records = (await api("records")).records;
  document.body.classList.add("signed-in");
  document.querySelector("#admin-sidebar").hidden = false;
  login.hidden = true;
  dashboard.hidden = false;
  signout.hidden = false;
  dirty = false;
  renderModule(active);
}
function leave() {
  return (
    !busy &&
    (!dirty || confirm("Leave this editor and discard your unsaved changes?"))
  );
}
document.querySelector(".sidebar .brand").onclick = (event) => {
  event.preventDefault();
  if (leave()) {
    dirty = false;
    renderModule("projects");
  }
};
window.addEventListener("beforeunload", (event) => {
  if (dirty || busy) {
    event.preventDefault();
    event.returnValue = "";
  }
});
function remember(record) {
  const i = records.findIndex((r) => r.id === record.id);
  if (i < 0) records.push(record);
  else records[i] = record;
}
function openEditor(record) {
  if (!leave()) return;
  dirty = false;
  status.hidden = true;
  workspace.replaceChildren(
    renderEditor({
      record,
      records,
      onDirty: (value) => (dirty = value),
      onBusy: (value) => (busy = value),
      notify,
      onCancel: () => {
        if (leave()) {
          dirty = false;
          renderModule(active);
        }
      },
      onSave: async (doc, action) => {
        const saved = (await api("save", doc)).record;
        remember(saved);
        doc.revision = saved.revision;
        if (action === "publish") {
          const published = (
            await api("publish", { id: saved.id, revision: saved.revision })
          ).record;
          remember(published);
          notify("Published. The website now shows this version.");
          return published;
        }
        notify("Draft saved privately.");
        return saved;
      },
      onPreview: (record, tab) => {
        const url =
          recordPath(record) +
          "?preview=" +
          encodeURIComponent(record.id) +
          (record.type === "review" || record.id === "page:reviews"
            ? "#reviews"
            : "");
        if (tab) tab.location = url;
        else
          notify(
            "Your browser blocked the preview tab. Allow pop-ups for this website.",
          );
      },
    }),
  );
}
function renderModule(id, selectedProject) {
  document.querySelector("#current-section").textContent =
    modules.find((m) => m.id === id)?.label || "Website";
  history.replaceState(null, "", "#" + id);
  active = id;
  tabs.replaceChildren();
  for (const module of modules) {
    const tab = button(module.label, () => {
      if (leave()) {
        dirty = false;
        renderModule(module.id);
      }
    });
    tab.prepend(icon(module.id));
    tab.setAttribute("aria-current", module.id === id ? "page" : "false");
    tabs.append(tab);
  }
  workspace.replaceChildren();
  const module = modules.find((m) => m.id === id);
  if (id === "sharing") {
    workspace.append(renderSharing(records, notify, selectedProject));
    return;
  }
  if (id === "projects") {
    workspace.append(
      renderProjects(records, {
        onAdd: () => {
          const slug = "new-" + crypto.randomUUID().slice(0, 8);
          openEditor({
            id: "project:" + slug,
            type: "project",
            slug,
            data: { title: "", photos: [], featured: false },
            sortOrder: records.filter((r) => r.type === "project").length * 10,
            revision: null,
          });
        },
        onEdit: openEditor,
        onArchive: archiveRecord,
        onPreview: (r) => {
          const tab = window.open(
            recordPath(r) + "?preview=" + encodeURIComponent(r.id),
            "_blank",
          );
          if (tab) tab.opener = null;
          else notify("Allow pop-ups to preview this project.", true);
        },
        onShare: (r) => renderModule("sharing", r.id),
        onIntro: () =>
          openEditor(records.find((r) => r.id === "page:projects")),
      }),
    );
    return;
  }
  if (module.type === "page" || module.type === "settings") {
    const record = records.find(
      (r) =>
        r.id ===
        (module.type === "settings" ? "settings:global" : `page:${id}`),
    );
    if (record) openEditor(record);
    else notify("This page has not been imported yet.", true);
    return;
  }
  const card = element("section", { class: "collection-page" }),
    heading = element("div", { class: "section-heading" }),
    title = element("div");
  title.append(
    element("h1", {}, module.label),
    element(
      "p",
      {},
      id === "reviews"
        ? "Copy genuine Google reviews exactly as written. Check the overall rating and count on Google when updating the summary."
        : "Manage your content, save drafts and publish when ready.",
    ),
  );
  const actions = element("div", { class: "actions" });
  actions.append(
    button(
      id === "reviews" ? "Edit rating summary" : "Edit page introduction",
      () => openEditor(records.find((r) => r.id === `page:${id}`)),
    ),
    button(
      "Add " +
        {
          service: "service",
          project: "project",
          faq: "question",
          review: "review",
        }[module.type],
      () => {
        const slug = "new-" + crypto.randomUUID().slice(0, 8);
        openEditor({
          id: `${module.type}:${slug}`,
          type: module.type,
          slug,
          data: {
            title: "",
            photos: [],
            sections: [],
            ...(module.type === "review" ? { rating: 5 } : {}),
          },
          sortOrder: records.filter((r) => r.type === module.type).length * 10,
          revision: null,
        });
      },
      false,
    ),
  );
  heading.append(title, actions);
  card.append(heading);
  const list = element("div", { class: "record-list" }),
    items = records
      .filter((r) => r.type === module.type)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  for (const r of items) {
    const row = element("div", { class: "record-row" }),
      info = element("div", { class: "record-info" }),
      image = r.data.image || r.data.photos?.[0]?.src;
    if (image)
      info.append(element("img", { src: image, alt: "", class: "thumbnail" }));
    const text = element("div");
    text.append(
      element("h3", {}, r.data.title),
      element(
        "span",
        {
          class:
            "badge" +
            (r.archived
              ? " archived"
              : r.publishedRevision
                ? " published"
                : ""),
        },
        r.archived
          ? "Archived"
          : r.publishedRevision === r.revision
            ? "Published"
            : r.publishedRevision
              ? "Published · draft changes"
              : "Draft",
      ),
    );
    if (r.type === "review") {
      text.append(
        element("p", { class: "stars" }, "★".repeat(r.data.rating || 0)),
        element(
          "p",
          { class: "review-excerpt" },
          r.data.body || "Rated on Google without a written comment.",
        ),
      );
    } else if (r.data.summary || r.data.body)
      text.append(
        element(
          "p",
          { class: "record-excerpt" },
          (r.data.summary || r.data.body).slice(0, 180),
        ),
      );
    info.append(text);
    const controls = element("div", { class: "actions" });
    controls.append(
      button("Edit", () => openEditor(r)),
      button(r.archived ? "Restore" : "Archive", () => archiveRecord(r)),
    );
    row.append(info, controls);
    list.append(row);
  }
  if (!items.length)
    list.append(
      element(
        "p",
        { class: "empty" },
        "No items yet. Add your first one above.",
      ),
    );
  card.append(list);
  workspace.append(card);
}
async function archiveRecord(r) {
  if (
    busy ||
    !confirm(
      r.archived
        ? "Restore this item?"
        : "Archive this item? It will be removed from the website and can be restored.",
    )
  )
    return;
  busy = true;
  try {
    remember(
      (
        await api("archive", {
          id: r.id,
          revision: r.revision,
          archived: !r.archived,
        })
      ).record,
    );
    notify(r.archived ? "Item restored." : "Item archived.");
    renderModule(active);
  } catch (e) {
    notify(e.message, true);
  } finally {
    busy = false;
  }
}
document.querySelector("#email-form").onsubmit = async (event) => {
  event.preventDefault();
  const button = event.currentTarget.querySelector("button");
  button.disabled = true;
  const message = document.querySelector("#login-message");
  try {
    const result = await api("request-code", {
      email: document.querySelector("#admin-email").value,
    });
    challenge = result.challenge;
    event.target.hidden = true;
    document.querySelector("#code-form").hidden = false;
    message.textContent = result.message;
    document.querySelector("#admin-code").focus();
  } catch (e) {
    message.textContent = e.message;
  } finally {
    button.disabled = false;
  }
};
document.querySelector("#code-form").onsubmit = async (event) => {
  event.preventDefault();
  const button = event.currentTarget.querySelector("button");
  button.disabled = true;
  try {
    await api("verify-code", {
      challenge,
      code: document.querySelector("#admin-code").value,
    });
    document.querySelector("#admin-code").value = "";
    await load();
  } catch (e) {
    document.querySelector("#login-message").textContent = e.message;
  } finally {
    button.disabled = false;
  }
};
document.querySelector("#different-email").onclick = () => {
  document.querySelector("#code-form").hidden = true;
  document.querySelector("#email-form").hidden = false;
  document.querySelector("#login-message").textContent = "";
  document.querySelector("#admin-code").value = "";
};
signout.onclick = async () => {
  if (!leave()) return;
  try {
    await api("logout", {});
    dirty = false;
    records = [];
    workspace.replaceChildren();
    showLogin();
  } catch (e) {
    notify(e.message, true);
  }
};
try {
  await api("session");
  await load();
} catch {
  showLogin();
}
