import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Check,
    DiscordLogo,
    GameController,
    Hash,
    LockKey,
    MicrophoneSlash,
    Minus,
    Plus,
} from "@phosphor-icons/react";
import type { CreateSquadDto, SquadThemeColor } from "@/shared/api/types";
import { FilterChips, Spinner, type FilterChipItem } from "@/shared/components/ui";
import { AppModal } from "@/shared/components/ui/AppModal";
import { useTranslation } from "@/shared/hooks/useTranslate";
import { cn } from "@/shared/utils/cn";
import {
    SQUAD_REGIONS,
    SQUAD_THEME_PALETTES,
    buildSlotTelemetry,
    hasAlphanumericText,
    isValidDiscordInviteInput,
    normalizeDiscordInviteUrl,
    parseSquadVoiceMeta,
    resolveSquadGameVisual,
    toGameSlug,
    type GameCatalogEntry,
    type SquadVoiceOption,
} from "../utils/squadHelpers";
import { SquadLobbyPreview } from "./SquadLobbyPreview";
import { SquadGameSearchInput } from "./SquadGameSearchInput";

const SLOT_PRESETS = [2, 3, 4, 5] as const;

const VOICE_OPTIONS: readonly { value: SquadVoiceOption; labelKey: string }[] = [
    { value: "none", labelKey: "squad.voice.none" },
    { value: "game", labelKey: "squad.voice.inGame" },
    { value: "discord", labelKey: "squad.voice.discord" },
];

export interface SquadCreateModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSubmit: (payload: CreateSquadDto) => Promise<void>;
    isSubmitting: boolean;
    catalogGames: readonly GameCatalogEntry[];
}

export const SquadCreateModal: React.FC<SquadCreateModalProps> = ({
    isOpen,
    onClose,
    onSubmit,
    isSubmitting,
    catalogGames,
}) => {
    const { t } = useTranslation();
    const [title, setTitle] = useState("");
    const [gameName, setGameName] = useState("");
    const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
    const [gameSearchQuery, setGameSearchQuery] = useState("");
    const [isGameSearchOpen, setIsGameSearchOpen] = useState(false);

    const [region, setRegion] = useState<string>("SEA");
    const [voiceOption, setVoiceOption] = useState<SquadVoiceOption>("game");
    const [discordUrl, setDiscordUrl] = useState("");
    const [roomCode, setRoomCode] = useState("");
    const [themeColor, setThemeColor] = useState<SquadThemeColor>("blue");
    const [maxMembers, setMaxMembers] = useState(5);
    const [rankRequirement, setRankRequirement] = useState("");
    const [description, setDescription] = useState("");
    const [errorText, setErrorText] = useState<string | null>(null);

    const titleInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!isOpen) return;
        const focusTimer = window.setTimeout(() => {
            titleInputRef.current?.focus();
        }, 60);
        return () => window.clearTimeout(focusTimer);
    }, [isOpen]);

    const regionItems = useMemo<FilterChipItem<string>[]>(
        () =>
            SQUAD_REGIONS.filter((r) => r !== "ALL").map((r) => ({
                id: r,
                label: r,
                activeClassName: "bg-primary text-white border-transparent",
            })),
        []
    );

    const slotPresetItems = useMemo<FilterChipItem<string>[]>(
        () =>
            SLOT_PRESETS.map((n) => ({
                id: String(n),
                label: String(n),
                activeClassName: "bg-primary text-white border-transparent",
            })),
        []
    );

    const resolvedGameName = gameName.trim() || gameSearchQuery.trim();
    const isGameNameValid = resolvedGameName.length > 0 && hasAlphanumericText(resolvedGameName);
    const isTitleValid = title.trim().length >= 4 && hasAlphanumericText(title);
    const micRequired = voiceOption !== "none";
    const isDiscordInputValid =
        voiceOption !== "discord" || isValidDiscordInviteInput(discordUrl);

    const previewVisual = useMemo(
        () => resolveSquadGameVisual(resolvedGameName || "Ludon Squad", selectedSlug, themeColor),
        [resolvedGameName, selectedSlug, themeColor]
    );

    const previewSlots = useMemo(
        () => buildSlotTelemetry(1, maxMembers, "open"),
        [maxMembers]
    );

    const previewVoice = useMemo(
        () => parseSquadVoiceMeta(micRequired, null, t, voiceOption),
        [micRequired, voiceOption, t]
    );

    const handleGameQueryChange = useCallback(
        (val: string) => {
            setGameSearchQuery(val);
            setGameName(val);
            setErrorText(null);
            const needle = val.trim().toLowerCase();
            const exact = needle
                ? catalogGames.find(
                      (g) =>
                          g.name.trim().toLowerCase() === needle ||
                          g.slug.trim().toLowerCase() === needle
                  )
                : undefined;
            setSelectedSlug(exact ? exact.slug : null);
        },
        [catalogGames]
    );

    const handleSelectGame = useCallback((game: GameCatalogEntry) => {
        setGameName(game.name);
        setSelectedSlug(game.slug);
        setGameSearchQuery(game.name);
        setIsGameSearchOpen(false);
        setErrorText(null);
    }, []);

    const handleClearGame = useCallback(() => {
        setGameName("");
        setSelectedSlug(null);
        setGameSearchQuery("");
        setErrorText(null);
    }, []);

    const resetForm = () => {
        setTitle("");
        setGameName("");
        setSelectedSlug(null);
        setGameSearchQuery("");
        setIsGameSearchOpen(false);
        setRegion("SEA");
        setVoiceOption("game");
        setDiscordUrl("");
        setRoomCode("");
        setThemeColor("blue");
        setMaxMembers(5);
        setRankRequirement("");
        setDescription("");
        setErrorText(null);
    };

    const handleClose = useCallback(() => {
        if (isSubmitting) return;
        setErrorText(null);
        setIsGameSearchOpen(false);
        onClose();
    }, [isSubmitting, onClose]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmitting) return;
        const finalGame = resolvedGameName;
        const trimmedTitle = title.trim();
        if (!isGameNameValid || !isTitleValid || !isDiscordInputValid) return;

        const normalizedDiscord =
            voiceOption === "discord" ? normalizeDiscordInviteUrl(discordUrl) : null;
        const trimmedRoomCode = roomCode.trim();

        setErrorText(null);
        try {
            await onSubmit({
                gameName: finalGame,
                gameSlug: selectedSlug || toGameSlug(finalGame),
                title: trimmedTitle,
                region,
                micRequired,
                voiceChannel: voiceOption,
                themeColor,
                discordUrl: normalizedDiscord ?? undefined,
                roomCode: trimmedRoomCode || undefined,
                rankRequirement: rankRequirement.trim() || undefined,
                description: description.trim() || undefined,
                maxMembers,
            });
            resetForm();
            onClose();
        } catch (err: unknown) {
            setErrorText(err instanceof Error ? err.message : t("squad.createModal.errorFallback"));
        }
    };

    return (
        <AppModal
            isOpen={isOpen}
            onClose={handleClose}
            title={t("squad.toolbar.createButton")}
            icon={<GameController className="w-5 h-5 text-primary" />}
            maxWidth="lg"
            closeOnBackdrop={!isSubmitting}
            panelClassName="max-w-[520px] rounded-3xl"
            bodyClassName="p-0 space-y-0"
            footerClassName="justify-between bg-surface border-t border-border/40 px-5 py-3.5"
            footer={
                <>
                    <span className="text-[11px] font-medium text-text-faint truncate">
                        {title.trim().length > 0 && !isTitleValid
                            ? t("squad.createModal.minTitleHint")
                            : resolvedGameName.length > 0 && !isGameNameValid
                              ? t("squad.createModal.invalidGameHint")
                              : isTitleValid && !resolvedGameName
                                ? t("squad.createModal.missingGameHint")
                                : ""}
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                        <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={handleClose}
                            className="h-9 px-4 rounded-full bg-surface-inner hover:bg-surface-hover disabled:opacity-40 text-xs font-bold text-text-muted hover:text-text transition-colors cursor-pointer"
                        >
                            {t("squad.createModal.cancel")}
                        </button>
                        <button
                            type="submit"
                            form="squad-create-form"
                            disabled={
                                isSubmitting ||
                                !isGameNameValid ||
                                !isTitleValid ||
                                !isDiscordInputValid
                            }
                            className="h-9 px-5 rounded-full bg-primary hover:bg-primary-hover disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                            {isSubmitting && <Spinner size="xs" />}
                            <span>{t("squad.createModal.submit")}</span>
                        </button>
                    </div>
                </>
            }
        >
            <form id="squad-create-form" onSubmit={handleSubmit} className="flex flex-col min-h-0">
                <SquadLobbyPreview
                    title={title}
                    onTitleChange={setTitle}
                    titleInputRef={titleInputRef}
                    resolvedGameName={resolvedGameName}
                    region={region}
                    previewVisual={previewVisual}
                    previewVoice={previewVoice}
                    previewSlots={previewSlots}
                />

                <div className="p-5 space-y-4">
                    {errorText && (
                        <div className="px-3.5 py-2.5 rounded-2xl bg-rose-500/12 text-rose-400 text-xs font-semibold">
                            {errorText}
                        </div>
                    )}

                    <SquadGameSearchInput
                        catalogGames={catalogGames}
                        gameSearchQuery={gameSearchQuery}
                        selectedSlug={selectedSlug}
                        isOpen={isGameSearchOpen}
                        onOpenChange={setIsGameSearchOpen}
                        onQueryChange={handleGameQueryChange}
                        onSelectGame={handleSelectGame}
                        onClearGame={handleClearGame}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <span className="text-[11px] font-bold text-text-muted pl-1 block">
                                {t("squad.createModal.regionLabel")}
                            </span>
                            <FilterChips
                                items={regionItems}
                                value={region}
                                onChange={setRegion}
                                ariaLabel={t("squad.createModal.regionLabel")}
                                className="gap-1"
                                chipClassName="h-8 px-2.5 rounded-xl text-[11px]"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <span className="text-[11px] font-bold text-text-muted pl-1 block">
                                {t("squad.createModal.slotsLabel")}
                            </span>
                            <div className="flex items-center gap-1">
                                <FilterChips
                                    items={slotPresetItems}
                                    value={String(maxMembers)}
                                    onChange={(val) => setMaxMembers(Number(val))}
                                    ariaLabel={t("squad.createModal.slotsLabel")}
                                    className="gap-1"
                                    chipClassName="size-8 p-0 rounded-xl text-xs tabular-nums"
                                />
                                <div className="inline-flex items-center bg-surface-inner rounded-xl h-8 px-1 gap-0.5 ml-auto">
                                    <button
                                        type="button"
                                        aria-label={t("squad.createModal.decreaseSlotsAria")}
                                        onClick={() => setMaxMembers((v) => Math.max(2, v - 1))}
                                        className="size-6 rounded-lg hover:bg-surface-hover text-text-muted hover:text-text flex items-center justify-center cursor-pointer"
                                    >
                                        <Minus weight="bold" className="size-3" />
                                    </button>
                                    <span className="w-6 text-center text-xs font-extrabold tabular-nums text-text">
                                        {maxMembers}
                                    </span>
                                    <button
                                        type="button"
                                        aria-label={t("squad.createModal.increaseSlotsAria")}
                                        onClick={() => setMaxMembers((v) => Math.min(16, v + 1))}
                                        className="size-6 rounded-lg hover:bg-surface-hover text-text-muted hover:text-text flex items-center justify-center cursor-pointer"
                                    >
                                        <Plus weight="bold" className="size-3" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <label htmlFor="squad-rank-req" className="text-[11px] font-bold text-text-muted pl-1 block">
                                    {t("squad.createModal.rankLabel", { defaultValue: "Rank Requirement (Optional)" })}
                                </label>
                                <input
                                    id="squad-rank-req"
                                    type="text"
                                    maxLength={50}
                                    value={rankRequirement}
                                    onChange={(e) => setRankRequirement(e.target.value)}
                                    placeholder={t("squad.createModal.rankPlaceholder", { defaultValue: "e.g. Gold+, Radiant, Any" })}
                                    className="w-full h-9 px-3 rounded-xl bg-surface-inner text-xs text-text placeholder:text-text-faint focus:outline-none focus:ring-2 focus:ring-primary/40"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label htmlFor="squad-desc" className="text-[11px] font-bold text-text-muted pl-1 block">
                                    {t("squad.createModal.descLabel", { defaultValue: "Notes (Optional)" })}
                                </label>
                                <input
                                    id="squad-desc"
                                    type="text"
                                    maxLength={200}
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    placeholder={t("squad.createModal.descPlaceholder", { defaultValue: "Playstyle, roles needed..." })}
                                    className="w-full h-9 px-3 rounded-xl bg-surface-inner text-xs text-text placeholder:text-text-faint focus:outline-none focus:ring-2 focus:ring-primary/40"
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <span className="text-[11px] font-bold text-text-muted pl-1 block">
                                {t("squad.createModal.voiceLabel")}
                            </span>
                            <div
                                role="radiogroup"
                                aria-label={t("squad.createModal.voiceGroupAria")}
                                className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-surface-inner"
                            >
                                {VOICE_OPTIONS.map((opt) => {
                                    const active = voiceOption === opt.value;
                                    return (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            role="radio"
                                            aria-checked={active}
                                            onClick={() => setVoiceOption(opt.value)}
                                            className={cn(
                                                "h-9 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer",
                                                active
                                                    ? opt.value === "discord"
                                                        ? "bg-indigo-500 text-white"
                                                        : opt.value === "game"
                                                          ? "bg-emerald-500 text-white"
                                                          : "bg-surface text-text"
                                                    : "text-text-muted hover:text-text hover:bg-surface-hover/60"
                                            )}
                                        >
                                            {opt.value === "none" && (
                                                <MicrophoneSlash className="size-3.5 shrink-0" />
                                            )}
                                            {opt.value === "game" && (
                                                <GameController
                                                    className="size-3.5 shrink-0"
                                                    weight={active ? "fill" : "regular"}
                                                />
                                            )}
                                            {opt.value === "discord" && (
                                                <DiscordLogo
                                                    className="size-3.5 shrink-0"
                                                    weight={active ? "fill" : "regular"}
                                                />
                                            )}
                                            <span>{t(opt.labelKey)}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="space-y-2 pt-1">
                                {voiceOption === "discord" && (
                                    <div className="space-y-1">
                                        <div className="relative">
                                            <DiscordLogo className="size-3.5 text-indigo-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                            <input
                                                id="squad-discord-url"
                                                type="text"
                                                maxLength={255}
                                                value={discordUrl}
                                                onChange={(e) => setDiscordUrl(e.target.value)}
                                                placeholder={t("squad.createModal.discordPlaceholder")}
                                                aria-label={t("squad.createModal.discordAria")}
                                                className={cn(
                                                    "w-full h-9 bg-surface-inner rounded-2xl pl-9 pr-3.5 text-xs font-medium text-text placeholder:text-text-faint focus:outline-none focus:ring-2",
                                                    isDiscordInputValid
                                                        ? "focus:ring-primary/50"
                                                        : "ring-2 ring-rose-500/70 focus:ring-rose-500"
                                                )}
                                            />
                                        </div>
                                        {!isDiscordInputValid && (
                                            <p className="text-[11px] font-medium text-rose-400 pl-1">
                                                {t("squad.createModal.discordInvalidError")}
                                            </p>
                                        )}
                                    </div>
                                )}

                                <div className="relative">
                                    <Hash weight="bold" className="size-3.5 text-text-faint absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        id="squad-room-code"
                                        type="text"
                                        maxLength={64}
                                        value={roomCode}
                                        onChange={(e) => setRoomCode(e.target.value)}
                                        placeholder={t("squad.createModal.roomCodePlaceholder")}
                                        aria-label={t("squad.createModal.roomCodeAria")}
                                        className="w-full h-9 bg-surface-inner rounded-2xl pl-9 pr-3.5 text-xs font-medium text-text placeholder:text-text-faint focus:outline-none focus:ring-2 focus:ring-primary/50"
                                    />
                                </div>

                                <p className="inline-flex items-center gap-1.5 text-[11px] text-text-faint pl-1">
                                    <LockKey className="size-3 shrink-0" />
                                    <span>{t("squad.createModal.accessPrivacyHint")}</span>
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center justify-between gap-3">
                            <span className="text-[11px] font-bold text-text-muted pl-1 shrink-0">
                                {t("squad.createModal.colorLabel")}
                            </span>
                            <div
                                role="radiogroup"
                                aria-label={t("squad.createModal.colorLabel")}
                                className="flex items-center gap-2 flex-wrap justify-end"
                            >
                                {SQUAD_THEME_PALETTES.map((palette) => {
                                    const active = themeColor === palette.id;
                                    return (
                                        <button
                                            key={palette.id}
                                            type="button"
                                            role="radio"
                                            aria-checked={active}
                                            aria-label={palette.id}
                                            onClick={() => setThemeColor(palette.id)}
                                            className={cn(
                                                "size-7 rounded-full flex items-center justify-center transition-transform cursor-pointer",
                                                palette.swatchClass,
                                                active
                                                    ? "scale-110 ring-2 ring-offset-2 ring-offset-surface ring-text/70"
                                                    : "opacity-80 hover:opacity-100 hover:scale-105"
                                            )}
                                        >
                                            {active && (
                                                <Check className="size-3.5 text-white" weight="bold" />
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                </div>
            </form>
        </AppModal>
    );
};
