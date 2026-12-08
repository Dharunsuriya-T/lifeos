import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("ErrorBoundary caught an unhandled UI error:", error, errorInfo);
    this.setState({ error, errorInfo });
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            padding: "32px 24px",
            margin: "20px 0",
            backgroundColor: "rgba(239, 68, 68, 0.05)",
            border: "1px solid rgba(239, 68, 68, 0.2)",
            borderRadius: "var(--border-radius-md, 12px)",
            color: "var(--text, #f8fafc)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            gap: "16px",
          }}
        >
          <div
            style={{
              width: "48px",
              height: "48px",
              borderRadius: "50%",
              backgroundColor: "rgba(239, 68, 68, 0.15)",
              color: "#f87171",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "24px",
              fontWeight: "bold",
            }}
          >
            !
          </div>

          <div style={{ maxWidth: "480px" }}>
            <h3 style={{ fontSize: "18px", fontWeight: "700", margin: "0 0 8px", color: "var(--text, #f8fafc)" }}>
              {this.props.fallbackTitle || "Something went wrong in this section"}
            </h3>
            <p style={{ fontSize: "13px", color: "var(--text-muted, #94a3b8)", margin: 0, lineHeight: "1.5" }}>
              An unexpected error occurred while rendering this component. You can attempt to retry or reload the page.
            </p>
            {this.state.error?.message && (
              <div
                style={{
                  marginTop: "12px",
                  padding: "8px 12px",
                  backgroundColor: "rgba(0,0,0,0.3)",
                  borderRadius: "6px",
                  fontSize: "11px",
                  fontFamily: "monospace",
                  color: "#fca5a5",
                  wordBreak: "break-word",
                  textAlign: "left",
                }}
              >
                {this.state.error.message}
              </div>
            )}
          </div>

          <div style={{ display: "flex", gap: "12px", marginTop: "4px" }}>
            <button
              className="btn btn-secondary"
              style={{ padding: "6px 16px", fontSize: "12px" }}
              onClick={this.handleReset}
            >
              Try Again
            </button>
            <button
              className="btn btn-primary"
              style={{ padding: "6px 16px", fontSize: "12px" }}
              onClick={this.handleReload}
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
