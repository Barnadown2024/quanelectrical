import { modules } from "../../lib/cms/schema.js";
import { recordPath } from "../../lib/cms/paths.js";
import { element, button, renderEditor } from "./editor.js";
import { renderSharing } from "./sharing.js";
const login = document.querySelector("#login"),
  dashboard = document.querySelector("#dashboard"),
  workspace = document.querySelector("#workspace"),
  tabs = document.querySelector("#module-tabs"),
  status = document.querySelector("#status"),
  signout = document.querySelector("#signout");
let records = [],
  active = "home",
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
  login.hidden = false;
  dashboard.hidden = true;
  signout.hidden = true;
}
async function load() {
  records = (await api("records")).records;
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
          recordPath(record) + "?preview=" + encodeURIComponent(record.id);
        if (tab) tab.location = url;
        else
          notify(
            "Your browser blocked the preview tab. Allow pop-ups for this website.",
          );
      },
    }),
  );
}
function renderModule(id) {
  active = id;
  tabs.replaceChildren();
  for (const module of modules) {
    const tab = button(module.label, () => {
      if (leave()) {
        dirty = false;
        renderModule(module.id);
      }
    });
    tab.setAttribute("aria-current", module.id === id ? "page" : "false");
    tabs.append(tab);
  }
  workspace.replaceChildren();
  const module = modules.find((m) => m.id === id);
  if (id === "sharing") {
    workspace.append(renderSharing(records, notify));
    return;
  }
  if (id === "reviews") {
    renderReviews();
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
  const card = element("section", { class: "card" }),
    heading = element("div", { class: "section-heading" }),
    title = element("div");
  title.append(
    element("h1", {}, module.label),
    element(
      "p",
      {},
      "Manage your content, save drafts and publish when ready.",
    ),
  );
  const actions = element("div", { class: "actions" });
  actions.append(
    button("Edit page introduction", () =>
      openEditor(records.find((r) => r.id === `page:${id}`)),
    ),
    button(
      "Add " +
        { service: "service", project: "project", faq: "question" }[
          module.type
        ],
      () => {
        const slug = "new-" + crypto.randomUUID().slice(0, 8);
        openEditor({
          id: `${module.type}:${slug}`,
          type: module.type,
          slug,
          data: { title: "", photos: [], sections: [] },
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
    info.append(text);
    const controls = element("div", { class: "actions" });
    controls.append(
      button("Edit", () => openEditor(r)),
      button(r.archived ? "Restore" : "Archive", async () => {
        if (busy) return;
        if (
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
          renderModule(id);
        } catch (e) {
          notify(e.message, true);
        } finally {
          busy = false;
        }
      }),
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
async function renderReviews() {
  const card = element("section", { class: "card" });
  card.append(
    element("h1", {}, "Google Reviews"),
    element(
      "p",
      {},
      "Reviews are supplied automatically by Google. There is nothing to enter or maintain here.",
    ),
    element("img", {
      src: "/brand/google-maps-dark.svg",
      alt: "Google Maps",
      class: "google-logo",
    }),
  );
  const message = element("p", {}, "Checking the connection…");
  card.append(message);
  workspace.append(card);
  try {
    const res = await fetch("/api/reviews", { cache: "no-store" }),
      data = await res.json();
    if (active !== "reviews") return;
    message.textContent = data.available
      ? `Connected${data.rating ? " · " + data.rating + " stars" : ""}${typeof data.reviewCount === "number" ? " · " + data.reviewCount + " reviews" : ""}.`
      : "The free Business Profile connection is awaiting its one-time Google authorisation. The website currently shows the dated verified reviews.";
    if (data.googleMapsUrl)
      card.append(
        element(
          "a",
          { href: data.googleMapsUrl, target: "_blank", rel: "noopener" },
          "Read reviews on Google",
        ),
      );
    for (const review of data.reviews || []) {
      const item = element("article", { class: "review-card" });
      item.append(
        element("h2", {}, review.author),
        element("p", {}, review.quote),
      );
      if (review.authorUrl)
        item.append(
          element(
            "a",
            { href: review.authorUrl, target: "_blank", rel: "noopener" },
            "Author profile",
          ),
        );
      if (review.url)
        item.append(
          element(
            "a",
            { href: review.url, target: "_blank", rel: "noopener" },
            " · Original review",
          ),
        );
      card.append(item);
    }
    for (const attr of data.attributions || [])
      if (attr.uri)
        card.append(
          element(
            "a",
            { href: attr.uri, target: "_blank", rel: "noopener" },
            attr.name || "Source attribution",
          ),
        );
  } catch {
    message.textContent =
      "The review connection could not be checked. Try again shortly.";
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
