import "./portal.css";

const features = [
  ["Courses and rosters", "Open an allocated course to see its programme, semester, section and enrolled learners. Administrators maintain academic records and teaching allocations."],
  ["Marks imports", "Choose a course and assessment, then upload a single-sheet Excel workbook or CSV. Review validation errors and correct the file before submitting the batch."],
  ["Review and publication", "Save a draft or submit a validated batch. Where review is enabled, the department head reviews it before publication. Corrections retain the earlier published version."],
  ["Analytics and reports", "Select a published assessment to inspect coverage, averages and distributions. Compare compatible assessments and export the report with its academic scope and source version."],
  ["AI workspace", "Start a thread for a course, select a published assessment and ask about its results. The workspace uses approved calculation tools and identifies the source behind the explanation."],
  ["Mentoring and follow-up", "Open an assigned mentee, record an intervention plan and log the next follow-up. Return to the plan to review progress alongside assessment evidence."],
];

export default function App() {
  return <div className="portal" id="top">
    <a className="skip" href="#main">Skip to content</a>
    <header className="mast"><a className="wordmark" href="/">CHRIST <span>Academic Intelligence</span></a>
      <nav aria-label="Main navigation"><a href="#features">System guide</a><a href="#support">Access help</a><a className="nav-signin" href="/sign-in">Staff sign in ↗</a></nav></header>
    <main id="main">
      <section className="entry">
        <div className="entry-copy"><p className="entry-kicker">Academic records &amp; analysis</p><h1>Academic<br/>Intelligence</h1>
          <p>Bring a class marksheet into the workspace, trace results back to the published assessment and plan the next conversation with a learner.</p>
          <a className="entry-action" href="/sign-in">Open staff workspace <span aria-hidden="true">→</span></a>
        </div>
        <aside className="record-flow" aria-label="Assessment workflow">
          <h2>Inside an assessment</h2>
          <ol><li><strong>Source file</strong><span>Course roster + marksheet</span></li>
            <li><strong>Validation</strong><span>Identifiers, mark ranges and status</span></li>
            <li><strong>Published version</strong><span>A traceable assessment record</span></li>
            <li><strong>Analysis</strong><span>Reports, explanations and follow-up</span></li></ol>
        </aside>
      </section>
      <section className="system-guide" id="features" aria-labelledby="guide-title">
        <div className="guide-heading"><h2 id="guide-title">How the system works</h2></div>
        <div className="feature-grid">{features.map(([title, description]) =>
          <article key={title}><h3>{title}</h3><p>{description}</p></article>)}</div>
      </section>
      <section className="access-help" id="support"><div><p className="section-label">Staff support</p><h2>Access help</h2></div>
        <div><details><summary>How do I get workspace access?</summary><p>Sign in with the verified primary email your administrator approved. If access is denied, ask them to check that your staff profile is active and has the correct role.</p></details>
        <details><summary>Why is my course missing?</summary><p>Ask your administrator to check the teaching allocation for your subject, section and academic year.</p></details>
        <details><summary>What should my marksheet contain?</summary><p>Use one worksheet or a CSV with the columns <code>register_number</code>, <code>mark</code> and <code>status</code>. A present result needs a numeric mark. Leave the mark blank for an explicitly non-present result.</p></details>
        <details><summary>Why is an assessment missing from reports?</summary><p>Check the selected course and whether the batch has been published. Drafts and batches awaiting review do not appear as published results.</p></details></div>
      </section>
    </main>
    <footer className="portal-footer"><div><span className="footer-product">CHRIST Academic Intelligence</span><a href="#top">Back to top ↑</a></div>
      <div className="credit"><span>Design &amp; development</span><strong>Samarth Ghag</strong></div></footer>
  </div>;
}
