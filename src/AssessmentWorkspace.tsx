import { useState } from "react";
import { Api, Assessment, Item, Items, Offering, Profile, download, sendJson, useResource } from "./api";
import { DataTable, Feedback, OfferingSelect, useAction } from "./WorkspaceControls";

export type Summary = {
  source: { id: number; name: string; version_number: number; maximum: string };
  policy_version_id: number | null;
  policy: { learner_minimums?: string[] };
  measures: { recorded_count: number; enrolled_count: number; included_count: number; unrecorded_count: number;
    average_percentage: string | null; raw_average: string | null; highest: string | null; lowest: string | null;
    median: string | null; standard_deviation: string | null; distribution: number[]; learners: Record<string, number> | null;
    statuses: Record<string, number> };
};

export function formatNumber(value?: string | number | null) {
  return value == null ? "—" : new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(Number(value));
}

export function Bars({ values, maximum, label }: { values: [string, number][]; maximum: number; label: string }) {
  return <figure className="bar-chart"><figcaption>{label}</figcaption>
    {values.map(([name, value]) => <div className="bar-row" key={name}><span>{name}</span>
      <meter min={0} max={Math.max(1, maximum)} value={value} aria-label={name} /><strong>{formatNumber(value)}</strong></div>)}
  </figure>;
}

function TrendLine({ values, includedCount }: { values: [string, number][]; includedCount: number }) {
  const width = 720;
  const height = 260;
  const plot = { left: 52, right: 24, top: 20, bottom: 58 };
  const plotWidth = width - plot.left - plot.right;
  const plotHeight = height - plot.top - plot.bottom;
  const points = values.map(([name, value], index) => ({
    name,
    value,
    x: plot.left + (index * plotWidth) / Math.max(1, values.length - 1),
    y: plot.top + ((100 - value) * plotHeight) / 100,
  }));
  return <figure className="trend-chart">
    <figcaption>Normalized average across {includedCount} learners present in every selected assessment</figcaption>
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby="trend-line-title trend-line-description">
      <title id="trend-line-title">Longitudinal normalized average</title>
      <desc id="trend-line-description">{points.map((point, index) =>
        `Assessment ${index + 1}, ${point.name}: ${formatNumber(point.value)} percent`).join(". ")}</desc>
      {[0, 25, 50, 75, 100].map(value => {
        const y = plot.top + ((100 - value) * plotHeight) / 100;
        return <g key={value}><line className="trend-gridline" x1={plot.left} x2={width - plot.right} y1={y} y2={y} />
          <text className="trend-axis-label" x={plot.left - 10} y={y + 4} textAnchor="end">{value}%</text></g>;
      })}
      <polyline className="trend-line" points={points.map(point => `${point.x},${point.y}`).join(" ")} />
      {points.map((point, index) => <g key={`${point.name}-${index}`}>
        <circle className="trend-point" cx={point.x} cy={point.y} r="5">
          <title>{`${point.name}: ${formatNumber(point.value)}%`}</title>
        </circle>
        <text className="trend-axis-label" x={point.x} y={height - 24} textAnchor="middle">{index + 1}</text>
      </g>)}
      <text className="trend-axis-label" x={width - plot.right} y={height - 6} textAnchor="end">Assessment order</text>
    </svg>
  </figure>;
}

export function SummaryView({ summary }: { summary: Summary }) {
  const { source, measures, policy, policy_version_id } = summary;
  return <div className="analysis-result"><h3>{source.name}</h3>
    <p>Marks version {source.version_number} (ID {source.id}) · {policy_version_id ? `Policy version ${policy_version_id}` : "No academic policy configured"}</p>
    <div className="workspace-summary analytics-summary">
      <div><span>Normalized average</span><strong>{formatNumber(measures.average_percentage)}{measures.average_percentage !== null && "%"}</strong></div>
      <div><span>Raw average</span><strong>{formatNumber(measures.raw_average)} / {source.maximum}</strong></div>
      <div><span>Records available</span><strong>{measures.recorded_count} / {measures.enrolled_count}</strong><p>{measures.included_count} included in normalized average</p></div>
    </div>
    <DataTable headers={["Lowest", "Highest", "Median", "Standard deviation", "Unrecorded"]}
      rows={[[formatNumber(measures.lowest), formatNumber(measures.highest), formatNumber(measures.median), formatNumber(measures.standard_deviation), measures.unrecorded_count]]} />
    <p>{Object.entries(measures.statuses).map(([key, value]) => `${key}: ${value}`).join(" · ")}</p>
    <Bars label="Percentage distribution" maximum={Math.max(...measures.distribution)}
      values={["0–<20%", "20–<40%", "40–<60%", "60–<80%", "80–100%"].map((name, index) => [name, measures.distribution[index]])} />
    {measures.learners && <><Bars label="Learner classification" maximum={Math.max(...Object.values(measures.learners))} values={Object.entries(measures.learners)} />
      <p>Average learner starts at {policy.learner_minimums?.[0]}%. Fast learner starts at {policy.learner_minimums?.[1]}%.</p></>}
  </div>;
}

export function AssessmentWorkspace({ api, offerings, role }: { api: Api; offerings: Offering[]; role: Profile["role"] }) {
  const [offering, setOffering] = useState("");
  const [assessment, setAssessment] = useState("");
  const [other, setOther] = useState("");
  const [version, setVersion] = useState("");
  const [showResults, setShowResults] = useState(false);
  const [showWeighted, setShowWeighted] = useState(false);
  const [showOverview, setShowOverview] = useState(false);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [groupBy, setGroupBy] = useState<"department" | "programme" | "semester" | "section" | "subject">("subject");
  const [comparison, setComparison] = useState<{ method: string; sources: Summary["source"][];
    items: { student_id: number; first: string; second: string; change: string }[] }>();
  const [trendSelection, setTrendSelection] = useState<number[]>([]);
  const [trend, setTrend] = useState<{ sources: { id: number; name: string; version_number: number;
    maximum: string; policy_version_id: number | null; enrolled_count: number; recorded_count: number;
    present_count: number; coverage_percentage: string | null }[];
    averages: (string | null)[]; included_count: number; comparability_note: string;
    items: { student_id: number; percentages: string[]; changes: (string | null)[] }[] }>();
  const action = useAction();
  const assessments = useResource<Items<Assessment>>(api, offering && `/offerings/${offering}/assessments`);
  const publishedAssessments = (assessments.data?.items ?? []).filter(
    (item): item is Assessment & { latest_version_id: number } =>
      item.latest_version_id !== null && item.latest_version_id !== undefined,
  );
  const selectedTrendAssessments = publishedAssessments.filter(item => trendSelection.includes(item.id));
  const base = assessment && `/offerings/${offering}/assessments/${assessment}`;
  const versions = useResource<Items<Item>>(api, base && `${base}/versions`);
  const summary = useResource<Summary>(api, versions.data?.items.length ? `${base}/analytics${version ? `?version_id=${version}` : ""}` : "");
  const results = useResource<Items<{ student_id: number; status: string; raw_mark: string | null;
    percentage: string | null; rank: number | null; learner: string | null }>>(api,
    showResults && summary.data ? `${base}/results?version_id=${summary.data.source.id}&policy_id=${summary.data.policy_version_id ?? "none"}` : "");
  const weighted = useResource<Items<{ student_id: number; weighted_percentage: string; passed: boolean | null }> & {
    sources: Summary["source"][]; policy_version_id: number;
  }>(api, showWeighted && offering ? `/offerings/${offering}/weighted-results` : "");
  const overview = useResource<Items<{ scope: Offering; assessment: string; assessment_id: number; version_id: number;
    policy_version_id: number | null; average: string | null; included: number; roster: number }>>(api,
    showOverview ? `/analytics/overview?${new URLSearchParams(filters)}` : "");
  function exportReport(format: string) {
    if (!summary.data) return;
    const policy = summary.data.policy_version_id;
    void action.run(() => download(api, "/reports/performance", `assessment-performance.${format}`, sendJson("POST", {
      offering_id: +offering, format, assessments: [{ assessment_id: +assessment, version_id: summary.data!.source.id, policy_id: policy }],
    })), "Report downloaded.");
  }
  return <section className="offerings"><h2>Assessment analytics</h2>
    <button aria-expanded={showOverview} onClick={() => setShowOverview(value => !value)}>{showOverview ? "Hide" : "Show"} scoped performance overview</button>
    {showOverview && <div><div className="control-grid">
      {(["programme", "semester", "section", "subject", "academic_year"] as const).map(key => <label key={key}>{key.replace("_", " ")}
        <select value={filters[key] ?? ""} onChange={event => setFilters({ ...filters, [key]: event.target.value })}>
          <option value="">All</option>{[...new Set(offerings.map(item => item[key]))].sort().map(value =>
            <option key={value}>{value}</option>)}</select></label>)}
    </div><Feedback error={overview.error} loading={overview.loading} />
      {overview.data && <DataTable headers={["Subject", "Programme", "Semester / section", "Assessment", "Average (%)", "Included / roster", "Marks version", "Policy version"]}
        rows={overview.data.items.map(item => [item.scope.subject, item.scope.programme, `${item.scope.semester} / ${item.scope.section}`, item.assessment,
          formatNumber(item.average), `${item.included} / ${item.roster}`, item.version_id, item.policy_version_id ?? "—"])} />}
      {!!overview.data?.items.length && <div className="control-actions">{["pdf", "xlsx", "csv"].map(format => <button key={format}
        disabled={action.busy} onClick={() => void action.run(() => download(api, "/reports/scoped-performance", `scoped-performance.${format}`,
          sendJson("POST", { format, datasets: overview.data!.items.map(item => ({ offering_id: item.scope.id,
            assessment_id: item.assessment_id, version_id: item.version_id, policy_id: item.policy_version_id })) })), "Report downloaded.")}>
        Export scoped {format.toUpperCase()}</button>)}</div>}
      {!!overview.data?.items.length && <div className="control-actions">
        <label>Summarize by<select value={groupBy} onChange={event => {
          const value = event.currentTarget.value;
          switch (value) {
            case "department":
            case "programme":
            case "semester":
            case "section":
            case "subject":
              setGroupBy(value);
              break;
          }
        }}>
          {(role === "admin" ? ["department", "programme", "semester", "section", "subject"] :
            ["programme", "semester", "section", "subject"]).map(group => <option key={group} value={group}>{group}</option>)}
        </select></label>
        {["pdf", "xlsx", "csv"].map(format => <button key={format} disabled={action.busy}
          onClick={() => void action.run(() => download(api, "/reports/grouped-performance", `grouped-performance.${format}`,
            sendJson("POST", { format, group_by: groupBy, datasets: overview.data!.items.map(item => ({
              offering_id: item.scope.id, assessment_id: item.assessment_id,
              version_id: item.version_id, policy_id: item.policy_version_id,
            })) })), "Grouped report downloaded.")}>
          Export {groupBy} {format.toUpperCase()}</button>)}
      </div>}
    </div>}
    <fieldset disabled={action.busy}><legend>Dataset</legend><div className="control-grid">
      <OfferingSelect items={offerings} value={offering} change={value => {
        setOffering(value); setAssessment(""); setOther(""); setVersion(""); setComparison(undefined);
        setTrendSelection([]); setTrend(undefined);
      }} />
      <label>Assessment<select value={assessment} onChange={event => { setAssessment(event.target.value); setVersion(""); setComparison(undefined); }}>
        <option value="">Select an assessment</option>{assessments.data?.items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label>Version<select value={version} onChange={event => { setVersion(event.target.value); setComparison(undefined); }}>
        <option value="">Latest published</option>{versions.data?.items.map(item => <option key={item.id} value={item.id}>Version {String(item.version_number)} · ID {item.id}</option>)}
      </select></label>
    </div></fieldset>
    <Feedback error={action.error || assessments.error || versions.error || summary.error || results.error} loading={action.busy || assessments.loading || versions.loading || summary.loading || results.loading} message={action.message} />
    {offering && <button aria-expanded={showWeighted} onClick={() => setShowWeighted(value => !value)}>{showWeighted ? "Hide weighted outcomes" : "Show weighted outcomes"}</button>}
    {offering && showWeighted && <><Feedback error={weighted.error} loading={weighted.loading} />
      {weighted.data && <div><h3>Weighted outcomes</h3><p>Policy version {weighted.data.policy_version_id} · Source version IDs {weighted.data.sources.map(source => source.id).join(", ")}</p>
        <DataTable headers={["Student ID", "Weighted percentage", "Pass criterion"]} rows={weighted.data.items.map(item =>
          [item.student_id, item.weighted_percentage, item.passed === null ? "Unconfigured" : item.passed ? "Met" : "Below threshold"])} /></div>}</>}
    {assessment && versions.data?.items.length === 0 && <p className="empty-state">This assessment has no published marks.</p>}
    {summary.data && <><SummaryView summary={summary.data} /><div className="control-actions">
      {(["pdf", "xlsx", "csv"] as const).map(format => <button key={format} disabled={action.busy} onClick={() => exportReport(format)}>Export {format.toUpperCase()}</button>)}
      <button aria-expanded={showResults} onClick={() => setShowResults(value => !value)}>{showResults ? "Hide student results" : "Show student results"}</button>
    </div>
    {showResults && results.data && <DataTable headers={["Student ID", "Status", "Raw mark", "Percentage", "Present rank", "Learner category", "Report"]}
      rows={results.data.items.map(item => [item.student_id, item.status, formatNumber(item.raw_mark), formatNumber(item.percentage), item.rank ?? "—", item.learner ?? "—",
        <button key={item.student_id} disabled={action.busy} onClick={() => void action.run(() => download(api, "/reports/student", "student-performance.pdf",
          sendJson("POST", { offering_id: +offering, format: "pdf", student_id: item.student_id, assessments: [
            { assessment_id: +assessment, version_id: summary.data!.source.id },
          ] })))}>Download PDF</button>])} />}
    <fieldset disabled={action.busy}><legend>Compare assessments</legend><div className="control-grid">
      <label>Second assessment<select value={other} onChange={event => { setOther(event.target.value); setComparison(undefined); }}>
        <option value="">Select an assessment</option>{assessments.data?.items.filter(item => item.id !== +assessment).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label><button disabled={!other || other === assessment} onClick={() => void action.run(async () => {
        const response = await api(`/offerings/${offering}/comparison`, sendJson("POST", { first_assessment_id: +assessment,
          first_version_id: summary.data!.source.id, second_assessment_id: +other }));
        setComparison(await response.json());
      })}>Compare</button></div></fieldset>
    {comparison && <><p>{comparison.method}. Source version IDs {comparison.sources.map(item => item.id).join(", ")}.</p>
      <DataTable headers={["Student ID", "First (%)", "Second (%)", "Change (points)"]} rows={comparison.items.map(item =>
        [item.student_id, formatNumber(item.first), formatNumber(item.second), formatNumber(item.change)])} /></>}
    <fieldset disabled={action.busy || publishedAssessments.length === 0}><legend>Longitudinal trend</legend>
      {publishedAssessments.length >= 3 ? <>
      <label>Published assessments (select at least three)
        <select multiple size={Math.min(6, publishedAssessments.length)} value={trendSelection.map(String)}
          onChange={event => {
            setTrendSelection(Array.from(event.currentTarget.selectedOptions, option => Number(option.value)));
            setTrend(undefined);
          }}>
          {publishedAssessments.map(item => <option key={item.id} value={item.id}>{item.name} · Version ID {item.latest_version_id}</option>)}
        </select>
      </label>
      <button disabled={selectedTrendAssessments.length < 3} onClick={() => void action.run(async () => {
        const response = await api(`/offerings/${offering}/longitudinal`, sendJson("POST", {
          datasets: selectedTrendAssessments.map(item => ({
            assessment_id: item.id, version_id: item.latest_version_id,
          })),
        }));
        setTrend(await response.json());
      })}>Analyze longitudinal trend</button>
      </> : assessments.data && <p className="empty-state">Publish at least three assessments in this offering to compare longitudinal trends.</p>}
      {trend && <><p>Normalized percentage-point trends include {trend.included_count} learners present in every selected snapshot.
        Sources: {trend.sources.map(source => {
          const coverage = source.coverage_percentage === null ? "n/a" : `${formatNumber(source.coverage_percentage)}%`;
          return `${source.name} v${source.version_number} (marks ID ${source.id}, maximum ${source.maximum}, policy ${source.policy_version_id ?? "unconfigured"}, coverage ${coverage}; ${source.recorded_count}/${source.enrolled_count} records; ${source.present_count} present)`;
        }).join("; ")}. {trend.comparability_note}</p>
        {trend.included_count > 0 && <TrendLine includedCount={trend.included_count}
          values={trend.sources.map((source, index): [string, number] =>
            [`${source.name} (v${source.version_number})`, Number(trend.averages[index] ?? 0)])} />}
        {trend.included_count === 0 && <p>No learners are present in every selected snapshot.</p>}
        <DataTable headers={["Student ID", ...trend.sources.map(source => `${source.name} (%)`),
          ...trend.sources.slice(1).map(source => `${source.name} change (points)`)]}
          rows={trend.items.map(item => [item.student_id, ...item.percentages.map(formatNumber),
            ...item.changes.slice(1).map(formatNumber)])} />
      </>}
    </fieldset>
    </>}
  </section>;
}
