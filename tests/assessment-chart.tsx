import React from "react";
import { createRoot } from "react-dom/client";
import { AssessmentWorkspace, Summary } from "../src/AssessmentWorkspace";
import Studio, { MovementScatter } from "../src/Studio";
import { Administration } from "../src/WorkspaceControls";
import { Api } from "../src/api";
import "../src/styles.css";
import "../src/workspace.css";

const summary: Summary = {
  source: { id: 5, name: "Synthetic assessment", version_number: 1, maximum: "100" },
  policy_version_id: null,
  policy: {},
  measures: {
    recorded_count: 4, enrolled_count: 5, included_count: 4, unrecorded_count: 1,
    average_percentage: "62.5", raw_average: "62.5", highest: "90", lowest: "30", median: "65",
    standard_deviation: "19.2", distribution: [0, 1, 0, 2, 1],
    learners: null, statuses: { present: 4, absent: 0, missing: 0, withheld: 0, exempt: 0 },
  },
};

const api: Api = async (path, init) => {
  if (path.startsWith("/users?")) return Response.json({ items: [] });
  if (path === "/academic/departments") return Response.json({ items: [{ id: 29, active: true }] });
  if (path === "/users" && init?.method === "POST") {
    const body = JSON.parse(String(init.body));
    if (body.role !== "faculty" || body.department_id !== 29) throw new Error("Incorrect pilot assignment");
    return Response.json({ id: 2 });
  }
  if (path === "/ai/threads" && init?.method === "POST") return Response.json({ id: 9 });
  if (path === "/ai/threads") return Response.json({ items: [] });
  if (path === "/ai/threads/9") return Response.json({ id: 9, title: "Synthetic AI thread", offering_id: 1, items: [] });
  if (path.endsWith("/assessments")) return Response.json({ items: [
    { id: 1, name: "Synthetic assessment A", maximum: "100", latest_version_id: 5 },
    { id: 2, name: "Synthetic assessment B", maximum: "100", latest_version_id: 6 },
    { id: 3, name: "Synthetic assessment C", maximum: "100", latest_version_id: 7 },
    { id: 4, name: "Unpublished assessment", maximum: "50", latest_version_id: null },
  ] });
  if (path.endsWith("/versions")) return Response.json({ items: [{ id: 5, version_number: 1 }] });
  if (path.endsWith("/analytics")) return Response.json(summary);
  if (path.endsWith("/longitudinal")) return Response.json({
    sources: [
      { id: 5, name: "Synthetic assessment A", version_number: 1, maximum: "100", policy_version_id: 1,
        enrolled_count: 5, recorded_count: 4, present_count: 4, coverage_percentage: "80" },
      { id: 6, name: "Synthetic assessment B", version_number: 1, maximum: "100", policy_version_id: 1,
        enrolled_count: 5, recorded_count: 5, present_count: 4, coverage_percentage: "100" },
      { id: 7, name: "Synthetic assessment C", version_number: 1, maximum: "100", policy_version_id: 1,
        enrolled_count: 5, recorded_count: 5, present_count: 4, coverage_percentage: "100" },
    ],
    included_count: 4, averages: ["62.5", "70", "81.25"],
    comparability_note: "Normalization does not establish academic comparability.",
    items: [{ student_id: 1, percentages: ["60", "70", "80"], changes: [null, "10", "10"] }],
  });
  throw new Error("Unexpected fixture endpoint");
};

createRoot(document.getElementById("chart-test")!).render(<main className="workspace-body">
  <AssessmentWorkspace api={api} offerings={[{ id: 1, code: "SYN", subject: "Synthetic course", programme: "Synthetic programme",
    semester: "Synthetic term", section: "A", academic_year: "Synthetic year" }]} role="admin" />
  <section aria-label="Pilot approval test"><Administration accounts api={api} changed={() => {}} /></section>
  <MovementScatter items={[{ first: "38", second: "42" }, { first: "64", second: "51" }, { first: "80", second: "92" }]} />
  <Studio api={api} offerings={[{ id: 1, code: "SYN", subject: "Synthetic course", programme: "Synthetic programme",
    semester: "Synthetic term", section: "A", academic_year: "Synthetic year" }]} />
</main>);
