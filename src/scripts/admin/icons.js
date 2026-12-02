const paths = {
  home: "m3 10 9-7 9 7v11h-6v-8H9v8H3z",
  about: "M12 8h.01M11 12h1v5M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0",
  services:
    "m14 4 6 6M3 21l8-8M14 3a6 6 0 0 0-7 7L2 15l7 7 5-5a6 6 0 0 0 7-7l-4 4-5-5z",
  projects: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  faqs: "M9 8a3 3 0 1 1 5 2c-2 1-2 2-2 3M12 17h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0",
  contact: "M2 5h20v14H2zM2 5l10 8L22 5",
  privacy: "m12 2 9 4v6c0 5-9 10-9 10S3 17 3 12V6z",
  terms: "M5 2h10l4 4v16H5zM9 11h6M9 15h6",
  settings:
    "M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2",
  reviews: "m12 2 3 6 7 1-5 5 1 8-6-4-6 4 1-8-5-5 7-1z",
  sharing:
    "M18 5 6 12l12 7M21 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0M9 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0M21 19a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  plus: "M12 5v14M5 12h14",
  photo: "M3 3h18v18H3zM3 17l6-6 5 5 3-3 4 4M8 7h.01",
  clock: "M12 6v6l4 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0",
  globe:
    "M2 12h20M12 2c6 6 6 14 0 20-6-6-6-14 0-20M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0",
  edit: "m16 3 5 5-12 12-6 1 1-6zM14 5l5 5",
  eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  pin: "M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13M15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  upload: "M12 16V3m-5 5 5-5 5 5M3 16v5h18v-5",
  download: "M12 3v13m-5-5 5 5 5-5M3 17v4h18v-4",
  facebook: "M14 22V12h4l1-4h-5V6c0-2 1-2 4-2V1h-3c-4 0-5 2-5 5v2H7v4h3v10",
  instagram:
    "M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5M17 7h.01M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  whatsapp:
    "M4 20l1-4a9 9 0 1 1 4 4l-5 1M9 8c0 4 3 6 6 7l2-2-3-1-1 1-3-3 1-1-2-2z",
  email: "M2 5h20v14H2zM2 5l10 8L22 5",
  copy: "M9 8h12v14H9zM5 16H2V2h12v3",
  link: "M10 13a5 5 0 0 0 7 0l4-4a5 5 0 0 0-7-7l-3 3M14 11a5 5 0 0 0-7 0l-4 4a5 5 0 0 0 7 7l3-3",
};
export function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  for (const [k, v] of Object.entries({
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "1.8",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  }))
    svg.setAttribute(k, v);
  const path = document.createElementNS(svg.namespaceURI, "path");
  path.setAttribute("d", paths[name] || paths.projects);
  svg.append(path);
  return svg;
}
