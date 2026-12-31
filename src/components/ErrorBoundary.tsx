import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("App render error:", error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#07080C] px-6 text-center text-[#F8F4EC]">
          <h1 className="font-display text-3xl font-semibold text-[#FFF7E6]">
            Hatinggabi 2027
          </h1>
          <p className="mt-3 max-w-md text-sm text-[#B8AE9E]">
            Nagkaroon ng pansamantalang aberya sa pag-load ng pahina. Pakisubukan
            i-refresh.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 cursor-pointer rounded-lg bg-[#E5C17B] px-5 py-2.5 text-sm font-semibold text-[#07080C] transition-colors hover:bg-[#F4DCAA]"
          >
            I-refresh ang Pahina
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
