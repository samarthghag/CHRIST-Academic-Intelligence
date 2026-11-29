import { useState } from "react";
import "./portal.css";

const work = {
  Faculty: [
    ["Course offerings", "Open your allocated subjects and review each class roster."],
    ["Assessment marks", "Validate a marks file and review published assessments."],
    ["Mentoring", "Plan follow-ups for your assigned mentees."],
  ],
  "Head of department": [
    ["Department overview", "Review coverage and performance across department offerings."],
    ["Faculty allocations", "Review teaching assignments and class rosters."],
    ["Marks review", "Review submitted imports when department approval is enabled."],
  ],
  Administrator: [
    ["User access", "Manage approved staff accounts and their roles."],
    ["Academic records", "Configure programmes, subjects and course offerings."],
    ["Academic policies", "Maintain approved policy versions and review audit history."],
  ],
};
type Role = keyof typeof work;

export default function App() {
  const [role, setRole] = useState<Role>("Faculty");
  return <div className="portal">
    <a className="skip" href="#main">Skip to content</a>
    <header className="mast"><a className="wordmark" href="/">CHRIST <span>Academic Intelligence</span></a>
      <nav aria-label="Main navigation"><a href="#support">Access help</a><a href="/sign-in">Staff sign in ↗</a></nav></header>
    <main id="main">
      <section className="entry">
        <div className="entry-copy"><p className="entry-kicker">Staff portal</p><h1>Academic<br/>Intelligence</h1>
          <p>Manage assessments, explore course performance and follow up with learners in your department.</p>
          <a className="entry-action" href="/sign-in">Open staff workspace <span aria-hidden="true">→</span></a>
        </div>
        <div className="folio-art" aria-hidden="true"><div className="folio"><i/><i/><i/><i/><i/></div></div>
      </section>
      <section className="role-guide" aria-labelledby="guide-title">
        <div className="guide-heading"><h2 id="guide-title">Your workspace</h2>
          <fieldset><legend>Explore by role</legend><div className="role-options">
            {(Object.keys(work) as Role[]).map(item => <label key={item}>
              <input type="radio" name="role-guide" checked={role === item} onChange={() => setRole(item)}/><span>{item}</span>
            </label>)}</div></fieldset></div>
        <ul aria-live="polite">{work[role].map(([title, description]) =>
          <li key={title}><h3>{title}</h3><p>{description}</p></li>)}</ul>
      </section>
      <section className="access-help" id="support"><h2>Access help</h2>
        <div><details><summary>Which account should I use?</summary><p>Sign in with the email address approved by your department administrator.</p></details>
        <details><summary>Why is a course missing?</summary><p>Faculty can see their allocated course offerings. Ask your department administrator to check your allocation for the academic year and section.</p></details>
        <details><summary>Who can use the workspace?</summary><p>Access is available to approved faculty, heads of department and administrators.</p></details></div>
      </section>
    </main>
    <footer className="portal-footer"><span>CHRIST Academic Intelligence</span><span>Designed and built by <strong>Samarth Ghag</strong></span></footer>
  </div>;
}
