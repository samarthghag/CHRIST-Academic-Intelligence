import { useCallback, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { UserButton, useAuth } from "@clerk/react";
import { Api, Offering, Profile, useResource } from "./api";
import { Administration, DataTable, Feedback } from "./WorkspaceControls";
import { AssessmentWorkspace, formatNumber } from "./AssessmentWorkspace";
import MarksWorkspace, { MarksReview } from "./MarksWorkspace";
import { Audit, Mentoring, Policies, Relationships } from "./SupportWorkspace";
import Studio from "./Studio";

const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:5000").replace(/\/$/, "");
const roleName = { admin: "Administration", hod: "Department", faculty: "Faculty" };
const sections: { id: string; name: string; roles?: Profile["role"][] }[] = [
  { id: "overview", name: "Overview" }, { id: "accounts", name: "User access", roles: ["admin"] },
  { id: "academic", name: "Academic records", roles: ["admin", "hod"] }, { id: "rosters", name: "Rosters and allocations" },
  { id: "marks", name: "Marks imports", roles: ["admin", "faculty"] }, { id: "marks-review", name: "Marks review", roles: ["hod"] },
  { id: "analytics", name: "Analytics and reports" },
  { id: "mentoring", name: "Mentoring" }, { id: "studio", name: "AI workspace" },
  { id: "policies", name: "Academic policies", roles: ["admin"] }, { id: "audit", name: "Audit log", roles: ["admin", "hod"] },
];
type Dashboard = { offerings: Offering[]; totals: { offerings: number; assessments: number; published: number;
    students?: number; faculty?: number; programmes?: number; subjects?: number; validated_imports?: number;
    rostered_students: number; course_enrolments: number; active_mentees: number; followups_due: number };
  coverage: { published_records: number; published_roster: number; unpublished_assessments: number };
  imports: { validated: number; rejected: number; published: number };
  academic_years: { academic_year: string; offerings: number; assessments: number; published: number }[];
  recent_activity: { action: string; entity_type: string; created_at: string }[];
  aggregate_performance: { level: string; group: string; policy_version_id: number | null;
    offering_count: number; assessment_count: number; included_count: number; recorded_count: number;
    roster_count: number; average_percentage: string | null; coverage_percentage: string | null }[];
  assessment_performance: { scope: Offering; assessment: string; assessment_id: number; version_id: number | null;
    policy_version_id: number | null; average_percentage: string | null; recorded_count: number; included_count: number;
    roster_count: number | null; learners: Record<string, number> | null }[];
  assessments: { assessment_id: number; offering_id: number; name: string; version_id: number | null;
    version_number: number; enrolled_count: number; recorded_count: number }[] };

function Overview({ dashboard, profile }: { dashboard: Dashboard; profile: Profile }) {
  const [filter, setFilter] = useState("");
  const offerings = dashboard.offerings.filter(item => Object.values(item).join(" ").toLowerCase().includes(filter.toLowerCase()));
  const ids = new Set(offerings.map(item => item.id));
  return <><div className="workspace-summary">
    <div><span>Authorized course offerings</span><strong>{dashboard.totals.offerings}</strong></div>
    <div><span>Configured assessments</span><strong>{dashboard.totals.assessments}</strong></div>
    <div><span>Assessments with published marks</span><strong>{dashboard.totals.published}</strong></div>
    {profile.role === "admin" && Object.entries({ "Active students": dashboard.totals.students, "Active faculty": dashboard.totals.faculty,
      "Active programmes": dashboard.totals.programmes, "Active subjects": dashboard.totals.subjects,
      "Validated imports awaiting publication": dashboard.totals.validated_imports }).map(([label, value]) =>
      <div key={label}><span>{label}</span><strong>{value ?? "—"}</strong></div>)}
    {profile.role !== "admin" && <div><span>Rostered students in authorized offerings</span><strong>{dashboard.totals.rostered_students}</strong>
      <p>{dashboard.totals.course_enrolments} course enrolments</p></div>}
    <div><span>Active mentees in your scope</span><strong>{dashboard.totals.active_mentees}</strong></div>
    <div><span>Mentoring reviews due</span><strong>{dashboard.totals.followups_due}</strong></div>
  </div><section className="offerings"><div className="offerings-heading"><h2>{profile.role === "faculty" ? "My course offerings" : "Course offerings"}</h2></div>
    <label className="full-field">Filter course offerings<input type="search" placeholder="Subject, programme, section, or year" value={filter} onChange={e => setFilter(e.target.value)} /></label>
    <DataTable headers={["Offering ID", "Subject", "Programme", "Semester", "Section", "Academic year"]} rows={offerings.map(item =>
      [item.id, `${item.code} · ${item.subject}`, item.programme, item.semester, item.section, item.academic_year])} />
  </section><section className="offerings"><h2>Performance and learner support by assessment</h2>
    <DataTable headers={["Subject / assessment", "Academic context", "Average (%)", "Coverage", "Configured learner distribution", "Policy"]}
      rows={dashboard.assessment_performance.filter(item => ids.has(item.scope.id)).map(item => [
        `${item.scope.code} · ${item.scope.subject} / ${item.assessment}`,
        `${item.scope.programme} · ${item.scope.semester} / ${item.scope.section} · ${item.scope.academic_year}`,
        item.version_id === null || item.average_percentage === null ? "Unpublished" : `${formatNumber(item.average_percentage)}%`,
        item.version_id === null ? "—" : `${item.recorded_count}/${item.roster_count} recorded · ${item.included_count} included`,
        item.version_id === null ? "—" : item.learners
          ? Object.entries(item.learners).map(([label, count]) => `${label}: ${count}`).join(" · ")
          : "Threshold policy required",
        item.policy_version_id === null ? "Not configured" : `Version ${item.policy_version_id}`,
      ])} />
  </section><section className="offerings"><h2>Assessment completion</h2>
    <p>Latest published versions contain {dashboard.coverage.published_records} recorded marks across {dashboard.coverage.published_roster} roster places.
      {" "}{dashboard.coverage.unpublished_assessments} configured assessments have no published version; these are not counted as zero marks.</p>
    <DataTable headers={["Offering ID", "Assessment", "Latest version", "Recorded / roster"]}
    rows={dashboard.assessments.filter(item => ids.has(item.offering_id)).map(item => [item.offering_id, item.name,
      item.version_id ? `${item.version_number} (ID ${item.version_id})` : "Unpublished", item.version_id ? `${item.recorded_count} / ${item.enrolled_count}` : "—"])}/></section>
  {profile.role !== "faculty" && <section className="offerings">
    <h2>{profile.role === "admin" ? "Department performance" : "Department performance by academic group"}</h2>
    <p>Normalized averages are weighted by included marks from published versions. A learner may contribute results to more than one assessment; this is not a CIA/ESE-weighted or equivalency score.</p>
    {dashboard.aggregate_performance.length
      ? <DataTable headers={[profile.role === "admin" ? "Department" : "Grouping", "Offerings", "Published assessments",
        "Average (%)", "Recorded / roster coverage", "Policy version"]}
        rows={dashboard.aggregate_performance.map(item => [
          profile.role === "admin" ? item.group : `${item.level}: ${item.group}`,
          item.offering_count, item.assessment_count,
          item.average_percentage === null ? "No included results" : `${formatNumber(item.average_percentage)}%`,
          `${item.recorded_count}/${item.roster_count}${item.coverage_percentage === null ? "" : ` (${formatNumber(item.coverage_percentage)}%)`}`,
          item.policy_version_id ?? "Not configured",
        ])} />
      : <p className="empty-state">No published assessment results are available for this aggregate view.</p>}
  </section>}
  {profile.role !== "faculty" && <section className="offerings"><h2>Academic-year overview</h2>
    <DataTable headers={["Academic year", "Authorized offerings", "Assessments", "Published"]}
      rows={dashboard.academic_years.map(item => [item.academic_year, item.offerings, item.assessments, item.published])} />
  </section>}
  <section className="offerings"><h2>Import activity in your authorized scope</h2>
    <DataTable headers={["Validated", "Rejected", "Published"]} rows={[[dashboard.imports.validated, dashboard.imports.rejected, dashboard.imports.published]]} />
  </section><section className="offerings"><h2>{profile.role === "faculty" ? "Recent import activity" : "Recent administrative activity"}</h2>
    {dashboard.recent_activity.length
      ? <DataTable headers={["Activity", "Record type", "Recorded at"]}
        rows={dashboard.recent_activity.map(item => [item.action.replaceAll(".", " "), item.entity_type, item.created_at])} />
      : <p className="empty-state">No recent activity is available in this scope.</p>}
  </section></>;
}

function SessionWorkspace({ profile, api }: { profile: Profile; api: Api }) {
  const [params] = useSearchParams();
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [revision, setRevision] = useState(0);
  const tabs = sections.filter(item => !item.roles || item.roles.includes(profile.role));
  const selected = tabs.find(item => item.id === params.get("section")) ?? tabs[0];
  const dashboard = useResource<Dashboard>(api, "/dashboard", revision);
  const refresh = () => setRevision(value => value + 1);
  const offerings = dashboard.data?.offerings ?? [];
  return <div className="workspace" data-role={profile.role}><a className="skip" href="#workspace-content">Skip to workspace content</a><aside className="workspace-sidebar"><Link to="/" className="workspace-brand">CHRIST <small>ACADEMIC INTELLIGENCE</small></Link>
    <button className="workspace-menu" aria-expanded={navigationOpen} aria-controls="workspace-navigation" onClick={() => setNavigationOpen(!navigationOpen)}>{navigationOpen ? "Close navigation" : "Workspace menu"}</button>
    <nav id="workspace-navigation" aria-label="Workspace" className={navigationOpen ? "workspace-navigation expanded" : "workspace-navigation"}>{tabs.map(tab => <Link key={tab.id} aria-current={selected.id === tab.id ? "page" : undefined}
      onClick={() => setNavigationOpen(false)} to={`/workspace?section=${tab.id}`}>{tab.name}</Link>)}</nav>
  </aside><div className="workspace-main"><header className="workspace-header"><span>{profile.role === "hod" ? "HOD" : profile.role} · {profile.email}</span><UserButton /></header>
    <main className="workspace-body" id="workspace-content" tabIndex={-1}><p className="scope-label">{roleName[profile.role]} workspace</p><h1>{selected.name}</h1>
      {profile.role === "faculty" && selected.id === "overview" && <nav className="faculty-tools" aria-label="Faculty tools">
        <Link to="/workspace?section=marks">Import marks <span aria-hidden="true">↗</span></Link>
        <Link to="/workspace?section=analytics">Explore assessments <span aria-hidden="true">↗</span></Link>
        <Link to="/workspace?section=studio">Open AI workspace <span aria-hidden="true">↗</span></Link>
      </nav>}
      <Feedback error={dashboard.error} loading={dashboard.loading} />
      {selected.id === "overview" && dashboard.data && <Overview dashboard={dashboard.data} profile={profile} />}
      {selected.id === "accounts" && <Administration key="accounts" api={api} accounts changed={refresh} />}
      {selected.id === "academic" && <Administration key="academic" api={api} changed={refresh} readOnly={profile.role === "hod"} />}
      {selected.id === "rosters" && <Relationships api={api} offerings={offerings} role={profile.role} />}
      {selected.id === "marks" && <MarksWorkspace api={api} offerings={offerings} changed={refresh} />}
      {selected.id === "marks-review" && <MarksReview api={api} />}
      {selected.id === "analytics" && <AssessmentWorkspace api={api} offerings={offerings} role={profile.role} />}
      {selected.id === "mentoring" && <Mentoring api={api} role={profile.role} />}
      {selected.id === "studio" && <Studio api={api} offerings={offerings} />}
      {selected.id === "policies" && <Policies api={api} />}
      {selected.id === "audit" && <Audit api={api} />}
    </main>
  </div></div>;
}

export default function Workspace() {
  const { isLoaded, isSignedIn, getToken, sessionId } = useAuth();
  const api = useCallback<Api>(async (path, init) => {
    const token = await getToken();
    if (!token || !sessionId) throw new Error("Sign in again to open your workspace.");
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${token}`);
    const response = await fetch(`${baseUrl}/api${path}`, { ...init, headers, cache: "no-store" });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(typeof payload.error === "string" ? payload.error : "The workspace service is unavailable.");
    }
    return response;
  }, [getToken, sessionId]);
  const profile = useResource<Profile>(api, isSignedIn ? "/me" : "", sessionId ?? "signed-out");
  if (!isLoaded || profile.loading) return <p className="workspace-loading" role="status">Loading your workspace…</p>;
  if (!isSignedIn) return <Navigate to="/sign-in" replace />;
  if (!profile.data) return <main className="workspace-body"><h1>Workspace access</h1>
    <p role="alert">{profile.error ?? "Your account is unavailable."} Contact your administrator if you need access.</p><UserButton /></main>;
  return <SessionWorkspace key={sessionId} profile={profile.data} api={api} />;
}
