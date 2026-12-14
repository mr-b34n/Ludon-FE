import { useTranslation } from "@/shared/hooks/useTranslate";
import { useState } from "react";
import { AppIcon as FontAwesomeIcon } from "@/shared/components/ui/Icon";
import { EmptyState } from "@/shared/components/ui";
import { Clock as faClock, Users as faUsers, Check as faCheck, CalendarBlank as faCalendar } from "@phosphor-icons/react";
import type { UpcomingEventTimelineItem } from "./CommunityHubRightRail";
import { parseEventDateBadge } from "../../utils/communityHelpers";

interface CommunityHubEventsViewProps {
    communityName: string;
    events: UpcomingEventTimelineItem[];
}

export const CommunityHubEventsView = ({
    communityName,
    events,
}: CommunityHubEventsViewProps) => {
    const { t } = useTranslation();
    const [attending, setAttending] = useState<Record<string, boolean>>({});

    const handleToggleAttend = (id: string) => {
        setAttending((prev) => ({
            ...prev,
            [id]: !prev[id],
        }));
    };

    return (
        <div className="w-full flex flex-col gap-4 select-none">
            <div className="flex items-center justify-between border-b border-divider-primary/60 pb-3">
                <div>
                    <h2 className="font-extrabold text-sm text-text uppercase tracking-tight">
                        {t("hub.eventsTitle", { name: communityName })}
                    </h2>
                    <p className="text-xs text-text-muted">
                        {t('hub.communityhubeventsview_14')}
                    </p>
                </div>
            </div>

            {events.length === 0 ? (
                <EmptyState
                    variant="dashed"
                    icon={<FontAwesomeIcon icon={faCalendar} className="text-xl" />}
                    title={t("hub.noEventsTitle", { defaultValue: "Chưa có sự kiện nào sắp tới" })}
                />
            ) : (
            <div className="flex flex-col gap-3">
                {events.map((ev) => {
                    const isJoined = attending[ev.id];
                    const count = ev.attendees + (isJoined ? 1 : 0);
                    const badge = parseEventDateBadge(ev.dateMonth);
                    return (
                        <div
                            key={ev.id}
                            className="p-4 rounded-[4px] bg-surface/70 border border-divider-primary/60 hover:border-primary/50 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                            <div className="flex items-start gap-3.5 min-w-0">
                                <div className="px-3 py-2 rounded-[4px] bg-surface-inner border border-divider-primary/60 text-center font-mono shrink-0 min-w-[48px]">
                                    <span className="text-xs font-black text-primary block leading-tight uppercase">
                                        {badge.top}
                                    </span>
                                    <span className="text-sm font-black text-text block leading-tight">
                                        {badge.bottom}
                                    </span>
                                </div>

                                <div className="flex flex-col min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="px-1.5 py-0.2 rounded bg-rose-500/10 border border-rose-500/30 text-rose-400 text-[10px] font-mono font-bold uppercase">
                                            {t('hub.communityhubeventsview_15')}
                                        </span>
                                    </div>
                                    <h3 className="font-extrabold text-sm sm:text-base text-text hover:text-primary transition-colors leading-snug mt-1">
                                        {ev.title}
                                    </h3>
                                    <div className="flex items-center gap-3 text-xs text-text-muted font-mono mt-1 flex-wrap">
                                        <span className="flex items-center gap-1">
                                            <FontAwesomeIcon icon={faClock} className="text-[10px]" />
                                            <span>{ev.time}</span>
                                        </span>
                                        <span>·</span>
                                        <span className="flex items-center gap-1">
                                            <FontAwesomeIcon icon={faUsers} className="text-[10px]" />
                                            <span>{count} {t('hub.communityhubeventsview_16')}</span>
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => handleToggleAttend(ev.id)}
                                className={`px-4 py-2 rounded-[4px] font-bold text-xs cursor-pointer transition-all shrink-0 flex items-center justify-center gap-2 ${
                                    isJoined
                                        ? "bg-emerald-600/20 text-emerald-400 border border-emerald-500/40 font-black"
                                        : "bg-primary hover:bg-primary/90 text-white shadow-xs"
                                }`}
                            >
                                {isJoined ? (
                                    <>
                                        <FontAwesomeIcon icon={faCheck} className="text-xs" />
                                        <span>{t('hub.communityhubeventsview_17')}</span>
                                    </>
                                ) : (
                                    <span>{t('hub.communityhubeventsview_18')}</span>
                                )}
                            </button>
                        </div>
                    );
                })}
            </div>
            )}
        </div>
    );
};
