import { useState } from "react";
import { Api, Item, Items, Offering, Profile, download, sendJson, useResource } from "./api";
import { DataTable, Feedback, OfferingSelect, RecordForm, useAction } from "./WorkspaceControls";

export function Relationships({ api, offerings, role }: { api: Api; offerings: Offering[]; role: Profile["role"] }) {
  const [offering, setOffering] = useState("");
  const [relation, setRelation] = useState("enrolments");
  const [revision, setRevision] = useState(0);
  const action = useAction();
  const path = offering && `/offerings/${offering}/${relation}`;
  const listing = useResource<Items<Item>>(api, path, revision);
  const permitted = role === "admin" || (role === "hod" && relation === "allocations");
  const candidates = useResource<Items<Item>>(api, offering && permitted && relation === "allocations" ? `/offerings/${offering}/eligible-faculty` : "");
  const id = relation === "allocations" ? "user_id" : "student_id";
  return <section className="offerings"><h2>Course rosters and allocations</h2><div className="control-grid">
    <OfferingSelect items={offerings} value={offering} change={setOffering} />
    {role !== "faculty" && <label>Records<select value={relation} onChange={event => setRelation(event.target.value)}>
      <option value="enrolments">Enrolments</option><option value="allocations">Faculty allocations</option>
    </select></label>}</div>
    <Feedback error={listing.error || candidates.error || action.error} loading={listing.loading || candidates.loading || action.busy} message={action.message} />
    {listing.data && <DataTable headers={["ID", "Name or account", ...(permitted ? ["Action"] : [])]}
      rows={listing.data.items.map(item => [item.id, String(item.name ?? item.email), ...(permitted ? [<button key={item.id}
        disabled={action.busy} onClick={() => {
          if (!window.confirm("Remove this assignment?")) return;
          void action.run(async () => { await api(path, sendJson("DELETE", { [id]: item.id })); setRevision(revision + 1); }, "Assignment removed.");
        }}>Remove</button>] : [])])} />}
    {path && permitted && relation === "allocations" && <form className="control-grid" onSubmit={event => {
      event.preventDefault();
      const target = Number(new FormData(event.currentTarget).get("faculty"));
      void action.run(async () => { await api(path, sendJson("PUT", { user_id: target })); setRevision(revision + 1); }, "Faculty assigned.");
    }}><label>Faculty account<select required name="faculty"><option value="">Select faculty</option>{candidates.data?.items
        .filter(item => !listing.data?.items.some(assigned => assigned.id === item.id)).map(item =>
          <option key={item.id} value={item.id}>{String(item.email)}</option>)}</select></label>
      <button className="primary" disabled={action.busy}>Assign</button></form>}
    {path && permitted && relation === "enrolments" && <RecordForm key={`${path}-${revision}`} fields={[{ key: id, label: "Student ID", type: "number" }]}
      busy={action.busy} submitLabel="Assign" submit={data => void action.run(async () => {
        await api(path, sendJson("PUT", data)); setRevision(revision + 1);
      }, "Assignment saved.")} />}
  </section>;
}

export function Audit({ api }: { api: Api }) {
  const listing = useResource<Items<Item>>(api, "/audit");
  return <section className="offerings"><h2>Recent audit events</h2><Feedback error={listing.error} loading={listing.loading} />
    {listing.data && <DataTable headers={["Date", "Action", "Record", "Actor ID"]} rows={listing.data.items.map(item =>
      [String(item.created_at), String(item.action), `${item.entity_type} ${item.entity_id}`, String(item.actor_id ?? "System")])} />}</section>;
}

export function Policies({ api }: { api: Api }) {
  const [department, setDepartment] = useState("");
  const [revision, setRevision] = useState(0);
  const action = useAction();
  const departments = useResource<Items<Item>>(api, "/academic/departments");
  const path = department && `/departments/${department}/policies`;
  const listing = useResource<Items<Item>>(api, path, revision);
  const statuses = ["absent", "missing", "withheld", "exempt"];
  return <section className="offerings"><h2>Academic policy versions</h2>
    <p>Save the approved policy as a new version. Blank sections leave those measures unconfigured.</p>
    <label className="full-field">Department<select value={department} onChange={event => setDepartment(event.target.value)}>
      <option value="">Select a department</option>{departments.data?.items.map(item => <option key={item.id} value={item.id}>{String(item.name)}</option>)}
    </select></label>
    <Feedback error={departments.error || listing.error || action.error} loading={departments.loading || listing.loading || action.busy} message={action.message} />
    {listing.data && <><DataTable headers={["ID", "Created", "Settings"]} rows={listing.data.items.map(item =>
      [item.id, String(item.created_at), <code key={item.id}>{JSON.stringify(item.settings)}</code>])} />
      <form key={`${department}-${revision}`} onSubmit={event => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const value: Record<string, unknown> = {};
        const average = String(form.get("average"));
        const fast = String(form.get("fast"));
        if (average || fast) value.learner_minimums = [average, fast];
        if (form.get("treatment")) value.status_treatment = Object.fromEntries(statuses.map(status => [status, form.get(status)]));
        if (form.get("pass")) value.pass_percentage = form.get("pass");
        if (form.get("places")) value.rounding_places = Number(form.get("places"));
        if (form.get("rounding_mode")) value.rounding_mode = form.get("rounding_mode");
        if (form.get("pass_basis")) value.pass_basis = form.get("pass_basis");
        if (!window.confirm("Save this policy version? Review all configured sections before confirming.")) return;
        void action.run(async () => {
          const weights = String(form.get("weights")).trim();
          if (weights) {
            try { value.assessment_weights = JSON.parse(weights); }
            catch { throw new Error("Provide valid JSON for the assessment weights."); }
          }
          await api(path, sendJson("POST", value)); setRevision(revision + 1);
        }, "Policy version saved.");
      }}><div className="control-grid">
        <label>Average learner minimum (%)<input name="average" type="number" min="0" max="100" step="any" /></label>
        <label>Fast learner minimum (%)<input name="fast" type="number" min="0" max="100" step="any" /></label>
        <label>Pass threshold (%)<input name="pass" type="number" min="0" max="100" step="any" /></label>
        <label>Rounding places<input name="places" type="number" min="0" max="6" /></label>
        <label>Rounding mode<select name="rounding_mode"><option value="">Unconfigured</option>
          <option value="half_up">Half up</option><option value="half_even">Half even</option><option value="half_down">Half down</option></select></label>
        <label>Pass threshold basis<select name="pass_basis"><option value="">Unconfigured</option>
          <option value="rounded">Rounded total</option><option value="unrounded">Unrounded total</option></select></label>
      </div><label className="full-field">Assessment weights by name (JSON object, optional)<textarea name="weights" rows={2} /></label>
      <fieldset><legend>Incomplete status treatment</legend><label className="check-label"><input type="checkbox" name="treatment" /> Apply these choices</label>
        <div className="control-grid">{statuses.map(status => <label key={status}>{status}<select name={status}><option value="exclude">Exclude</option><option value="zero">Count as zero</option></select></label>)}</div>
      </fieldset><button className="primary" disabled={action.busy}>Save policy version</button></form>
    </>}
  </section>;
}

export function Mentoring({ api, role }: { api: Api; role: Profile["role"] }) {
  const [selected, setSelected] = useState("");
  const [plan, setPlan] = useState("");
  const [revision, setRevision] = useState(0);
  const action = useAction();
  const path = "/mentoring/assignments";
  const assignments = useResource<Items<Item>>(api, path, revision);
  const history = useResource<Items<Item>>(api, selected && `${path}/${selected}/records`, revision);
  const plans = useResource<Items<Item>>(api, selected && `${path}/${selected}/plans`, revision);
  const active = assignments.data?.items.find(item => item.id === +selected);
  const states = ["not_started", "in_progress", "monitoring", "improved", "further_support", "closed"];
  return <section className="offerings"><h2>{role === "faculty" ? "My mentees" : "Mentoring and interventions"}</h2>
    <Feedback error={action.error || assignments.error || history.error || plans.error}
      loading={assignments.loading || history.loading || plans.loading || action.busy} message={action.message} />
    {assignments.data && <DataTable headers={["Student", "Mentor", "Status", "Details"]} rows={assignments.data.items.map(item => [
      String(item.student), String(item.mentor), item.ended_at ? "Ended" : String(item.status).replaceAll("_", " "),
      <button key={item.id} onClick={() => { setSelected(String(item.id)); setPlan(""); }}>Open assignment {item.id}</button>])} />}
    {role === "admin" && <><h3>Assign mentor</h3><RecordForm key={`assign-${revision}`} busy={action.busy} fields={[
      { key: "student_id", label: "Student ID", type: "number" }, { key: "mentor_id", label: "Faculty account ID", type: "number" },
    ]} submit={data => void action.run(async () => {
      await api(path, sendJson("POST", data)); setRevision(revision + 1);
    }, "Mentor assigned.")} /></>}
    {active && history.data && <><h3>Intervention plans · Assignment {selected}</h3>
      {plans.data && <DataTable headers={["Plan ID", "Goal", "Steps", "Target", "Status"]} rows={plans.data.items.map(item =>
        [item.id, String(item.goal), String(item.steps), String(item.target_date), String(item.status).replaceAll("_", " ")])} />}
      {role !== "hod" && !active.ended_at && <RecordForm key={`plan-${selected}-${revision}`} busy={action.busy}
        fields={[{ key: "goal", label: "Intervention goal" }, { key: "steps", label: "Planned steps" },
          { key: "target_date", label: "Target date", type: "date" }]} submitLabel="Create plan" submit={data => void action.run(async () => {
          await api(`${path}/${selected}/plans`, sendJson("POST", data)); setRevision(revision + 1);
        }, "Intervention plan saved.")} />}
      <h3>Follow-up history</h3><DataTable headers={["Meeting", "Review", "Concern", "Notes", "Recommendation", "Status", "Plan ID"]} rows={history.data.items.map(item =>
        ["meeting_date", "review_date", "concern", "notes", "recommendation", "status", "plan_id"].map(key => String(item[key] ?? "—")))} />
      <div className="control-actions">{["pdf", "xlsx", "csv"].map(format => <button key={format} disabled={action.busy} onClick={() =>
        void action.run(() => download(api, "/reports/mentoring", `mentoring-progress.${format}`, sendJson("POST", { assignment_id: +selected, format })))}>
        Export {format.toUpperCase()}</button>)}
        {role === "admin" && !active.ended_at && <button disabled={action.busy} onClick={() => {
          if (!window.confirm("End this mentoring assignment?")) return;
          void action.run(async () => { await api(`${path}/${selected}/end`, { method: "POST" }); setRevision(revision + 1); }, "Assignment ended.");
        }}>End assignment</button>}
      </div>
      {role !== "hod" && !active.ended_at && <><h3>Add follow-up</h3>
        <label className="full-field">Intervention plan<select value={plan} onChange={event => setPlan(event.target.value)}>
          <option value="">General follow-up</option>{plans.data?.items.map(item => <option key={item.id} value={item.id}>{String(item.goal)}</option>)}
        </select></label><RecordForm key={`${selected}-${revision}`} busy={action.busy}
        fields={[{ key: "meeting_date", label: "Meeting date", type: "date" }, { key: "review_date", label: "Review date", type: "date", optional: true },
          { key: "concern", label: "Concern" }, { key: "notes", label: "Notes" }, { key: "recommendation", label: "Recommendation" },
          { key: "status", label: "Progress", choices: states }]}
        submit={data => void action.run(async () => {
          await api(`${path}/${selected}/records`, sendJson("POST", { ...data, plan_id: plan ? Number(plan) : null })); setRevision(revision + 1);
        }, "Follow-up saved.")} /></>}
    </>}
  </section>;
}
