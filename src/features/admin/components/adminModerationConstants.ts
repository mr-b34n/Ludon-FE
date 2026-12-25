import type { ViolationSeverity } from "@/shared/api/types";

export interface ViolationSeverityOption {
    value: ViolationSeverity;
    labelKey: string;
    defaultLabel: string;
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
        penaltyLabel: "Reset 0 DTT",
    },
] as const;
