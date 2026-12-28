import { Component, useEffect, type ErrorInfo, type ReactNode } from "react";
import { Warning, ArrowClockwise, House, Compass } from "@phosphor-icons/react";
import { AppIcon } from "./Icon";
import { ENABLE_LANGUAGE_SWITCH } from "@/shared/store/useThemeStore";
import { translate } from "@/shared/hooks/useTranslate";
import { useSeo } from "@/shared/hooks/useSeo";
import { captureFrontendException } from "@/shared/lib/sentry";

interface GlobalErrorBoundaryProps {
    children: ReactNode;
}

interface GlobalErrorBoundaryState {
    hasError: boolean;
    error: Error | null;
}

function tBoundary(key: string): string {
    try {
        if (!ENABLE_LANGUAGE_SWITCH) {
            return translate(key);
        }
        return translate(key);
    } catch {
        return key;
    }
}

export class GlobalErrorBoundary extends Component<GlobalErrorBoundaryProps, GlobalErrorBoundaryState> {
    constructor(props: GlobalErrorBoundaryProps) {
        super(props);
        this.state = { hasError: false, error: null };
    }

    static getDerivedStateFromError(error: Error): GlobalErrorBoundaryState {
        return { hasError: true, error };
    }

    componentDidCatch(error: Error, info: ErrorInfo): void {
        console.error("[GlobalErrorBoundary] Uncaught render error:", error, info.componentStack);
        captureFrontendException(error, {
            componentStack: info.componentStack,
            boundary: "GlobalErrorBoundary",
        });
    }

    private handleReset = () => {
        this.setState({ hasError: false, error: null });
    };

    render(): ReactNode {
        if (!this.state.hasError) {
            return this.props.children;
        }

        return (
            <ErrorFallbackView
                error={this.state.error}
                onRetry={this.handleReset}
            />
        );
    }
}

interface ErrorFallbackViewProps {
    error?: unknown;
    onRetry?: () => void;
}

function ErrorFallbackView({ error, onRetry }: ErrorFallbackViewProps) {
    const message = error instanceof Error ? error.message : null;

    return (
        <div className="min-h-screen w-full bg-bg text-text flex items-center justify-center p-6">
            <div className="w-full max-w-md rounded-2xl bg-surface border border-border/70 p-7 shadow-2xl flex flex-col items-center text-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center">
                    <AppIcon icon={Warning} className="text-2xl" />
                </div>

                <div className="flex flex-col gap-1.5">
                    <h1 className="text-lg font-extrabold tracking-tight text-text">
                        {tBoundary("errors.somethingWentWrong")}
                    </h1>
                    <p className="text-sm text-text-muted leading-relaxed">
                        {tBoundary("errors.renderErrorDesc")}
                    </p>
                </div>

                {import.meta.env.DEV && message && (
                    <pre className="w-full text-left text-[11px] font-mono text-rose-300 bg-rose-950/30 border border-rose-500/20 rounded-lg p-3 overflow-x-auto max-h-32">
                        {message}
                    </pre>
                )}

                <div className="flex items-center justify-center gap-2.5 pt-2 w-full">
                    <button
                        type="button"
                        onClick={() => {
                            if (onRetry) {
                                onRetry();
                            } else {
                                window.location.reload();
                            }
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                        <AppIcon icon={ArrowClockwise} className="text-sm" />
                        <span>{tBoundary("errors.tryAgain")}</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            window.location.href = "/";
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-surface-inner hover:bg-surface-hover border border-border text-text text-xs font-bold transition-colors cursor-pointer"
                    >
                        <AppIcon icon={House} className="text-sm" />
                        <span>{tBoundary("errors.goHome")}</span>
                    </button>
                </div>
            </div>
        </div>
    );
}

export function RouteErrorFallback({ error, reset }: { error: unknown; reset?: () => void }) {
    useEffect(() => {
        if (error) {
            captureFrontendException(error, { boundary: "RouteErrorFallback" });
        }
    }, [error]);

    return <ErrorFallbackView error={error} onRetry={reset} />;
}

export function NotFoundFallback() {
    useSeo({ noindex: true, description: tBoundary("errors.pageNotFoundDesc") });
    return (
        <div className="min-h-[70vh] w-full flex items-center justify-center p-6">
            <div className="w-full max-w-md rounded-2xl bg-surface border border-border/70 p-8 shadow-xl flex flex-col items-center text-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-primary/15 border border-primary/30 text-primary flex items-center justify-center">
                    <AppIcon icon={Compass} className="text-2xl" />
                </div>

                <div className="flex flex-col gap-1">
                    <span className="text-xs font-mono font-bold uppercase tracking-widest text-primary">
                        {tBoundary("errors.notFoundBadge")}
                    </span>
                    <h1 className="text-xl font-extrabold text-text">
                        {tBoundary("errors.pageNotFound")}
                    </h1>
                    <p className="text-sm text-text-muted leading-relaxed mt-1">
                        {tBoundary("errors.pageNotFoundDesc")}
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => {
                        window.location.href = "/";
                    }}
                    className="mt-2 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-colors cursor-pointer"
                >
                    <AppIcon icon={House} className="text-sm" />
                    <span>{tBoundary("common.backToHome")}</span>
                </button>
            </div>
        </div>
    );
}
