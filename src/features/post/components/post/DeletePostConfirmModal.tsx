import { ConfirmDialog } from "@/shared/components/ui/ConfirmDialog";

export interface DeletePostConfirmModalProps {
    overlayId?: string;
    title: string;
    description: string;
    cancelLabel: string;
    confirmLabel: string;
    onCancel: () => void;
    onConfirm: () => void;
}

export const DeletePostConfirmModal = ({
    overlayId = "delete-post-confirm-modal",
    title,
    description,
    cancelLabel,
    confirmLabel,
    onCancel,
    onConfirm,
}: DeletePostConfirmModalProps) => {
    return (
        <div
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
        >
            <ConfirmDialog
                isOpen
                overlayId={overlayId}
                title={title}
                description={description}
                cancelLabel={cancelLabel}
                confirmLabel={confirmLabel}
                variant="danger"
                onClose={onCancel}
                onConfirm={onConfirm}
            />
        </div>
    );
};
