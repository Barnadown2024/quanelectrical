import { element as el, button } from "./editor.js";
import { icon } from "./icons.js";
import { publishedProjects } from "./model.js";
import { drawSocialArtwork, checkedExport } from "./artwork.js";
const labels = {
  facebook: "Facebook",
  instagram: "Instagram",
  whatsapp: "WhatsApp",
  email: "Email",
  copy: "Copy link",
};
const guidance = {
  facebook:
    "Share the project link to Facebook, or download an image and copy the caption for a photo post.",
  instagram:
    "Download your image and copy the caption, then finish the post in Instagram.",
  whatsapp:
    "Send the project link with your message. Download an image if you would like to attach it.",
  email:
    "Open an email draft with the project link and message. Download an image to attach it.",
  copy: "Copy the public project link and paste it into a message, post or email.",
};
export function renderSharing(records, notify, selectedId) {
  const root = el("div", { class: "sharing-page" }),
    heading = el("div", { class: "page-head" });
  heading.append(
    el("span", { class: "eyebrow" }, "SPREAD THE WORD"),
    el("h1", {}, "Share your work"),
    el(
      "p",
      {},
      "One project. Ready for Facebook, Instagram, WhatsApp and more.",
    ),
  );
  root.append(heading);
  const projects = publishedProjects(records);
  if (!projects.length) {
    const empty = el("section", { class: "panel empty" });
    empty.append(
      el("h2", {}, "Your next project starts here"),
      el(
        "p",
        {},
        "Publish a project with photographs to start sharing your work.",
      ),
    );
    root.append(empty);
    return root;
  }
  const layout = el("div", { class: "social-layout" }),
    left = el("div", { class: "stack" }),
    composer = el("section", { class: "panel" }),
    select = el("select", {
      id: "share-project",
      "aria-label": "Published project",
    });
  for (const r of projects)
    select.append(el("option", { value: r.id }, r.data.title));
  if (projects.some((r) => r.id === selectedId)) select.value = selectedId;
  composer.append(
    el("label", { for: "share-project" }, "Choose a published project"),
    select,
  );
  const platforms = el("div", {
      class: "platforms",
      role: "group",
      "aria-label": "Sharing channel",
    }),
    channelHeading = el("h2"),
    instructions = el("p", { class: "sample-note" }),
    urlRow = el("div", { class: "share-url" }),
    urlInput = el("input", {
      readonly: "",
      "aria-label": "Public project link",
    }),
    captionPanel = el("section", { class: "panel" }),
    captionHead = el("div", { class: "section-heading" }),
    textarea = el("textarea", {
      id: "sharing-caption",
      "aria-label": "Sharing caption",
      rows: 8,
      maxlength: 10000,
    }),
    captionPreview = el("p", { class: "social-caption" });
  captionHead.append(
    el("h2", {}, "Your caption"),
    button("Copy caption", () => copy("caption")),
  );
  captionPanel.append(
    captionHead,
    el(
      "p",
      { class: "panel-head" },
      "Edit the words before copying them into your post.",
    ),
    el("label", { for: "sharing-caption" }, "Post text"),
    textarea,
  );
  let channel = "facebook",
    format = "square",
    r,
    canvas,
    renderVersion = 0,
    renderedVersion = 0;
  const mainAction = button("Prepare Facebook share", () => share(), false);
  mainAction.classList.add("share-main");
  urlRow.append(
    urlInput,
    button("Copy", () => copy("link")),
  );
  composer.append(
    platforms,
    channelHeading,
    instructions,
    urlRow,
    mainAction,
    el(
      "p",
      { class: "sample-note" },
      "Sharing opens a draft or copies content. You choose whether to post or send.",
    ),
  );
  left.append(composer, captionPanel);
  const aside = el("aside", { class: "sticky-preview" }),
    previewLabel = el(
      "div",
      { class: "preview-label" },
      "Your social post preview",
    ),
    social = el("div", { class: "social-preview" }),
    profile = el("div", { class: "social-profile" }),
    profileWords = el("div");
  previewLabel.prepend(icon("eye"));
  profileWords.append(
    el("strong", {}, "Quan Electrical"),
    el("small", {}, "Prepared from your published project"),
  );
  profile.append(el("span", { class: "avatar" }, "Q"), profileWords);
  const visual = el("div"),
    imageStatus = el("p", { class: "preview-loading", role: "status" });
  social.append(profile, visual, imageStatus, captionPreview);
  const formats = el("div", {
      class: "format-options",
      role: "group",
      "aria-label": "Social image format",
    }),
    photoSelect = el("select", {
      id: "share-photo",
      "aria-label": "Photograph for export",
    }),
    photoLabel = el(
      "label",
      { class: "share-photo", for: "share-photo" },
      "Project photograph",
    ),
    download = button("Download image", () => downloadImage(), false);
  download.prepend(icon("download"));
  download.classList.add("dark", "full-width");
  aside.append(
    previewLabel,
    social,
    formats,
    photoLabel,
    photoSelect,
    download,
    el(
      "p",
      { class: "sample-note" },
      "PNG artwork ready to upload. Choose Square, Portrait or Story to suit your post.",
    ),
  );
  layout.append(left, aside);
  root.append(layout);
  function current() {
    return projects.find((p) => p.id === select.value) || projects[0];
  }
  async function verify(project) {
    const url = `${location.origin}/projects/${project.slug}/`,
      response = await fetch(url, { cache: "no-store" }),
      doc = new DOMParser().parseFromString(await response.text(), "text/html"),
      marker = doc.querySelector("[data-project-id]");
    if (
      !response.ok ||
      marker?.getAttribute("data-project-id") !== project.slug ||
      marker?.getAttribute("data-project-updated") !== project.revision
    )
      throw new Error(
        "The published page has changed. Reload the admin before sharing.",
      );
    return url;
  }
  async function copy(kind) {
    const project = r,
      value = kind === "link" ? urlInput.value : textarea.value;
    try {
      await verify(project);
      await navigator.clipboard.writeText(value);
      notify(kind === "link" ? "Project link copied." : "Caption copied.");
    } catch (e) {
      notify(e.message, true);
    }
  }
  function updateChannel() {
    for (const b of platforms.children)
      b.setAttribute("aria-pressed", String(b.dataset.channel === channel));
    channelHeading.textContent = {
      facebook: "Ready for Facebook",
      instagram: "Ready for Instagram",
      whatsapp: "Send on WhatsApp",
      email: "Share by email",
      copy: "A link you can send anywhere",
    }[channel];
    instructions.textContent = guidance[channel];
    mainAction.replaceChildren(
      icon(
        channel === "instagram"
          ? "download"
          : channel === "copy"
            ? "link"
            : channel,
      ),
      document.createTextNode(
        {
          facebook: "Prepare Facebook share",
          instagram: "Download Instagram image",
          whatsapp: "Prepare WhatsApp message",
          email: "Prepare email",
          copy: "Copy project link",
        }[channel],
      ),
    );
    mainAction.disabled = channel === "instagram" && !canvas;
  }
  for (const [key, label] of Object.entries(labels)) {
    const b = button(label, () => {
      channel = key;
      updateChannel();
    });
    b.className = "platform-btn";
    b.dataset.channel = key;
    b.prepend(icon(key));
    platforms.append(b);
  }
  for (const [key, label, size, use] of [
    ["square", "Square", "1080 × 1080", "Facebook & Instagram posts"],
    ["portrait", "Portrait", "1080 × 1350", "Facebook & Instagram posts"],
    [
      "story",
      "Story / Status",
      "1080 × 1920",
      "Facebook & Instagram Stories · WhatsApp Status",
    ],
  ]) {
    const b = button(label, () => {
      format = key;
      renderImage();
    });
    b.append(
      el("small", { class: "format-size" }, size),
      el("span", { class: "format-use" }, use),
    );
    b.dataset.format = key;
    formats.append(b);
  }
  async function renderImage() {
    const version = ++renderVersion,
      project = r,
      photo = project.data.photos?.[Number(photoSelect.value)];
    canvas = null;
    download.disabled = true;
    visual.replaceChildren();
    imageStatus.hidden = false;
    imageStatus.textContent = photo
      ? "Preparing your image…"
      : "Add and publish a project photograph to create social artwork.";
    for (const b of formats.children)
      b.setAttribute("aria-pressed", String(b.dataset.format === format));
    updateChannel();
    if (!photo) return;
    const selectedFormat = format;
    try {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.src = photo.src;
      await image.decode();
      if (version !== renderVersion || !root.isConnected) return;
      const next = el("canvas", {
        class: "social-canvas",
        role: "img",
        "aria-label": `${selectedFormat} social image for ${project.data.title}`,
      });
      drawSocialArtwork(next, image, project.data, selectedFormat);
      next.toDataURL();
      visual.append(next);
      canvas = next;
      renderedVersion = version;
      imageStatus.hidden = true;
      download.disabled = false;
      updateChannel();
    } catch (e) {
      if (version === renderVersion) {
        imageStatus.textContent =
          "This image could not be prepared. Choose another project photograph.";
        canvas = null;
        updateChannel();
      }
    }
  }
  async function downloadImage() {
    const project = r,
      exportCanvas = canvas,
      version = renderedVersion,
      chosenFormat = format;
    if (!exportCanvas) return;
    try {
      const blob = await checkedExport({
        verify: () => verify(project),
        isCurrent: () => version === renderVersion && root.isConnected,
        encode: () =>
          new Promise((resolve) => exportCanvas.toBlob(resolve, "image/png")),
      });
      const href = URL.createObjectURL(blob),
        a = el("a", {
          href,
          download: `quan-electrical-${project.slug}-${chosenFormat}.png`,
        });
      a.click();
      setTimeout(() => URL.revokeObjectURL(href), 1000);
      return true;
    } catch (e) {
      notify(e.message, true);
      return false;
    }
  }
  async function share() {
    if (channel === "instagram") {
      if (await downloadImage())
        notify(
          "Save your image, then use Copy caption and finish your post in Instagram.",
        );
      return;
    }
    const project = r,
      selectedChannel = channel,
      text = textarea.value;
    let tab;
    if (["facebook", "whatsapp"].includes(selectedChannel))
      tab = window.open("about:blank", "_blank");
    try {
      const url = await verify(project);
      if (selectedChannel === "copy") {
        await navigator.clipboard.writeText(url);
        notify("Project link copied.");
      } else if (selectedChannel === "email")
        location.href = `mailto:?subject=${encodeURIComponent(project.data.title)}&body=${encodeURIComponent(text)}`;
      else if (tab) {
        tab.opener = null;
        tab.location =
          selectedChannel === "facebook"
            ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`
            : `https://wa.me/?text=${encodeURIComponent(text)}`;
      } else throw new Error("Allow pop-ups to open the sharing app.");
    } catch (e) {
      tab?.close();
      notify(e.message, true);
    }
  }
  function selectProject() {
    r = current();
    const d = r.data;
    urlInput.value = `${location.origin}/projects/${r.slug}/`;
    textarea.value = `${d.title}${d.location ? " — " + d.location : ""}\n\n${d.body || d.solution || ""}\n\n${urlInput.value}`;
    captionPreview.textContent = textarea.value;
    photoSelect.replaceChildren();
    (d.photos || []).forEach((p, i) =>
      photoSelect.append(
        el("option", { value: String(i) }, p.caption || `Photograph ${i + 1}`),
      ),
    );
    photoSelect.disabled = !d.photos?.length;
    renderImage();
  }
  textarea.oninput = () => (captionPreview.textContent = textarea.value);
  select.onchange = selectProject;
  photoSelect.onchange = renderImage;
  selectProject();
  return root;
}
