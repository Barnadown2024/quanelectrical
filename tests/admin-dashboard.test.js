import test from "node:test";
import assert from "node:assert/strict";
import {
  projectSummary,
  filterProjects,
  publishedProjects,
} from "../src/scripts/admin/model.js";
const records = [
  {
    id: "project:live",
    type: "project",
    revision: "new-draft",
    publishedRevision: "live-revision",
    data: { title: "Private draft name" },
    publishedData: { title: "Public name" },
  },
  {
    id: "project:draft",
    type: "project",
    revision: "draft",
    data: { title: "Unpublished" },
  },
  {
    id: "project:old",
    type: "project",
    archived: true,
    publishedRevision: "old",
    publishedData: { title: "Archived" },
  },
  { type: "service" },
];
test("dashboard counts distinguish unpublished work and pending edits from live projects", () => {
  assert.deepEqual(projectSummary(records), {
    total: 2,
    published: 1,
    drafts: 2,
  });
  assert.deepEqual(
    filterProjects(records, "drafts").map((r) => r.id),
    ["project:live", "project:draft"],
  );
  assert.deepEqual(
    filterProjects(records, "published").map((r) => r.id),
    ["project:live"],
  );
  assert.deepEqual(
    filterProjects(records, "archived").map((r) => r.id),
    ["project:old"],
  );
});
test("social project selection uses published snapshots even when private changes exist", () => {
  const projects = publishedProjects(records);
  assert.equal(projects.length, 1);
  assert.equal(projects[0].data.title, "Public name");
  assert.equal(projects[0].revision, "live-revision");
  assert.equal(records[0].data.title, "Private draft name");
});
