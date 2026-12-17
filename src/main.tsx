import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "@/index.css";

// Prevents a bug in any one module (e.g. a bad render loop) from taking down
// the whole desktop to a blank white window with no way to recover.
class AppCrashGuard extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("FELIX crashed:", error, info);
  }
  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            height: "100vh",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: 12,
            padding: 24,
            background: "#1a1a1a",
            color: "#f2f2f2",
            fontFamily: "system-ui, sans-serif",
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: 15, fontWeight: 600 }}>FELIX hit a problem and had to stop.</div>
          <div style={{ fontSize: 12, opacity: 0.7, maxWidth: 480 }}>
            {this.state.error.message}
          </div>
          <button
            onClick={() => window.location.reload()}
            style={{
              marginTop: 8,
              padding: "8px 16px",
              borderRadius: 8,
              border: "1px solid rgba(255,255,255,0.2)",
              background: "rgba(255,255,255,0.08)",
              color: "inherit",
              cursor: "pointer",
              fontSize: 13,
            }}
          >
            Restart FELIX
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <AppCrashGuard>
      <App />
    </AppCrashGuard>
  </React.StrictMode>
);
