import { useId, useState } from "react";
import { Api, Assessment, Items, Offering, download, sendJson, useResource } from "./api";
import { Bars, Summary, SummaryView, formatNumber } from "./AssessmentWorkspace";
import { DataTable, Feedback, OfferingSelect, useAction } from "./WorkspaceControls";

type Thread = { id: number; title: string; offering_id: number };
type Run = { id: number; parent_id: number | null; user_question: string; tool: string;
  result: { explanation: { mode: string; text: string }; all_offerings?: boolean;
    datasets: (Summary & { scope: { assessment_id: number; offering_id: number } })[];
    movement?: { student_id: number; first: string; second: string; change: string }[] } };

export function MovementScatter({ items }: { items: { first: string; second: string }[] }) {
  const id = useId();
  const width = 360;
  const height = 340;
  const plot = { left: 48, right: 18, top: 18, bottom: 48 };
  const plotWidth = width - plot.left - plot.right;
  const plotHeight = height - plot.top - plot.bottom;
  const points = items.map(item => ({
    first: Number(item.first),
    second: Number(item.second),
    x: plot.left + (Number(item.first) * plotWidth) / 100,
    y: plot.top + ((100 - Number(item.second)) * plotHeight) / 100,
  }));
  return <figure className="scatter-chart">
    <figcaption>Normalized assessment comparison · {items.length} learners present in both</figcaption>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby={`${id}-title ${id}-description`}>
      <title id={`${id}-title`}>Learner assessment comparison scatter plot</title>
      <desc id={`${id}-description`}>Each point represents one learner. Horizontal axis is the first assessment percentage; vertical axis is the second assessment percentage. The diagonal marks equal scores.</desc>
      {[0, 25, 50, 75, 100].map(value => {
        const x = plot.left + (value * plotWidth) / 100;
        const y = plot.top + ((100 - value) * plotHeight) / 100;
        return <g key={value}>
          <line className="trend-gridline" x1={x} x2={x} y1={plot.top} y2={height - plot.bottom} />
          <line className="trend-gridline" x1={plot.left} x2={width - plot.right} y1={y} y2={y} />
          <text className="trend-axis-label" x={x} y={height - plot.bottom + 18} textAnchor="middle">{value}</text>
          <text className="trend-axis-label" x={plot.left - 8} y={y + 4} textAnchor="end">{value}</text>
        </g>;
      })}
      <line className="scatter-equality" x1={plot.left} y1={height - plot.bottom}
        x2={width - plot.right} y2={plot.top} />
      {points.map((point, index) => <circle key={index} className="trend-point" cx={point.x} cy={point.y} r="4">
        <title>{`First assessment ${formatNumber(point.first)}%, second assessment ${formatNumber(point.second)}%`}</title>
      </circle>)}
      <text className="trend-axis-label" x={width / 2} y={height - 5} textAnchor="middle">First assessment (%)</text>
      <text className="trend-axis-label" transform={`translate(12 ${height / 2}) rotate(-90)`} textAnchor="middle">Second assessment (%)</text>
    </svg>
  </figure>;
}

export default function Studio({ api, offerings }: { api: Api; offerings: Offering[] }) {
  const [thread, setThread] = useState("");
  const [offering, setOffering] = useState("");
  const [parent, setParent] = useState<number | null>(null);
  const [assessment, setAssessment] = useState("");
  const [comparison, setComparison] = useState("");
  const [scope, setScope] = useState("");
  const [question, setQuestion] = useState("");
  const [revision, setRevision] = useState(0);
  const action = useAction();
  const threads = useResource<Items<Thread>>(api, "/ai/threads", revision);
  const opened = useResource<Thread & Items<Run>>(api, thread && `/ai/threads/${thread}`, revision);
  const assessments = useResource<Items<Assessment>>(api, opened.data && `/offerings/${opened.data.offering_id}/assessments` || "");
  const publishedAssessments = (assessments.data?.items ?? []).filter(
    (item): item is Assessment & { latest_version_id: number } =>
      item.latest_version_id !== null && item.latest_version_id !== undefined,
  );
  return <section className="offerings studio"><h2>AI analytics workspace</h2>
    <p>Ask about summaries, distributions, learner classification, or assessment changes. Keep student identifiers out of questions.</p>
    <Feedback error={threads.error || opened.error || assessments.error || action.error} loading={threads.loading || opened.loading || action.busy} message={action.message} />
    <div className="studio-layout"><aside aria-label="Saved conversations"><h3>Saved conversations</h3>
      <button onClick={() => { setThread(""); setParent(null); setQuestion(""); }}>New thread</button>
      {threads.data?.items.map(item => <button key={item.id} aria-pressed={thread === String(item.id)} onClick={() => {
        setThread(String(item.id)); setParent(null); setAssessment(""); setComparison(""); setScope(""); setQuestion("");
      }}>{item.title}</button>)}
    </aside><div>
      {!thread && <form className="control-grid" onSubmit={event => {
        event.preventDefault();
        const title = new FormData(event.currentTarget).get("title");
        void action.run(async () => {
          const response = await api("/ai/threads", sendJson("POST", { title, offering_id: +offering }));
          const data = await response.json();
          setThread(String(data.id)); setAssessment(""); setComparison(""); setScope(""); setRevision(revision + 1);
        }, "Thread saved.");
      }}><OfferingSelect items={offerings} value={offering} change={setOffering} />
        <label>Thread title<input name="title" required maxLength={100} /></label>
        <button className="primary" disabled={!offering || action.busy}>Create thread</button></form>}
      {opened.data && <><div className="offerings-heading"><h3>{opened.data.title}</h3><button disabled={action.busy} onClick={() => {
        const title = window.prompt("Thread title", opened.data!.title);
        if (!title?.trim()) return;
        void action.run(async () => { await api(`/ai/threads/${thread}`, sendJson("PATCH", { title })); setRevision(revision + 1); });
      }}>Rename</button></div>
      <form onSubmit={event => {
        event.preventDefault();
        const parentId = parent ?? opened.data!.items[0]?.id;
        const datasets = assessment ? [Number(assessment), ...(comparison ? [Number(comparison)] : [])] : undefined;
        void action.run(async () => {
          await api(`/ai/threads/${thread}/runs`, sendJson("POST", { question, parent_id: parentId, assessment_ids: datasets,
            all_offerings: scope ? scope === "all" : undefined }));
          setQuestion(""); setParent(null); setRevision(revision + 1);
        }, "Analysis saved.");
      }}><div className="control-grid"><label>Assessment<select value={assessment} onChange={event => { setAssessment(event.target.value); setComparison(""); }}>
        <option value="">{publishedAssessments.length
          ? opened.data.items.length ? "Use conversation context" : "Select a published assessment"
          : "No published assessments available"}</option>
        {publishedAssessments.map(item => <option key={item.id} value={item.id}>{item.name} · Version ID {item.latest_version_id}</option>)}
      </select></label><label>Comparison assessment<select value={comparison} disabled={!assessment} onChange={event => setComparison(event.target.value)}>
        <option value="">None</option>{publishedAssessments.filter(item => item.id !== +assessment).map(item =>
          <option key={item.id} value={item.id}>{item.name} · Version ID {item.latest_version_id}</option>)}
      </select></label><label>Course scope<select value={scope} onChange={event => setScope(event.target.value)}>
        <option value="">Follow thread context</option><option value="one">Thread offering</option><option value="all">All authorized offerings</option>
      </select></label></div>
      <label className="full-field">Question<textarea rows={3} maxLength={1000} required value={question} onChange={event => setQuestion(event.target.value)} /></label>
      {parent && <p>Branching from analysis {parent}. <button type="button" onClick={() => setParent(null)}>Use latest instead</button></p>}
      <button className="primary" disabled={action.busy || !question.trim() || (!assessment && !opened.data.items.length)}>Run analysis</button></form>
      {opened.data.items.map(run => <article key={run.id} className="studio-result"><h3>{run.user_question}</h3>
        <p>Analysis {run.id}{run.parent_id ? ` · Follow-up to ${run.parent_id}` : ""}</p>
        <p>{run.result.explanation.mode === "provider" ? "Provider methodology note" : "Local analysis mode"} · {run.result.explanation.text}</p>
        {run.result.datasets.length > 1 && <Bars label="Average normalized percentage by source" maximum={100}
          values={run.result.datasets.filter(dataset => dataset.measures.average_percentage !== null).map(dataset =>
            [`${dataset.source.name} (version ID ${dataset.source.id})`, Number(dataset.measures.average_percentage)])} />}
        {run.result.datasets.map(dataset => run.result.datasets.length > 2 ?
          <details key={dataset.source.id}><summary>{dataset.source.name} · Offering {dataset.scope.offering_id} · Version ID {dataset.source.id}</summary>
            <SummaryView summary={dataset} /></details> : <SummaryView key={dataset.source.id} summary={dataset} />)}
        {run.result.movement && (run.result.movement.length
          ? <><MovementScatter items={run.result.movement} /><h4>Students present in both assessments</h4>
            <DataTable headers={["Student ID", "First (%)", "Second (%)", "Change (points)"]}
              rows={run.result.movement.map(item => [item.student_id, formatNumber(item.first), formatNumber(item.second), formatNumber(item.change)])} /></>
          : <p className="empty-state">No learners were present in both selected assessment snapshots.</p>)}
        <div className="control-actions"><button onClick={() => { setParent(run.id); setAssessment(""); setComparison(""); setScope(""); }}>Branch from this result</button>
          <button disabled={action.busy} onClick={() => void action.run(() => download(api, "/reports/scoped-performance", "analysis.pdf", sendJson("POST", {
            format: "pdf", datasets: run.result.datasets.map(dataset => ({ offering_id: dataset.scope.offering_id,
              assessment_id: dataset.scope.assessment_id, version_id: dataset.source.id, policy_id: dataset.policy_version_id,
            })),
          })))}>Export assessment summaries</button></div>
      </article>)}
      </>}
    </div></div>
  </section>;
}
