import type { ViolationSeverity } from "@/shared/api/types";
import type { TranslateFn } from "@/shared/hooks/useTranslate";

export interface ViolationSeverityOption {
    value: ViolationSeverity;
    labelKey: string;
    defaultLabel: string;
    penaltyLabelKey?: string;
    penaltyLabel: string;
}

export const VIOLATION_SEVERITY_OPTIONS: readonly ViolationSeverityOption[] = [
    {
        value: "minor",
        labelKey: "admin.reports.severityMinor",
        defaultLabel: "Minor",
        penaltyLabel: "-50 DTT",
    },
    {
        value: "moderate",
        labelKey: "admin.reports.severityModerate",
        defaultLabel: "Moderate",
        penaltyLabel: "-250 DTT",
    },
    {
        value: "severe",
        labelKey: "admin.reports.severitySevere",
        defaultLabel: "Severe",
        penaltyLabel: "-1,000 DTT",
    },
    {
        value: "critical",
        labelKey: "admin.reports.severityCritical",
        defaultLabel: "Critical",
        penaltyLabelKey: "admin.reports.penaltyResetLabel",
        penaltyLabel: "Reset 0 DTT",
    },
] as const;

export function getAllowedViolationSeverityOptions(
    platformRole?: string | null
): readonly ViolationSeverityOption[] {
    const normalized = platformRole?.toLowerCase();
    if (normalized === "admin") {
        return VIOLATION_SEVERITY_OPTIONS;
    }
    if (normalized === "moderator") {
        return VIOLATION_SEVERITY_OPTIONS.filter((opt) => opt.value !== "critical");
    }
    return [];
}

export function resolveViolationSeverityPayload(params: {
    status: "resolved" | "dismissed";
    selectedSeverity?: ViolationSeverity | "";
    platformRole?: string | null;
}): ViolationSeverity | undefined {
    const { status, selectedSeverity, platformRole } = params;
    if (status !== "resolved" || !selectedSeverity) {
        return undefined;
    }
    const allowed = getAllowedViolationSeverityOptions(platformRole);
    return allowed.some((opt) => opt.value === selectedSeverity)
        ? selectedSeverity
        : undefined;
}

export function formatViolationSeverityOptionLabel(
    opt: ViolationSeverityOption,
    t: TranslateFn
): string {
    const label = t(opt.labelKey, { defaultValue: opt.defaultLabel });
    const penalty = opt.penaltyLabelKey
        ? t(opt.penaltyLabelKey, { defaultValue: opt.penaltyLabel })
        : opt.penaltyLabel;
    return `${label} (${penalty})`;
}
