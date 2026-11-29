import { useState } from "react";
import { Api, Item, Items, Offering, offeringLabel, sendJson, useResource } from "./api";

export function OfferingSelect({ items, value, change }: { items: Offering[]; value: string; change: (value: string) => void }) {
  return <label>Course offering<select value={value} onChange={e => change(e.target.value)}>
    <option value="">Select a course</option>{items.map(item => <option key={item.id} value={item.id}>{offeringLabel(item)}</option>)}
  </select></label>;
}

export function DataTable({ headers, rows }: { headers: string[]; rows: React.ReactNode[][] }) {
  if (!rows.length) return <p className="empty-state">No records available.</p>;
  return <div className="table-wrap"><table><thead><tr>{headers.map(header => <th scope="col" key={header}>{header}</th>)}</tr></thead>
    <tbody>{rows.map((row, index) => <tr key={index}>{row.map((value, col) => <td key={col}>{value}</td>)}</tr>)}</tbody></table></div>;
}

export function Feedback({ error, loading, message }: { error?: string; loading?: boolean; message?: string }) {
  return <>{error && <p className="feedback error" role="alert">{error}</p>}{loading && <p role="status">Loading…</p>}
    {message && <p className="feedback" role="status">{message}</p>}</>;
}

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  async function run(action: () => Promise<unknown>, success = "") {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
      setMessage(success);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to complete the action.");
    } finally {
      setBusy(false);
    }
  }
  return { run, busy, error, message };
}

type Field = { key: string; label: string; type?: string; choices?: string[]; optional?: boolean };

export function RecordForm({ fields, selected, submit, busy, submitLabel = "Save" }: {
  fields: Field[]; selected?: Item; submit: (value: Record<string, unknown>) => void; busy: boolean; submitLabel?: string;
}) {
  return <form className="control-grid" onSubmit={event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = Object.fromEntries(fields.map(field => {
      const raw = form.get(field.key);
      if (field.type === "checkbox") return [field.key, raw === "on"];
      if (field.type === "number") return [field.key, raw === "" ? null : Number(raw)];
      return [field.key, raw];
    }));
    submit(value);
  }}>
    {fields.map(field => <label key={field.key}>{field.label}{field.choices
      ? <select name={field.key} defaultValue={String(selected?.[field.key] ?? field.choices[0])}>{field.choices.map(choice => <option key={choice}>{choice}</option>)}</select>
      : <input name={field.key} type={field.type ?? "text"} required={!field.optional && field.type !== "checkbox"}
        defaultValue={field.type === "checkbox" ? undefined : String(selected?.[field.key] ?? "")}
        defaultChecked={field.type === "checkbox" ? Boolean(selected?.[field.key] ?? true) : undefined} />}</label>)}
    <button className="primary" disabled={busy}>{submitLabel}</button>
  </form>;
}

const f = (key: string, label: string, type?: string): Field => ({ key, label, type });
const name = f("name", "Name");
async function pilotDepartment(api: Api) {
  let after: number | null = null;
  let departmentId: number | undefined;
  do {
    const response: Response = await api("/academic/departments" + (after ? `?after=${after}` : ""));
    const page: Items<Item> = await response.json();
    for (const item of page.items) {
      if (!item.active) continue;
      if (departmentId !== undefined) throw new Error("Multiple active departments are configured. Ask the pilot administrator to confirm the department.");
      departmentId = item.id;
    }
    after = page.next_after ?? null;
  } while (after);
  if (departmentId === undefined) throw new Error("Set up the pilot department in Academic records before saving this record.");
  return departmentId;
}
const active = f("active", "Active", "checkbox");
const entities: Record<string, { label: string; create: Field[]; edit: Field[] }> = {
  departments: { label: "Departments", create: [name], edit: [] },
  programmes: { label: "Programmes", create: [name], edit: [name, active] },
  academic_years: { label: "Academic years", create: [name, f("starts_on", "Starts on", "date"), f("ends_on", "Ends on", "date")], edit: [name] },
  semesters: { label: "Semesters", create: [f("programme_id", "Programme ID", "number"), name], edit: [name] },
  sections: { label: "Sections", create: [f("semester_id", "Semester ID", "number"), name], edit: [name] },
  subjects: { label: "Subjects", create: [f("code", "Subject code"), name], edit: [f("code", "Subject code"), name, active] },
  students: { label: "Students", create: [f("register_number", "Register number"), name], edit: [name, active] },
  course_offerings: { label: "Course offerings", create: [f("subject_id", "Subject ID", "number"), f("section_id", "Section ID", "number"), f("academic_year_id", "Academic year ID", "number")], edit: [] },
  assessments: { label: "Assessments", create: [f("offering_id", "Offering ID", "number"), name, f("maximum", "Maximum marks")], edit: [name] },
};

export function Administration({ api, accounts, readOnly, changed }: { api: Api; accounts?: boolean; readOnly?: boolean; changed: () => void }) {
  const [entity, setEntity] = useState("departments");
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [after, setAfter] = useState<number | null>(null);
  const [selected, setSelected] = useState<Item>();
  const [revision, setRevision] = useState(0);
  const action = useAction();
  const path = accounts ? "/users" : `/academic/${entity}`;
  const roleField = { key: "role", label: "Role", choices: ["faculty", "hod", "admin"] };
  const fields = accounts ? (selected ? [{ ...name, optional: true }, roleField, active] : [name, f("email", "Email", "email"), roleField])
    : entities[entity][selected ? "edit" : "create"];
  const listing = useResource<Items<Item> & { invitations_enabled?: boolean }>(api, `${path}?search=${encodeURIComponent(search)}${role ? `&role=${role}` : ""}${after ? `&after=${after}` : ""}`, revision);
  const columns = accounts ? ["name", "email", "role", "department_id", "active", "linked_at", "invited_at"] : [...new Set([...entities[entity].create, ...entities[entity].edit].map(field => field.key))];
  return <section className="offerings"><h2>{accounts ? "User access" : "Academic records"}</h2>
    {accounts && <p>Approve the verified primary email the user will sign in with. Faculty and department heads are assigned to the pilot department.</p>}
    <div className="control-grid">
      {!accounts && <label>Records<select value={entity} onChange={event => { setEntity(event.target.value); setSelected(undefined); setAfter(null); setSearch(""); }}>
        {Object.entries(entities).filter(([key]) => !readOnly || key !== "students").map(([key, config]) => <option key={key} value={key}>{config.label}</option>)}
      </select></label>}
      {accounts && <label>Role filter<select value={role} onChange={event => { setRole(event.target.value); setAfter(null); }}>
        <option value="">All roles</option><option>admin</option><option>hod</option><option>faculty</option>
      </select></label>}
      <label>Search<input type="search" value={search} onChange={event => { setSearch(event.target.value); setAfter(null); }} /></label>
    </div>
    <Feedback error={listing.error || action.error} loading={listing.loading} message={action.message} />
    {listing.data && <DataTable headers={["ID", ...columns.map(key => key.replaceAll("_", " ")), ...(!readOnly ? ["Edit"] : [])]} rows={listing.data.items.map(item => [item.id,
      ...columns.map(key => item[key] == null ? "—" : String(item[key])), ...(!readOnly ? [accounts || entities[entity].edit.length > 0 ?
        <div key={item.id} className="control-actions"><button type="button" onClick={() => setSelected(item)}>Edit {item.id}</button>
          {accounts && listing.data?.invitations_enabled && !!item.active && !item.invited_at && !item.linked_at &&
            <button type="button" disabled={action.busy} onClick={() => {
              if (!window.confirm("Send a Clerk invitation to the approved account?")) return;
              void action.run(async () => {
                await api(`/users/${item.id}/invite`, { method: "POST" }); setRevision(value => value + 1);
              }, "Invitation sent.");
            }}>Invite {item.id}</button>}
        </div> : "—"] : [])])} />}
    <div className="control-actions">{after && <button onClick={() => setAfter(null)}>First page</button>}
      {listing.data?.next_after && <button onClick={() => setAfter(listing.data!.next_after!)}>Next page</button>}</div>
    {!readOnly && (accounts || entity !== "departments" || (listing.data?.items.length === 0 && !search && !after)) && <><h3>{selected ? `Edit record ${selected.id}` : accounts ? "Approve account" : "Add record"}</h3>
    {selected && <button type="button" onClick={() => setSelected(undefined)}>Cancel edit</button>}
    <RecordForm key={`${entity}-${selected?.id ?? "new"}-${revision}`} fields={fields} selected={selected} busy={action.busy} submit={value => {
      if (selected && !window.confirm("Save these changes?")) return;
      void action.run(async () => {
        if (accounts && value.role !== "admin") {
          value.department_id = selected?.department_id ?? await pilotDepartment(api);
        } else if (!accounts && !selected && ["programmes", "subjects", "students"].includes(entity)) {
          value.department_id = await pilotDepartment(api);
        }
        await api(selected ? `${path}/${selected.id}` : path, sendJson(selected ? "PATCH" : "POST", value));
        setSelected(undefined);
        setRevision(revision + 1);
        changed();
      }, "Record saved.");
    }} /></>}
  </section>;
}
