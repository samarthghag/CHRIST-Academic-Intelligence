import React, { Component } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { ClerkProvider, SignIn, useAuth } from "@clerk/react";
import App from "./App";
const Workspace = React.lazy(() => import("./Workspace"));
import "./styles.css";
import "./workspace.css";

const key = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
function Login() {
  const { isLoaded, isSignedIn } = useAuth();
  if (isLoaded && isSignedIn) return <Navigate to="/workspace" replace />;
  return <main className="login-page"><Link to="/" className="login-brand">← CHRIST ACADEMIC INTELLIGENCE</Link><div className="login-content"><div><p className="eyebrow">YOUR ACADEMIC WORKSPACE</p><h1>Welcome <em>back.</em></h1><p>Sign in with your approved account to access your academic workspace.</p></div><SignIn routing="path" path="/sign-in" fallbackRedirectUrl="/workspace" /></div></main>;
}

function Unconfigured() { return <main className="login-page"><Link to="/" className="login-brand">← CHRIST ACADEMIC INTELLIGENCE</Link><div className="login-content"><div><p className="eyebrow">WORKSPACE ACCESS</p><h1>Sign-in is <em>being configured.</em></h1><p>Please contact your administrator for access.</p></div></div></main>; }
function Root() {
  if (!key) return <BrowserRouter><Routes><Route path="/" element={<App/>}/><Route path="*" element={<Unconfigured/>}/></Routes></BrowserRouter>;
  return <ClerkProvider publishableKey={key} afterSignOutUrl="/"><BrowserRouter><Routes><Route path="/" element={<App/>}/><Route path="/sign-in/*" element={<Login/>}/><Route path="/workspace" element={<React.Suspense fallback={<p className="workspace-loading" role="status">Opening workspace…</p>}><Workspace/></React.Suspense>}/><Route path="*" element={<Navigate to="/" replace/>}/></Routes></BrowserRouter></ClerkProvider>;
}
class PageErrorBoundary extends Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <main className="workspace-body"><h1>Page unavailable</h1><p role="alert">Reload the page to continue.</p></main>
      : this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById("root")!).render(<React.StrictMode><PageErrorBoundary><Root /></PageErrorBoundary></React.StrictMode>);
