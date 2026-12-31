import { Component } from "react";
import { Button } from "@/components/ui/button";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error("[jakartransit] Kesalahan render antarmuka:", error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div
        role="alert"
        className="flex min-h-dvh w-full items-center justify-center bg-background p-4 text-foreground md:p-6"
      >
        <div className="w-full max-w-sm space-y-4 rounded-3xl border border-border bg-card p-6 text-center shadow-lg">
          <div className="space-y-1.5">
            <h1 className="text-base font-extrabold tracking-tight text-foreground">
              Terjadi gangguan pada tampilan
            </h1>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Aplikasi mengalami kesalahan tak terduga. Muat ulang halaman untuk memulihkan peta dan
              jadwal transit.
            </p>
          </div>
          <Button
            type="button"
            onClick={() => window.location.reload()}
            className="h-10 w-full cursor-pointer rounded-full text-xs font-bold"
          >
            Muat ulang
          </Button>
        </div>
      </div>
    );
  }
}
