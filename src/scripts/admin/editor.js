import { icon } from "./icons.js";
import { modules, listingFields, routeChoices } from "../../lib/cms/schema.js";
export const element = (tag, attrs = {}, text) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (v !== undefined) e.setAttribute(k, String(v));
  }
  if (text !== undefined) e.textContent = text;
  return e;
};
export const button = (label, action, secondary = true) =>
  element(
    "button",
    { type: "button", class: secondary ? "secondary" : "", onclick: action },
    label,
  );
export function renderEditor({
  record,
  records,
  onSave,
  onCancel,
  onPreview,
  onDirty,
  onBusy,
  notify,
}) {
  const doc = structuredClone(record),
    root = element("div", { class: "editor-page" }),
    form = element("form", { class: "panel editor-form" }),
    fields = element("div", { class: "fields" }),
    inputs = [];
  const definition =
    doc.type === "page"
      ? modules.find((m) => m.id === doc.slug)?.page
        ? {
            fields:
              modules.find((m) => m.id === doc.slug).pageFields ||
              listingFields,
          }
        : modules.find((m) => m.id === doc.slug)
      : modules.find((m) => m.type === doc.type);
  let working = false;
  const busy = (value) => {
    working = value;
    onBusy(value);
    root
      .querySelectorAll("button,input,textarea,select")
      .forEach((e) => (e.disabled = value));
    const slugInput = root.querySelector("input[pattern]");
    if (slugInput) slugInput.readOnly = !!doc.revision;
  };
  const previewBox = element("div", { class: "mini-preview" });
  function updatePreview() {
    previewBox.replaceChildren();
    const d = doc.data,
      photo = d.photos?.[0],
      image = photo?.src || d.image;
    if (image)
      previewBox.append(
        element("img", {
          class: "mini-cover",
          src: image,
          alt: photo?.alt || "",
        }),
      );
    const body = element("div", { class: "mini-body" });
    body.append(
      element(
        "span",
        { class: "eyebrow" },
        d.location || d.eyebrow || d.category || "QUAN ELECTRICAL",
      ),
      element("h2", {}, d.title || "Your heading"),
    );
    if (doc.type === "review")
      body.append(
        element("p", { class: "stars" }, "★".repeat(Number(d.rating) || 0)),
      );
    if (doc.id === "page:reviews")
      body.append(
        element(
          "p",
          { class: "stars" },
          `${d.overallRating || 0} out of 5 · ${d.reviewCount || 0} reviews`,
        ),
      );
    body.append(
      element(
        "p",
        {},
        (
          d.intro ||
          d.summary ||
          d.body ||
          d.tagline ||
          "Your words will appear here as you edit."
        ).slice(0, 750),
      ),
    );
    if (d.phone || d.email)
      body.append(
        element("p", {}, [d.phone, d.email].filter(Boolean).join(" · ")),
      );
    const cta = d.ctaLabel || d.primaryLabel;
    if (cta) body.append(element("span", { class: "preview-cta" }, cta));
    previewBox.append(body);
  }
  const change = () => {
    onDirty(true);
    updatePreview();
  };
  const heading = element("div", { class: "section-heading" });
  heading.append(element("div", {}, undefined));
  heading.firstChild.append(
    element("h1", {}, doc.data.title || "New item"),
    element(
      "p",
      {},
      doc.publishedRevision
        ? "Edit privately, then publish when ready."
        : "This item is private until you publish it.",
    ),
  );
  heading.append(button("Back", onCancel));
  heading.firstChild.prepend(
    element(
      "span",
      { class: "eyebrow" },
      (
        modules.find((m) =>
          doc.type === "page" ? m.id === doc.slug : m.type === doc.type,
        )?.label || "WEBSITE CONTENT"
      ).toUpperCase(),
    ),
  );
  form.append(heading);
  if (!doc.revision) {
    const box = element("div", { class: "field wide" }),
      slug = element("input", {
        required: "",
        pattern: "[-a-z0-9]{1,100}",
        value: doc.slug,
      });
    box.append(
      element("label", {}, "Page address (lowercase words and hyphens)"),
      slug,
      element("small", {}, "The address becomes fixed after the first save."),
    );
    slug.addEventListener("input", () => {
      doc.slug = slug.value;
      doc.id = `${doc.type}:${doc.slug}`;
      change();
    });
    fields.append(box);
  }
  async function processFile(file) {
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 20000000
    )
      throw new Error("Choose a JPEG, PNG or WebP photograph under 20 MB.");
    const bitmap = await createImageBitmap(file);
    const ratio = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    canvas
      .getContext("2d")
      .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.84),
    );
    if (!blob || blob.size > 3000000)
      throw new Error(
        "This photograph is too large after resizing. Choose a smaller image.",
      );
    const data = new FormData();
    data.append(
      "file",
      new File([blob], "project-photo.jpg", { type: "image/jpeg" }),
    );
    const r = await fetch("/api/admin/media", {
        method: "POST",
        body: data,
        credentials: "same-origin",
      }),
      result = await r.json();
    if (!r.ok) throw new Error(result.error || "Upload failed.");
    return result.url;
  }
  function renderField(field) {
    const wrap = element("div", {
      class:
        "field" +
        ([
          "textarea",
          "sections",
          "photos",
          "navigation",
          "serviceIds",
          "image",
        ].includes(field.kind)
          ? " wide"
          : ""),
    });
    const id = "field-" + field.name;
    wrap.append(element("label", { for: id }, field.label));
    const value = doc.data[field.name];
    let input;
    if (field.kind === "checkbox") {
      input = element("input", { type: "checkbox", id });
      input.checked = !!value;
      input.addEventListener("change", () => {
        doc.data[field.name] = input.checked;
        change();
      });
    } else if (field.kind === "serviceIds") {
      input = element("div");
      for (const service of records.filter(
        (r) => r.type === "service" && !r.archived,
      )) {
        const line = element("label", { class: "check" }),
          check = element("input", { type: "checkbox" });
        check.checked = (value || []).includes(service.slug);
        line.append(check, document.createTextNode(service.data.title));
        check.addEventListener("change", () => {
          doc.data[field.name] = [
            ...input.querySelectorAll("input:checked"),
          ].map((e) => e.value);
          change();
        });
        check.value = service.slug;
        input.append(line);
      }
    } else if (field.kind === "sections") {
      input = element("div");
      const redraw = () => {
        input.replaceChildren();
        (doc.data.sections || []).forEach((section, index) => {
          const row = element("div", { class: "section-editor" }),
            h = element("input", {
              value: section.heading,
              "aria-label": "Section heading",
            }),
            body = element("textarea", { "aria-label": "Section text" });
          body.value = section.body;
          h.addEventListener("input", () => {
            section.heading = h.value;
            change();
          });
          body.addEventListener("input", () => {
            section.body = body.value;
            change();
          });
          row.append(
            element("label", {}, "Heading"),
            h,
            element("label", {}, "Text"),
            body,
          );
          const actions = element("div", { class: "actions" });
          actions.append(
            button("Move up", () => {
              if (index) {
                [doc.data.sections[index - 1], doc.data.sections[index]] = [
                  section,
                  doc.data.sections[index - 1],
                ];
                change();
                redraw();
              }
            }),
            button("Remove section", () => {
              doc.data.sections.splice(index, 1);
              change();
              redraw();
            }),
          );
          row.append(actions);
          input.append(row);
        });
        input.append(
          button("Add section", () => {
            (doc.data.sections ||= []).push({ heading: "", body: "" });
            change();
            redraw();
          }),
        );
      };
      redraw();
    } else if (field.kind === "navigation") {
      input = element("div");
      doc.data.navigation ||= [];
      const redraw = () => {
        input.replaceChildren();
        doc.data.navigation.forEach((item, index) => {
          const row = element("div", { class: "navigation-row" }),
            label = element("input", {
              value: item.label,
              "aria-label": "Navigation label",
            }),
            select = element("select", {
              "aria-label": "Navigation destination",
            }),
            visible = element("input", {
              type: "checkbox",
              "aria-label": "Show navigation link",
            });
          for (const path of routeChoices)
            select.append(element("option", { value: path }, path));
          select.value = item.href;
          visible.checked = item.visible !== false;
          label.oninput = () => {
            item.label = label.value;
            change();
          };
          select.onchange = () => {
            item.href = select.value;
            change();
          };
          visible.onchange = () => {
            item.visible = visible.checked;
            change();
          };
          row.append(
            label,
            visible,
            select,
            button("Move up", () => {
              if (index) {
                [doc.data.navigation[index - 1], doc.data.navigation[index]] = [
                  item,
                  doc.data.navigation[index - 1],
                ];
                change();
                redraw();
              }
            }),
            button("Remove", () => {
              doc.data.navigation.splice(index, 1);
              change();
              redraw();
            }),
          );
          input.append(row);
        });
        if (doc.data.navigation.length < 8)
          input.append(
            button("Add navigation link", () => {
              doc.data.navigation.push({
                href: "/",
                label: "Home",
                visible: true,
              });
              change();
              redraw();
            }),
          );
      };
      redraw();
    } else if (field.kind === "image" || field.kind === "photos") {
      input = element("div");
      const picker = element("input", {
          type: "file",
          accept: "image/jpeg,image/png,image/webp",
          class: "file-input",
          "aria-label": field.label,
          ...(field.kind === "photos" ? { multiple: "" } : {}),
        }),
        previews = element("div", {
          class: field.kind === "photos" ? "photo-grid" : "",
        });
      const redraw = () => {
        previews.replaceChildren();
        const photos =
          field.kind === "photos"
            ? doc.data.photos || []
            : doc.data.image
              ? [{ src: doc.data.image }]
              : [];
        photos.forEach((photo, index) => {
          const box = element("div", {
            class: field.kind === "photos" ? "photo-card" : "",
          });
          box.append(
            element("img", {
              src: photo.src,
              alt: photo.alt || "",
              class: "image-preview",
            }),
          );
          if (field.kind === "photos") {
            const caption = element("input", {
                value: photo.caption || "",
                "aria-label": "Photo caption",
                placeholder: "Caption",
              }),
              alt = element("input", {
                value: photo.alt || "",
                "aria-label": "Photo description",
                placeholder: "Describe this photo",
              });
            caption.oninput = () => {
              photo.caption = caption.value;
              change();
            };
            alt.oninput = () => {
              photo.alt = alt.value;
              change();
            };
            box.append(caption, alt);
          }
          const actions = element("div", { class: "actions" });
          if (field.kind === "photos")
            actions.append(
              button(index === 0 ? "Cover photo" : "Make cover", () => {
                doc.data.photos.splice(index, 1);
                doc.data.photos.unshift(photo);
                change();
                redraw();
              }),
              button("Move up", () => {
                if (index) {
                  [doc.data.photos[index - 1], doc.data.photos[index]] = [
                    photo,
                    doc.data.photos[index - 1],
                  ];
                  change();
                  redraw();
                }
              }),
            );
          actions.append(
            button("Remove", () => {
              if (field.kind === "photos") doc.data.photos.splice(index, 1);
              else doc.data.image = "";
              change();
              redraw();
            }),
          );
          box.append(actions);
          previews.append(box);
        });
      };
      picker.onchange = async () => {
        if (working) return;
        busy(true);
        notify("Uploading and preparing photographs…");
        try {
          for (const file of [...picker.files]) {
            if (field.kind === "photos" && (doc.data.photos || []).length >= 30)
              throw new Error("Use up to 30 photographs.");
            const src = await processFile(file);
            if (field.kind === "photos")
              (doc.data.photos ||= []).push({
                src,
                caption: "",
                alt: doc.data.title || "",
              });
            else doc.data.image = src;
            change();
            redraw();
          }
          notify(
            "Photographs uploaded privately. Save your draft to keep them attached.",
          );
        } catch (error) {
          notify(error.message, true);
        } finally {
          busy(false);
          picker.value = "";
        }
      };
      input.append(picker, previews);
      redraw();
    } else {
      input = element(field.kind === "textarea" ? "textarea" : "input", {
        id,
        ...(field.kind === "textarea"
          ? { rows: field.name === "body" ? 10 : 4 }
          : {
              type: ["rating", "score", "count"].includes(field.kind)
                ? "number"
                : field.kind === "googleUrl"
                  ? "url"
                  : field.kind === "email"
                    ? "email"
                    : field.kind === "date"
                      ? "date"
                      : "text",
            }),
      });
      input.value = value ?? "";
      if (["rating", "score", "count"].includes(field.kind)) {
        input.min = field.kind === "rating" ? "1" : "0";
        input.max = field.kind === "count" ? "10000000" : "5";
        input.step = field.kind === "score" ? "0.1" : "1";
        input.required = true;
      }
      input.addEventListener("input", () => {
        doc.data[field.name] = ["rating", "score", "count"].includes(field.kind)
          ? Number(input.value)
          : input.value;
        change();
      });
      if (field.name === "title") input.required = true;
    }
    wrap.append(input);
    if (field.name === "body" && doc.type !== "review")
      wrap.append(
        element(
          "small",
          {},
          "Paragraphs, headings, lists and Markdown links are supported. HTML is shown as text.",
        ),
      );
    return wrap;
  }
  for (const field of definition.fields) {
    const rendered = renderField(field);
    if (field.kind === "photos") {
      rendered.classList.add("photo-section");
      rendered.prepend(
        element("h2", {}, "Project photos"),
        element(
          "p",
          {},
          "Choose your best finished shots. The first photograph is your cover.",
        ),
      );
    }
    fields.append(rendered);
  }
  if (["service", "project", "faq", "review"].includes(doc.type)) {
    const wrap = element("div", { class: "field" }),
      order = element("input", {
        type: "number",
        step: "1",
        min: "-1000000",
        max: "1000000",
        value: doc.sortOrder || 0,
        "aria-label": "Display order",
      });
    order.oninput = () => {
      doc.sortOrder = Number(order.value);
      change();
    };
    wrap.append(
      element("label", {}, "Display order (lower numbers first)"),
      order,
    );
    fields.append(wrap);
  }
  form.append(fields);
  form.onsubmit = (e) => e.preventDefault();
  const layout = element("div", { class: "editor-layout" }),
    aside = element("aside", { class: "sticky-preview" }),
    label = element(
      "div",
      { class: "preview-label" },
      doc.type === "project" ? "Your project preview" : "Your content preview",
    );
  label.prepend(icon("eye"));
  const tip = element("div", { class: "tip" });
  tip.append(
    element("strong", {}, "Make it yours"),
    element(
      "p",
      {},
      "Real photographs and a few clear words help customers picture what you can do for them. Use Preview to check the full page before publishing.",
    ),
  );
  aside.append(label, previewBox, tip);
  layout.append(form, aside);
  root.append(layout);
  updatePreview();
  const toolbar = element("div", { class: "editor-toolbar" }),
    note = element(
      "span",
      { class: "muted" },
      doc.archived
        ? "Archived — Publish restores this item."
        : "Save draft keeps changes private.",
    ),
    actions = element("div", { class: "actions" });
  const execute = async (action) => {
    if (working || !form.reportValidity()) return;
    busy(true);
    try {
      const updated = await onSave(doc, action);
      doc.id = updated.id;
      doc.slug = updated.slug;
      doc.revision = updated.revision;
      doc.publishedRevision = updated.publishedRevision;
      onDirty(false);
      note.textContent =
        action === "publish"
          ? "Published successfully."
          : "Draft saved privately.";
    } catch (error) {
      notify(error.message, true);
    } finally {
      busy(false);
    }
  };
  actions.append(
    button("Preview", async () => {
      if (working || !form.reportValidity()) return;
      const tab = window.open("about:blank", "_blank");
      busy(true);
      try {
        const updated = await onSave(doc, "draft");
        doc.revision = updated.revision;
        onDirty(false);
        onPreview(updated, tab);
      } catch (error) {
        tab?.close();
        notify(error.message, true);
      } finally {
        busy(false);
      }
    }),
    button("Save draft", () => execute("draft")),
    button("Publish", () => execute("publish"), false),
  );
  toolbar.append(note, actions);
  root.append(toolbar);
  return root;
}
