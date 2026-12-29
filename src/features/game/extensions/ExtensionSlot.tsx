import React, { Component, Suspense, type ReactNode } from "react";
import type { GameData } from "../types";
import type {
    GameExtensionSlotComponent,
    GameExtensionThemeMode,
} from "./types";

interface ExtensionSlotErrorBoundaryProps {
    resetKey: string;
    slotName: string;
    fallback?: ReactNode;
    children: ReactNode;
}

interface ExtensionSlotErrorBoundaryState {
    hasError: boolean;
    prevResetKey: string;
}

export class ExtensionSlotErrorBoundary extends Component<
    ExtensionSlotErrorBoundaryProps,
    ExtensionSlotErrorBoundaryState
> {
    state: ExtensionSlotErrorBoundaryState = {
        hasError: false,
        prevResetKey: this.props.resetKey,
    };

    static getDerivedStateFromError(): Partial<ExtensionSlotErrorBoundaryState> {
        return { hasError: true };
    }

    static getDerivedStateFromProps(
        props: ExtensionSlotErrorBoundaryProps,
        state: ExtensionSlotErrorBoundaryState
    ): Partial<ExtensionSlotErrorBoundaryState> | null {
        if (props.resetKey !== state.prevResetKey) {
            return {
                hasError: false,
                prevResetKey: props.resetKey,
            };
        }
        return null;
    }

    componentDidCatch(error: Error): void {
        if (import.meta.env.DEV) {
            console.warn(
                `[game-extensions] Slot "${this.props.slotName}" crashed in extension "${this.props.resetKey}":`,
                error
            );
        }
    }

    render(): ReactNode {
        if (this.state.hasError) {
            return this.props.fallback ?? null;
        }
        return this.props.children;
    }
}

export interface ExtensionSlotProps {
    slot?: GameExtensionSlotComponent;
    slotName: string;
    extensionId?: string | null;
    game: GameData;
    theme: GameExtensionThemeMode;
}

/**
 * Safe mount point for optional game extension UI slots.
 * Isolates runtime errors and lazy loading so crashes never break the GameDetail page.
 */
export const ExtensionSlot: React.FC<ExtensionSlotProps> = ({
    slot: SlotComponent,
    slotName,
    extensionId,
    game,
    theme,
}) => {
    if (!SlotComponent || !extensionId) {
        return null;
    }

    return (
        <ExtensionSlotErrorBoundary resetKey={extensionId} slotName={slotName}>
            <Suspense fallback={null}>
                <SlotComponent game={game} theme={theme} />
            </Suspense>
        </ExtensionSlotErrorBoundary>
    );
};
