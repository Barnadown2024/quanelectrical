import { coverCrop } from "../../lib/cms/export.js";
import { element, button } from "./editor.js";
const icon = (name) => {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.8");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute(
    "d",
    {
      facebook: "M14 22V12h4l1-4h-5V6c0-2 1-2 4-2V1h-3c-4 0-5 2-5 5v2H7v4h3v10",
      instagram:
        "M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5M17 7h.01M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
      whatsapp:
        "M4 20l1-4a9 9 0 1 1 4 4l-5 1M9 8c0 4 3 6 6 7l2-2-3-1-1 1-3-3 1-1-2-2z",
      email: "M2 5h20v14H2zM2 5l10 8L22 5",
      copy: "M9 8h12v14H9zM5 16H2V2h12v3",
    }[name],
  );
  svg.append(path);
  return svg;
};
export function renderSharing(records, notify) {
  const root = element("div", { class: "card" });
  root.append(
    element("h1", {}, "Share your work"),
    element(
      "p",
      {},
      "Choose a published project. Links and captions are prepared for you to review in the destination app.",
    ),
  );
  const projects = records.filter(
      (r) => r.type === "project" && r.publishedData && !r.archived,
    ),
    select = element("select", { "aria-label": "Published project" }),
    body = element("div");
  for (const r of projects)
    select.append(element("option", { value: r.id }, r.publishedData.title));
  if (!projects.length) {
    root.append(
      element("p", { class: "empty" }, "Publish a project to start sharing."),
    );
    return root;
  }
  root.append(select, body);
  async function verify(r) {
    const url = `${location.origin}/projects/${r.slug}/`,
      response = await fetch(url, { cache: "no-store" });
    const document = new DOMParser().parseFromString(
        await response.text(),
        "text/html",
      ),
      marker = document.querySelector("[data-project-id]");
    if (
      !response.ok ||
      marker?.getAttribute("data-project-id") !== r.slug ||
      marker?.getAttribute("data-project-updated") !== r.publishedRevision
    )
      throw new Error(
        "The published page has changed. Reload the admin before sharing.",
      );
    return url;
  }
  const render = () => {
    body.replaceChildren();
    const r = projects.find((p) => p.id === select.value) || projects[0],
      d = r.publishedData,
      url = `${location.origin}/projects/${r.slug}/`,
      caption = `${d.title}${d.location ? " — " + d.location : ""}\n\n${d.body || d.solution || ""}\n\n${url}`;
    body.append(element("h2", { class: "mt" }, d.title));
    const textarea = element("textarea", {
      "aria-label": "Sharing caption",
      rows: "6",
    });
    textarea.value = caption;
    body.append(textarea);
    const actions = element("div", { class: "share-grid" });
    for (const name of ["facebook", "instagram", "whatsapp", "email", "copy"]) {
      const label = {
        facebook: "Facebook",
        instagram: "Instagram",
        whatsapp: "WhatsApp",
        email: "Email",
        copy: "Copy link",
      }[name];
      const b = button(label, async () => {
        let tab;
        if (["facebook", "whatsapp", "instagram"].includes(name))
          tab = window.open("about:blank", "_blank");
        try {
          await verify(r);
          if (name === "copy") {
            await navigator.clipboard.writeText(url);
            notify("Project link copied.");
          } else if (name === "instagram") {
            await navigator.clipboard.writeText(textarea.value);
            notify(
              "Caption copied. Save an image below, then add it and paste the caption in Instagram.",
            );
            if (tab) {
              tab.opener = null;
              tab.location = "https://www.instagram.com/";
            }
          } else if (name === "email") {
            location.href = `mailto:?subject=${encodeURIComponent(d.title)}&body=${encodeURIComponent(textarea.value)}`;
          } else if (tab) {
            tab.opener = null;
            tab.location =
              name === "facebook"
                ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`
                : `https://wa.me/?text=${encodeURIComponent(textarea.value)}`;
          }
        } catch (e) {
          tab?.close();
          notify(e.message, true);
        }
      });
      b.prepend(icon(name));
      actions.append(b);
    }
    actions.append(
      button("Copy caption", async () => {
        try {
          await verify(r);
          await navigator.clipboard.writeText(textarea.value);
          notify("Caption copied.");
        } catch (e) {
          notify(e.message, true);
        }
      }),
    );
    body.append(actions);
    const photoSelect = element("select", {
      "aria-label": "Photograph for export",
    });
    (d.photos || []).forEach((p, i) =>
      photoSelect.append(
        element(
          "option",
          { value: String(i) },
          p.caption || `Photograph ${i + 1}`,
        ),
      ),
    );
    const format = element("select", { "aria-label": "Image format" });
    for (const [value, label] of [
      ["square", "Square · 1080 × 1080"],
      ["portrait", "Portrait · 1080 × 1350"],
      ["story", "Story · 1080 × 1920"],
    ])
      format.append(element("option", { value }, label));
    const preview = element("div"),
      heading = element("h2", {}, "Images for social media");
    heading.style.marginTop = "2rem";
    body.append(
      heading,
      element(
        "p",
        {},
        "Preview an image, then save the PNG to upload to Instagram, Facebook or WhatsApp.",
      ),
      photoSelect,
      format,
    );
    let exportCanvas;
    const save = button("Save PNG", async () => {
      try {
        await verify(r);
        if (!exportCanvas) return;
        const blob = await new Promise((resolve) =>
          exportCanvas.toBlob(resolve, "image/png"),
        );
        const a = element("a", {
          href: URL.createObjectURL(blob),
          download: `${r.slug}-${format.value}.png`,
        });
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      } catch (e) {
        notify(e.message, true);
      }
    });
    save.hidden = true;
    body.append(
      button("Preview image", async () => {
        try {
          await verify(r);
          save.hidden = true;
          preview.replaceChildren();
          const photo = d.photos?.[Number(photoSelect.value)];
          if (!photo) throw new Error("This project has no photograph.");
          const image = new Image();
          image.crossOrigin = "anonymous";
          image.src = photo.src;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = 1080;
          canvas.height = { square: 1080, portrait: 1350, story: 1920 }[
            format.value
          ];
          const ctx = canvas.getContext("2d"),
            height = canvas.height - 270;
          const scale = Math.max(1080 / image.width, height / image.height);
          ctx.fillStyle = "#111f34";
          ctx.fillRect(0, 0, 1080, canvas.height);
          ctx.drawImage(
            image,
            ...coverCrop(image.width, image.height, 1080, height),
            0,
            0,
            1080,
            height,
          );
          ctx.fillStyle = "#f6b929";
          ctx.fillRect(0, height, 1080, 8);
          ctx.fillStyle = "white";
          ctx.font = "bold 50px sans-serif";
          const lines = [];
          let line = "";
          for (const word of d.title.split(" ")) {
            if (ctx.measureText(line + " " + word).width > 950 && line) {
              lines.push(line);
              line = word;
            } else line += (line ? " " : "") + word;
          }
          lines.push(line);
          lines
            .slice(0, 2)
            .forEach((t, i) => ctx.fillText(t, 55, height + 80 + i * 60));
          ctx.font = "30px sans-serif";
          ctx.fillStyle = "#b9c9dd";
          ctx.fillText(
            "Quan Electrical · quanelectrical.com",
            55,
            canvas.height - 40,
          );
          canvas.toDataURL();
          canvas.className = "export-preview";
          preview.append(canvas);
          exportCanvas = canvas;
          save.hidden = false;
        } catch (e) {
          notify("Image preview could not be created. " + e.message, true);
        }
      }),
      save,
      preview,
    );
    photoSelect.onchange = format.onchange = () => {
      exportCanvas = null;
      save.hidden = true;
      preview.replaceChildren();
    };
  };
  select.onchange = render;
  render();
  return root;
}
