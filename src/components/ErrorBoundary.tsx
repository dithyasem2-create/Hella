import React from "react";
import { buildBackupPayload, loadPlannerState } from "../utils/storage";
import { getTodayDateKey } from "../utils/dates";

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    // Keep error logging concise without exposing sensitive user entries
    console.error("Plan It Hella render error:", error.name, error.message);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleEmergencyExport = () => {
    try {
      const recovered = loadPlannerState();
      const startDate = recovered.startDate ?? getTodayDateKey();
      const payload = buildBackupPayload(recovered, startDate);
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `plan-it-hella-recovery-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      // Ignore export errors in recovery screen
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="grid-paper min-h-dvh flex items-center justify-center p-4 text-[var(--text-primary)]">
          <div className="paper-card w-full max-w-md rounded-2xl p-6 space-y-4 text-center">
            <h1 className="font-hand text-3xl font-bold leading-tight">
              something tripped up this page
            </h1>
            <p className="text-sm text-[var(--text-muted)] leading-relaxed">
              Your planner entries stay safely stored on this device. Reload to
              pick back up, or download a backup copy first.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center pt-1">
              <button
                type="button"
                onClick={this.handleReload}
                style={{
                  backgroundColor: "var(--accent-primary)",
                  color: "var(--accent-primary-ink)",
                }}
                className="min-h-[44px] px-4 py-2 rounded-md font-bold text-sm hover:opacity-90"
              >
                Reload planner
              </button>
              <button
                type="button"
                onClick={this.handleEmergencyExport}
                className="min-h-[44px] px-4 py-2 rounded-md border border-[var(--border-paper)] bg-[var(--bg-paper-alt)] font-bold text-sm hover:opacity-90"
              >
                Download backup
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
