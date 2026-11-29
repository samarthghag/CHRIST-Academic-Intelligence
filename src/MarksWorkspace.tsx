import { useState } from "react";
import { Api, Assessment, Item, Items, Offering, download, sendJson, useResource } from "./api";
import { DataTable, Feedback, OfferingSelect, RecordForm, useAction } from "./WorkspaceControls";

type Result = { id?: number; state?: string; valid: boolean; row_count: number; valid_count: number; errors: { row: number; message: string }[] };

export default function MarksWorkspace({ api, offerings, changed }: { api: Api; offerings: Offering[]; changed: () => void }) {
  const [offering, setOffering] = useState("");
  const [assessment, setAssessment] = useState("");
  const [result, setResult] = useState<Result>();
  const [file, setFile] = useState<File>();
  const [mapping, setMapping] = useState(false);
  const [detected, setDetected] = useState<{ columns: string[]; suggested: Record<string, string> }>();
  const [manual, setManual] = useState(false);
  const [revision, setRevision] = useState(0);
  const [batch, setBatch] = useState("");
  const action = useAction();
  const assessments = useResource<Items<Assessment>>(api, offering && `/offerings/${offering}/assessments`);
  const base = assessment && `/offerings/${offering}/assessments/${assessment}`;
  const imports = useResource<Items<Item> & { can_publish: boolean; review_required: boolean }>(api, base && `${base}/imports`, revision);
  const errors = useResource<Items<{ row: number; message: string }>>(api, batch && base && `${base}/imports/${batch}/errors`);
  const versions = useResource<Items<Item>>(api, base && `${base}/versions`, revision);
  function changeSelection() { setResult(undefined); setBatch(""); }
  return <section className="offerings"><h2>Marks imports</h2>
    <p>Use CSV or Excel with <code>register_number</code>, <code>mark</code>, and optional <code>status</code>. Corrections update supplied rows and retain the remaining rows from the previous version.</p>
    <fieldset disabled={action.busy}>
      <legend>Assessment and source</legend>
      <div className="control-grid"><OfferingSelect items={offerings} value={offering} change={value => { setOffering(value); setAssessment(""); changeSelection(); }} />
        <label>Assessment<select value={assessment} onChange={event => { setAssessment(event.target.value); changeSelection(); }}>
          <option value="">Select an assessment</option>{assessments.data?.items.map(item => <option key={item.id} value={item.id}>{item.name} · Maximum {item.maximum}</option>)}
        </select></label>
        <label>Entry method<select value={manual ? "manual" : "file"} onChange={event => { setManual(event.target.value === "manual"); changeSelection(); }}>
          <option value="file">Upload a file</option><option value="manual">Enter CSV rows</option></select></label>
      </div>
      <form onChange={() => setResult(undefined)} onSubmit={event => {
        event.preventDefault();
        if (!base || (!manual && !file)) return;
        const fields = new FormData(event.currentTarget);
        const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        const drafting = submitter?.value === "draft";
        const saving = submitter?.value === "save" || drafting;
        const data = new FormData();
        data.append("file", manual ? new File([String(fields.get("manual"))], "manual.csv", { type: "text/csv" }) : file!);
        if (drafting) data.append("stage", "draft");
        if (!manual && mapping) {
          const columns = Object.fromEntries(["register_number", "mark", "status"].flatMap(key => {
            const name = String(fields.get(key) ?? "").trim().toLowerCase();
            return name ? [[key, name]] : [];
          }));
          data.append("mapping", JSON.stringify(columns));
        }
        void action.run(async () => {
          const response = await api(`${base}/${saving ? "imports" : "import-preview"}`, { method: "POST", body: data });
          setResult(await response.json());
          if (saving) setRevision(revision + 1);
        });
      }}>
        {manual ? <label className="full-field">CSV including the header<textarea name="manual" rows={5} required defaultValue={"register_number,mark,status\n"} /></label>
          : <div className="control-grid"><label>CSV or XLSX file<input required type="file" accept=".csv,.xlsx" onChange={e => { setFile(e.target.files?.[0]); setDetected(undefined); }} /></label>
            <label className="check-label"><input type="checkbox" checked={mapping} onChange={e => setMapping(e.target.checked)} /> Map custom columns</label>
            <button type="button" disabled={!file || !base} onClick={() => void action.run(async () => {
              const upload = new FormData();
              upload.append("file", file!);
              const response = await api(`${base}/import-columns`, { method: "POST", body: upload });
              setDetected(await response.json()); setMapping(true); setResult(undefined);
            }, "Review the detected column mapping before validating.")}>Detect columns</button></div>}
        {!manual && mapping && <div className="control-grid" key={detected ? detected.columns.join("|") : "manual"}>
          {([["register_number", "Register number column"], ["mark", "Marks column"], ["status", "Status column (optional)"]] as const).map(([name, label]) =>
            <label key={name}>{label}{detected ? <select name={name} required={name !== "status"} defaultValue={detected.suggested[name] ?? ""}>
              <option value="">Select a column</option>{detected.columns.map(column => <option key={column}>{column}</option>)}</select>
            : <input required={name !== "status"} name={name} />}</label>)}
        </div>}
        <div className="control-actions"><button className="primary" disabled={!base} value="preview">Validate source</button>
          <button disabled={!base} value="draft">Save draft</button>
          <button disabled={!result} value="save">Save validation batch</button></div>
      </form>
    </fieldset>
    <Feedback error={action.error || assessments.error || imports.error || errors.error || versions.error} loading={action.busy || assessments.loading || imports.loading} message={action.message} />
    {result && <div className="feedback" role="status"><strong>{result.state === "draft" ? "Draft saved" : result.valid ? "Validation passed" : "Validation needs attention"}</strong>
      <p>{result.row_count} rows checked. {result.id ? `Batch ${result.id} saved.` : "Preview only."}</p>
      {result.errors.length > 0 && <ul>{result.errors.map((error, index) => <li key={index}>Row {error.row} · {error.message}</li>)}</ul>}
    </div>}
    {imports.data && <><h3>Import history</h3><DataTable headers={["Batch", "Status", "Rows", "Base version", "Source", "Actions"]}
      rows={imports.data.items.map(item => [item.id, item.review_decision === "approve" && item.state === "validated" ? "Approved for publication" :
        item.review_decision === "reject" ? "Rejected at review" : imports.data?.review_required && item.state === "validated" ? "Awaiting review" : String(item.state),
        Number(item.row_count), String(item.base_version_id ?? "—"), item.archived ? "Archived" : "Pending archive",
        <div className="control-actions" key={item.id}>
          {item.state === "rejected" && <button onClick={() => setBatch(String(item.id))}>Errors</button>}
          <button disabled={action.busy} onClick={() => void action.run(() => download(api, `${base}/imports/${item.id}/source`,
            `marks-import-${item.id}.${item.source_extension}`))}>Original</button>
          {!!item.can_validate && <button disabled={action.busy} onClick={() => void action.run(async () => {
            const response = await api(`${base}/imports/${item.id}/validate`, { method: "POST" });
            setResult(await response.json()); setRevision(revision + 1);
          })}>Validate draft</button>}
          {!item.archived && item.state !== "draft" && <button disabled={action.busy} onClick={() => void action.run(async () => {
            await api(`${base}/imports/${item.id}/archive`, { method: "POST" }); setRevision(revision + 1);
          }, "Original archived.")}>Archive original</button>}
          {imports.data?.can_publish && item.state === "validated" && (!imports.data.review_required || item.review_decision === "approve") &&
            <button disabled={action.busy} onClick={() => {
            const reason = item.base_version_id ? window.prompt("Reason for the correction") : null;
            if (item.base_version_id && !reason?.trim()) return;
            if (!window.confirm("Publish this immutable marks version?")) return;
            void action.run(async () => {
              await api(`${base}/imports/${item.id}/publish`, sendJson("POST", { reason }));
              setRevision(revision + 1);
              changed();
            }, "Marks version published.");
          }}>Publish</button>}
        </div>])} />{!imports.data.can_publish && <p>Publication is unavailable for your account or the configured workflow.</p>}
    </>}
    {errors.data && <><h3>Batch {batch} errors</h3><DataTable headers={["Row", "Validation issue"]} rows={errors.data.items.map(item => [item.row, item.message])} />
      <button disabled={action.busy} onClick={() => void action.run(() => download(api, "/reports/marks-history", "import-validation.xlsx",
        sendJson("POST", { offering_id: +offering, assessment_id: +assessment, source_id: +batch, kind: "validation", format: "xlsx" })))}>
        Export validation report</button></>}
    {versions.data && <><h3>Published versions</h3><DataTable headers={["Version", "ID", "Previous ID", "Added", "Changed", "Correction reason", "Report"]}
      rows={versions.data.items.map(item => [Number(item.version_number), item.id, String(item.previous_version_id ?? "—"), Number(item.added_count),
        Number(item.changed_count), String(item.correction_reason ?? "—"), <button key={item.id} disabled={action.busy} onClick={() =>
          void action.run(() => download(api, "/reports/marks-history", "version-changes.xlsx", sendJson("POST",
            { offering_id: +offering, assessment_id: +assessment, source_id: item.id, kind: "version", format: "xlsx" })))}>Export changes</button>])} /></>}
  </section>;
}

export function MarksReview({ api }: { api: Api }) {
  const [path, setPath] = useState("");
  const [revision, setRevision] = useState(0);
  const queue = useResource<Items<Item> & { enabled: boolean }>(api, "/marks-review", revision);
  const batch = useResource<Items<{ student_id: number; status: string; mark: string | null }>>(api, path);
  const action = useAction();
  return <section className="offerings"><h2>Department marks review</h2>
    <Feedback error={queue.error || batch.error || action.error} loading={queue.loading || batch.loading || action.busy} message={action.message} />
    {queue.data?.enabled === false && <p>HOD review is disabled in the current publication workflow.</p>}
    {queue.data?.enabled && <><p>Review validated batches in your department. Approved batches can then be published by an administrator.</p>
      <DataTable headers={["Batch", "Subject", "Assessment", "Section", "Academic year", "Rows", "Review"]}
        rows={queue.data.items.map(item => [item.id, String(item.subject), String(item.assessment), String(item.section), String(item.academic_year),
          String(item.row_count), <button key={item.id} disabled={action.busy} onClick={() =>
            setPath(`/marks-review/offerings/${item.offering_id}/assessments/${item.assessment_id}/batches/${item.id}`)}>Open batch {item.id}</button>])} />
    </>}
    {batch.data && <><h3>Validated marks to review</h3>
      <DataTable headers={["Student ID", "Status", "Proposed mark"]} rows={batch.data.items.map(item => [item.student_id, item.status, item.mark ?? "—"])} />
      <RecordForm key={path} fields={[{ key: "decision", label: "Decision", choices: ["approve", "reject"] },
        { key: "reason", label: "Reason" }]} busy={action.busy} submitLabel="Save review" submit={data => {
          if (!window.confirm(`Record the decision to ${data.decision} this batch?`)) return;
          void action.run(async () => {
            await api(path, sendJson("POST", data)); setPath(""); setRevision(value => value + 1);
          }, "Review recorded.");
        }} />
    </>}
  </section>;
}
