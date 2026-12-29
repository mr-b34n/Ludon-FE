import React, { useRef, useMemo, useId } from 'react';
import { useRegisterOverlay } from '@/shared/utils/overlayManager';
import { useClickOutside } from '@/shared/hooks/useClickOutside';

const REACTIONS = [
    { id: 'like', char: '👍', delay: 'delay-[0ms]' },
    { id: 'love', char: '❤️', delay: 'delay-[40ms]' },
    { id: 'haha', char: '😂', delay: 'delay-[80ms]' },
    { id: 'wow', char: '😮', delay: 'delay-[120ms]' },
    { id: 'sad', char: '😢', delay: 'delay-[160ms]' },
    { id: 'angry', char: '😡', delay: 'delay-[200ms]' }
];

interface ReactionPickerProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (reactionId: string, char: string) => void;
}

const EmojiBox: React.FC<ReactionPickerProps> = ({ isOpen, onClose, onSelect }) => {
    const pickerRef = useRef<HTMLDivElement | null>(null);
    const toggleRef = useRef<HTMLElement | null>(null);
    const clickOutsideRefs = useMemo(() => [pickerRef, toggleRef] as const, []);
    const overlayId = useId();

    useRegisterOverlay({
        id: `emoji-box-${overlayId}`,
        isOpen,
        onClose,
        priority: 40,
    });

    useClickOutside(clickOutsideRefs, onClose, isOpen, { listenEscape: false });

    if (!isOpen) return null;

    return (
        <div
            ref={(el) => {
                pickerRef.current = el;
                toggleRef.current = el?.parentElement?.querySelector<HTMLElement>('[data-emoji-toggle]') ?? null;
            }}
            className="absolute bottom-full left-0 z-50 p-1.5 mb-3 
                        bg-surface border border-border rounded-full 
                        shadow-[0_8px_30px_rgba(0,0,0,0.12)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.5)]
                        min-w-max flex items-center gap-1.5 px-2
                        animate-popover origin-bottom-left"
        >
            {REACTIONS.map((react) => (
                <button
                    key={react.id}
                    type="button"
                    aria-label={react.id}
                    onClick={() => onSelect(react.id, react.char)}
                    className={`relative flex items-center justify-center p-2 text-[28px] leading-none
                        rounded-full transition-[transform,opacity,background-color] duration-300 ease-out
                        origin-bottom transform-gpu
                        hover:-translate-y-1 hover:scale-[1.5]
                        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/70
                        ${react.delay}`}
                >
                    <span className="block transform transition-transform duration-300 pointer-events-none">
                        {react.char}
                    </span>
                </button>
            ))}
        </div>
    );
};

export default EmojiBox;
