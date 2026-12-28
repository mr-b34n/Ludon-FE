import React from "react";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { LEGAL_DOCS, type LegalDocType } from "@/shared/constants/legal";
import { AppModal } from "@/shared/components/ui/AppModal";

export interface LegalModalProps {
    isOpen: boolean;
    onClose: () => void;
    docType?: LegalDocType;
}

export const LegalModal: React.FC<LegalModalProps> = ({
    isOpen,
    onClose,
    docType = "terms",
}) => {
    const { language } = useTranslation();

    const docs = LEGAL_DOCS[language === "vi" ? "vi" : "en"];
    const doc = docs[docType];

    return (
        <AppModal
            isOpen={isOpen}
            onClose={onClose}
            title={doc.title}
            maxWidth="2xl"
            overlayId="legal-modal"
            overlayPriority={95}
            bodyClassName="p-5 sm:p-6 space-y-4 text-xs text-text-muted leading-relaxed"
        >
            <div className="space-y-1.5">
                <p className="text-[11px] text-text-muted/80">{doc.lastUpdated}</p>
                <p className="text-text-muted">{doc.intro}</p>
            </div>
            {doc.sections.map((section) => (
                <div key={section.id} className="space-y-1.5">
                    <h3 className="font-bold text-text text-sm flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                        <span>{section.title}</span>
                    </h3>
                    <div className="space-y-1.5 pl-3.5 border-l-2 border-border/60">
                        {section.content.map((paragraph, index) => (
                            <p key={index} className="text-text-muted">
                                {paragraph}
                            </p>
                        ))}
                    </div>
                </div>
            ))}
        </AppModal>
    );
};
