import { isGoogleSource } from "./reviews.js";
import { safeUrl } from "./render.js";
const f = (name, label, kind = "text") => ({ name, label, kind });
const meta = [
  f("title", "Heading"),
  f("metaTitle", "Search / browser title"),
  f("description", "Search description", "textarea"),
];
const lead = [
  ...meta,
  f("eyebrow", "Small heading"),
  f("intro", "Introduction", "textarea"),
];
const cta = [
  f("ctaLabel", "Button text"),
  f("ctaUrl", "Button destination", "url"),
];
export const modules = [
  {
    id: "home",
    label: "Homepage",
    type: "page",
    fields: [
      ...lead,
      f("image", "Hero image", "image"),
      f("trust", "Trust statements (one per line)", "textarea"),
      f("primaryLabel", "Primary button text"),
      f("primaryUrl", "Primary destination", "url"),
      f("secondaryLabel", "Second button text"),
      f("secondaryUrl", "Second destination", "url"),
      f("servicesHeading", "Services heading"),
      f("servicesIntro", "Services introduction", "textarea"),
      f("featuredServices", "Featured services", "serviceIds"),
      f("projectsHeading", "Projects heading"),
      f("ctaHeading", "Closing heading"),
      f("ctaIntro", "Closing introduction", "textarea"),
      ...cta,
    ],
  },
  {
    id: "about",
    label: "About",
    type: "page",
    fields: [
      ...lead,
      f("image", "Main image", "image"),
      f("body", "Opening text", "textarea"),
      f("sections", "Content sections", "sections"),
      ...cta,
    ],
  },
  {
    id: "services",
    label: "Services",
    type: "service",
    page: true,
    fields: [
      f("title", "Service name"),
      f("summary", "Summary", "textarea"),
      f("image", "Image", "image"),
      f("body", "Full description", "textarea"),
      f("pricingNotes", "Pricing notes", "textarea"),
    ],
  },
  {
    id: "projects",
    label: "Projects",
    type: "project",
    page: true,
    fields: [
      f("title", "Project name"),
      f("location", "Area / town"),
      f("date", "Completion date", "date"),
      f("category", "Category"),
      f("body", "Project description", "textarea"),
      f("problem", "The brief", "textarea"),
      f("solution", "The work", "textarea"),
      f("photos", "Project photographs", "photos"),
      f("featured", "Show on homepage", "checkbox"),
    ],
  },
  {
    id: "faqs",
    label: "FAQs",
    type: "faq",
    page: true,
    fields: [f("title", "Question"), f("body", "Answer", "textarea")],
  },
  {
    id: "contact",
    label: "Contact",
    type: "page",
    fields: [
      ...lead,
      f("formHeading", "Form heading"),
      f("formIntro", "Form introduction", "textarea"),
      f("successMessage", "Confirmation message", "textarea"),
    ],
  },
  {
    id: "privacy",
    label: "Privacy",
    type: "page",
    fields: [...meta, f("body", "Privacy information", "textarea")],
  },
  {
    id: "terms",
    label: "Terms",
    type: "page",
    fields: [...meta, f("body", "Terms", "textarea")],
  },
  {
    id: "settings",
    label: "Settings",
    type: "settings",
    fields: [
      f("title", "Business name"),
      f("tagline", "Tagline"),
      f("phone", "Phone number"),
      f("email", "Public email", "email"),
      f("address", "Address", "textarea"),
      f("openingHours", "Opening hours"),
      f("facebook", "Facebook profile", "url"),
      f("instagram", "Instagram profile", "url"),
      f("linkedin", "LinkedIn profile", "url"),
      f("whatsapp", "WhatsApp contact link", "url"),
      f("image", "Default sharing image", "image"),
      f("navigation", "Navigation", "navigation"),
    ],
  },
  {
    id: "reviews",
    label: "Google Reviews",
    type: "review",
    page: true,
    pageFields: [
      f("title", "Reviews heading"),
      f("intro", "Introduction", "textarea"),
      f("overallRating", "Overall Google rating", "score"),
      f("reviewCount", "Total Google review count", "count"),
      f("checkedDate", "Date checked on Google", "date"),
      f("sourceUrl", "Google business listing link", "googleUrl"),
    ],
    fields: [
      f("title", "Reviewer name"),
      f("rating", "Stars", "rating"),
      f(
        "body",
        "Original Google review text (leave blank for a rating-only review)",
        "textarea",
      ),
      f("sourceUrl", "Google review link", "googleUrl"),
    ],
  },
  { id: "sharing", label: "Sharing", type: "readonly" },
];
export const listingFields = lead;
export const routeChoices = [
  "/",
  "/about",
  "/services",
  "/projects",
  "/faqs",
  "/contact",
  "/privacy",
  "/terms",
];
export function definition(type, slug) {
  if (type === "page") {
    const d = modules.find((m) => m.id === slug);
    if (!d) throw new Error("Unknown page.");
    return d.page ? { fields: d.pageFields || listingFields } : d;
  }
  return modules.find((m) => m.type === type);
}
export function validateRecord(input) {
  if (!input || typeof input !== "object") throw new Error("Invalid document.");
  const { type, slug } = input;
  if (
    !["page", "settings", "service", "project", "faq", "review"].includes(
      type,
    ) ||
    !/^[-a-z0-9]{1,100}$/.test(slug || "") ||
    input.id !== `${type}:${slug}`
  )
    throw new Error("Invalid document identifier.");
  if (type === "settings" && slug !== "global")
    throw new Error("Invalid settings identifier.");
  const def = definition(type, slug);
  if (
    !def ||
    !input.data ||
    Array.isArray(input.data) ||
    typeof input.data !== "object"
  )
    throw new Error("Invalid document.");
  const data = {};
  for (const field of def.fields) {
    const value = input.data[field.name];
    if (["rating", "score", "count"].includes(field.kind)) {
      const n = Number(value);
      const max = field.kind === "count" ? 10000000 : 5;
      const min = field.kind === "rating" ? 1 : 0;
      if (
        value === undefined ||
        value === "" ||
        !Number.isFinite(n) ||
        n < min ||
        n > max ||
        (field.kind !== "score" && !Number.isInteger(n))
      )
        throw new Error(
          field.kind === "count"
            ? "Invalid review count."
            : "The rating / stars must be between " + min + " and " + max + ".",
        );
      data[field.name] = n;
      continue;
    }
    if (field.kind === "googleUrl") {
      const text = String(value || "");
      if (text && !isGoogleSource(text))
        throw new Error(
          "Use an https link to the original review or listing on Google.",
        );
      data[field.name] = text;
      continue;
    }
    if (field.kind === "checkbox") {
      data[field.name] = !!value;
      continue;
    }
    if (field.kind === "photos") {
      if (value !== undefined && !Array.isArray(value))
        throw new Error("Invalid photographs.");
      if ((value || []).length > 30)
        throw new Error("Use up to 30 photographs.");
      data[field.name] = (value || []).map((p) => {
        const src = safeUrl(p.src, { image: true });
        if (!src) throw new Error("Invalid photograph URL.");
        return {
          src,
          caption: String(p.caption || "").slice(0, 500),
          alt: String(p.alt || "").slice(0, 250),
        };
      });
      continue;
    }
    if (field.kind === "sections") {
      if (value !== undefined && !Array.isArray(value))
        throw new Error("Invalid sections.");
      if ((value || []).length > 30) throw new Error("Use up to 30 sections.");
      data[field.name] = (value || []).map((s) => ({
        heading: String(s.heading || "").slice(0, 250),
        body: String(s.body || "").slice(0, 20000),
      }));
      continue;
    }
    if (field.kind === "serviceIds") {
      data[field.name] = Array.isArray(value)
        ? [...new Set(value.filter((v) => /^[-a-z0-9]{1,100}$/.test(v)))].slice(
            0,
            20,
          )
        : [];
      continue;
    }
    if (field.kind === "navigation") {
      data[field.name] = (Array.isArray(value) ? value : [])
        .slice(0, 8)
        .map((n) => {
          if (!routeChoices.includes(n.href))
            throw new Error("Unknown navigation destination.");
          return {
            href: n.href,
            label: String(n.label || "").slice(0, 60),
            visible: n.visible !== false,
          };
        });
      continue;
    }
    const text = value === undefined ? "" : String(value);
    if (text.length > 50000) throw new Error(`${field.label} is too long.`);
    if (
      ["url", "image"].includes(field.kind) &&
      text &&
      !safeUrl(text, { image: field.kind === "image" })
    )
      throw new Error(`${field.label} must be a safe website link.`);
    data[field.name] = text;
  }
  if (!data.title?.trim()) throw new Error("A heading or name is required.");
  if (type === "page" && slug === "reviews") {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(data.checkedDate) ||
      Number.isNaN(Date.parse(data.checkedDate))
    )
      throw new Error("Enter the date you checked the Google listing.");
    if (!data.sourceUrl)
      throw new Error("Add the Google business listing link.");
  }
  const sortOrder = Number(input.sortOrder || 0);
  if (!Number.isSafeInteger(sortOrder) || Math.abs(sortOrder) > 1000000)
    throw new Error("Invalid display order.");
  return { id: input.id, type, slug, data, sortOrder };
}
