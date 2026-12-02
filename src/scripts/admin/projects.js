import { element as el, button } from "./editor.js";
import { icon } from "./icons.js";
import { projectSummary, filterProjects } from "./model.js";
const withIcon = (label, name, action, secondary = true) => {
  const b = button(label, action, secondary);
  b.prepend(icon(name));
  return b;
};
export function renderProjects(
  records,
  { onAdd, onEdit, onArchive, onPreview, onShare, onIntro },
) {
  const root = el("div", { class: "projects-dashboard" }),
    heading = el("div", { class: "page-head section-heading" }),
    title = el("div");
  title.append(
    el("span", { class: "eyebrow" }, "YOUR PORTFOLIO"),
    el("h1", {}, "Your projects"),
    el(
      "p",
      {},
      "Show your work. Tell the story. Share it with your community.",
    ),
  );
  heading.append(title, withIcon("Add project", "plus", onAdd, false));
  root.append(heading);
  const welcome = el("section", { class: "welcome" }),
    words = el("div");
  words.append(
    el("span", { class: "eyebrow" }, "A LITTLE UPDATE GOES A LONG WAY"),
    el("h2", {}, "Good work deserves to be seen."),
    el(
      "p",
      {},
      "Turn the photos on your phone into a project on your website — and a post ready for social media.",
    ),
  );
  welcome.append(
    words,
    withIcon("Add your latest work", "upload", onAdd, false),
  );
  root.append(welcome);
  const counts = projectSummary(records),
    stats = el("div", { class: "stats" });
  for (const [key, label, name] of [
    ["total", "Projects in your portfolio", "photo"],
    ["published", "Published on your website", "globe"],
    ["drafts", "Drafts to come back to", "clock"],
  ]) {
    const card = el("div", { class: "stat" }),
      symbol = el("span", { class: "stat-icon" }),
      text = el("div");
    symbol.append(icon(name));
    text.append(el("strong", {}, counts[key]), el("span", {}, label));
    card.append(symbol, text);
    stats.append(card);
  }
  root.append(stats);
  const controls = el("div", { class: "section-heading section-top" }),
    filters = el("div", {
      class: "segmented",
      "aria-label": "Filter projects",
    }),
    grid = el("div", { class: "project-grid" });
  controls.append(el("h2", {}, "Your recent work"), filters);
  root.append(controls, grid);
  let filter = "all";
  const redraw = () => {
    grid.replaceChildren();
    for (const b of filters.children) {
      b.setAttribute("aria-pressed", String(b.dataset.filter === filter));
    }
    for (const r of filterProjects(records, filter)) {
      const d = r.data,
        card = el("article", { class: "project-card" }),
        picture = el("div", { class: "project-picture" }),
        photo = d.photos?.[0];
      if (photo)
        picture.append(
          el("img", { src: photo.src, alt: photo.alt || "", loading: "lazy" }),
        );
      else picture.append(icon("photo"));
      picture.append(
        el(
          "span",
          {
            class:
              "badge " +
              (r.archived
                ? "archived"
                : r.publishedRevision
                  ? "published"
                  : "draft"),
          },
          r.archived
            ? "Archived"
            : r.revision === r.publishedRevision
              ? "Published"
              : r.publishedRevision
                ? "Published · draft changes"
                : "Draft",
        ),
      );
      const body = el("div", { class: "project-body" }),
        location = el("p", { class: "location" }, d.location || "Area to add");
      location.prepend(icon("pin"));
      body.append(
        location,
        el("h3", {}, d.title),
        el(
          "p",
          { class: "project-meta" },
          [d.category, `${d.photos?.length || 0} photos`]
            .filter(Boolean)
            .join(" · "),
        ),
      );
      const actions = el("div", { class: "project-actions" });
      const share = withIcon("Share", "sharing", () => onShare(r));
      share.disabled = !r.publishedRevision || !!r.archived;
      share.title = share.disabled
        ? "Publish this project before sharing"
        : "Share the published version";
      actions.append(
        withIcon("Edit project", "edit", () => onEdit(r)),
        share,
        withIcon("Preview", "eye", () => onPreview(r)),
      );
      body.append(actions);
      const archive = button(
        r.archived ? "Restore project" : "Archive project",
        () => onArchive(r),
      );
      archive.classList.add("text-button");
      body.append(archive);
      card.append(picture, body);
      grid.append(card);
    }
    if (!grid.children.length) {
      const empty = el("div", { class: "empty" });
      empty.append(
        el(
          "h3",
          {},
          filter === "archived"
            ? "No archived projects"
            : "No projects here yet",
        ),
        el("p", {}, "Choose another filter, or add your next finished job."),
      );
      grid.append(empty);
    }
  };
  for (const [key, label] of [
    ["all", "All projects"],
    ["published", "Published"],
    ["drafts", "Drafts"],
    ["archived", "Archived"],
  ]) {
    const b = button(label, () => {
      filter = key;
      redraw();
    });
    b.dataset.filter = key;
    filters.append(b);
  }
  redraw();
  const workflow = el("section", { class: "panel workflow" }),
    steps = el("div", { class: "steps" });
  workflow.append(el("h2", {}, "From finished job to your next enquiry"));
  for (const [name, label, text] of [
    ["photo", "Add your photos", "Pick the best shots from your phone."],
    ["edit", "Tell the story", "A few words about the work."],
    ["globe", "Preview & publish", "Check the page before it goes live."],
    ["sharing", "Share your work", "Facebook, Instagram, WhatsApp and email."],
  ]) {
    const row = el("div", { class: "step" }),
      symbol = el("span", { class: "step-icon" }),
      copy = el("div");
    symbol.append(icon(name));
    copy.append(el("strong", {}, label), el("p", {}, text));
    row.append(symbol, copy);
    steps.append(row);
  }
  workflow.append(steps);
  root.append(workflow, button("Edit Projects page introduction", onIntro));
  return root;
}
