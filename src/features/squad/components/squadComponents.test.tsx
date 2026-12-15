import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { SquadDto } from "@/shared/api/types";
import { translate } from "@/shared/hooks/useTranslate";
import { SQUAD_THEME_PALETTES } from "../utils/squadHelpers";
import { SquadAccessPanel } from "./SquadAccessPanel";
import { SquadLobbyRow } from "./SquadLobbyRow";
import { SquadToolbar } from "./SquadToolbar";
import { SquadCreateModal } from "./SquadCreateModal";
import { SquadSkeleton } from "./SquadSkeleton";

const baseSquad: SquadDto = {
    id: "squad-1",
    leaderId: "leader-1",
    leader: {
        id: "leader-1",
        username: "leader",
        name: "Leader One",
        avatarUrl: null,
    },
    gameSlug: "valorant",
    gameName: "Valorant",
    title: "Leo rank Ascendant tối nay",
    description: null,
    region: "VN",
    rankRequirement: null,
    micRequired: true,
    voiceChannel: "discord",
    themeColor: "rose",
    hasDiscordLink: true,
    hasRoomCode: true,
    discordUrl: null,
    roomCode: null,
    maxMembers: 5,
    memberCount: 2,
    status: "open",
    isJoined: false,
    isLeader: false,
    members: [
        {
            userId: "leader-1",
            role: "leader",
            joinedAt: new Date().toISOString(),
            username: "leader",
            name: "Leader One",
            avatarUrl: null,
        },
        {
            userId: "member-2",
            role: "member",
            joinedAt: new Date().toISOString(),
            username: "member2",
            name: "Member Two",
            avatarUrl: null,
        },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
};

describe("Squad UI Components", () => {
    it("hides Discord link and room code from non-members in SquadAccessPanel", () => {
        const html = renderToStaticMarkup(
            <SquadAccessPanel
                squad={baseSquad}
                isBusy={false}
                onUpdateAccess={vi.fn()}
            />
        );

        expect(html).toContain(translate("squad.row.lockedAccessHint"));
        expect(html).not.toContain("discord.gg");
        expect(html).not.toContain("VAL-");
    });

    it("reveals Discord link and room code to joined members, and edit button only to leader", () => {
        const joinedHtml = renderToStaticMarkup(
            <SquadAccessPanel
                squad={{
                    ...baseSquad,
                    isJoined: true,
                    isLeader: false,
                    discordUrl: "https://discord.gg/valorantvietnam",
                    roomCode: "VAL-8921",
                }}
                isBusy={false}
                onUpdateAccess={vi.fn()}
            />
        );

        expect(joinedHtml).toContain("https://discord.gg/valorantvietnam");
        expect(joinedHtml).toContain("VAL-8921");
        expect(joinedHtml).toContain(translate("squad.row.openDiscord"));
        expect(joinedHtml).not.toContain(translate("squad.row.editAccess"));

        const leaderHtml = renderToStaticMarkup(
            <SquadAccessPanel
                squad={{
                    ...baseSquad,
                    isJoined: true,
                    isLeader: true,
                    discordUrl: "https://discord.gg/valorantvietnam",
                    roomCode: "VAL-8921",
                }}
                isBusy={false}
                onUpdateAccess={vi.fn()}
            />
        );

        expect(leaderHtml).toContain(translate("squad.row.editAccess"));
    });

    it("renders SquadLobbyRow summary and expanded member details cleanly", () => {
        const html = renderToStaticMarkup(
            <SquadLobbyRow
                squad={{
                    ...baseSquad,
                    isJoined: true,
                    discordUrl: "https://discord.gg/valorantvietnam",
                    roomCode: "VAL-8921",
                }}
                visual={SQUAD_THEME_PALETTES[2]}
                currentUserId="member-2"
                isExpanded={true}
                isBusy={false}
                onToggleExpand={vi.fn()}
                onJoin={vi.fn()}
                onLeave={vi.fn()}
                onKick={vi.fn()}
                onToggleStatus={vi.fn()}
                onUpdateAccess={vi.fn()}
                onDelete={vi.fn()}
                onMessageLeader={vi.fn()}
                onOpenProfile={vi.fn()}
            />
        );

        expect(html).toContain("Leo rank Ascendant tối nay");
        expect(html).toContain("Valorant");
        expect(html).toContain("2/5");
        expect(html).not.toContain("hidden xs:flex");
        expect(html).toContain("Leader One");
        expect(html).toContain("Member Two");
        expect(html).toContain("https://discord.gg/valorantvietnam");
        expect(html).not.toContain(translate("squad.row.kickButton"));
    });

    it("renders visible kick controls only on non-leader members for the room leader", () => {
        const html = renderToStaticMarkup(
            <SquadLobbyRow
                squad={{
                    ...baseSquad,
                    isJoined: false,
                    isLeader: false,
                }}
                visual={SQUAD_THEME_PALETTES[2]}
                currentUserId="leader-1"
                isExpanded={true}
                isBusy={false}
                onToggleExpand={vi.fn()}
                onJoin={vi.fn()}
                onLeave={vi.fn()}
                onKick={vi.fn()}
                onToggleStatus={vi.fn()}
                onUpdateAccess={vi.fn()}
                onDelete={vi.fn()}
                onMessageLeader={vi.fn()}
                onOpenProfile={vi.fn()}
            />
        );

        expect(html).toContain(translate("squad.row.kickButton"));
        expect(html).toContain(translate("squad.row.kickAria", { name: "Member Two" }));
        expect(html).not.toContain(translate("squad.row.kickAria", { name: "Leader One" }));
    });

    it("renders non-clickable plain text when a member has no username", () => {
        const html = renderToStaticMarkup(
            <SquadLobbyRow
                squad={{
                    ...baseSquad,
                    members: [
                        {
                            userId: "u-missing",
                            role: "member",
                            joinedAt: new Date().toISOString(),
                            username: "",
                            name: "Guest User",
                            avatarUrl: null,
                        },
                    ],
                }}
                visual={SQUAD_THEME_PALETTES[0]}
                isExpanded={true}
                isBusy={false}
                onToggleExpand={vi.fn()}
                onJoin={vi.fn()}
                onLeave={vi.fn()}
                onKick={vi.fn()}
                onToggleStatus={vi.fn()}
                onUpdateAccess={vi.fn()}
                onDelete={vi.fn()}
                onMessageLeader={vi.fn()}
                onOpenProfile={vi.fn()}
            />
        );

        expect(html).toContain('<span class="font-semibold text-slate-700 dark:text-white/75">Guest User</span>');
    });

    it("renders SquadToolbar with selected game label, My Squads tab, and active filter pills", () => {
        const html = renderToStaticMarkup(
            <SquadToolbar
                viewMode="browse"
                isLoggedIn={true}
                gameRailItems={[
                    {
                        key: "valorant",
                        label: "Valorant",
                        gameQuery: "valorant",
                        count: 4,
                        accentClass: "bg-rose-400",
                    },
                ]}
                catalogGames={[]}
                selectedGame="valorant"
                onSelectBrowse={vi.fn()}
                onSelectAll={vi.fn()}
                onSelectMine={vi.fn()}
                onSelectGame={vi.fn()}
                statusFilter="open"
                onStatusFilterChange={vi.fn()}
                regionFilter="VN"
                onRegionFilterChange={vi.fn()}
                voiceFilter="discord"
                onVoiceFilterChange={vi.fn()}
                searchQuery=""
                onSearchQueryChange={vi.fn()}
                isSearchOpen={false}
                onSearchOpenChange={vi.fn()}
                onCreateClick={vi.fn()}
            />
        );

        expect(html).toContain("Valorant");
        expect(html).toContain(translate("squad.toolbar.mySquadsTab"));
        expect(html).toContain(translate("squad.toolbar.regionPill", { region: "VN" }));
        expect(html).toContain(
            translate("squad.toolbar.voicePill", { voice: translate("squad.voice.discord") })
        );
    });

    it("renders SquadCreateModal with Discord sample placeholder, room code input, and 8 theme colors", () => {
        const html = renderToStaticMarkup(
            <SquadCreateModal
                isOpen={true}
                onClose={vi.fn()}
                onSubmit={vi.fn()}
                isSubmitting={false}
                catalogGames={[{ slug: "valorant", name: "Valorant" }]}
            />
        );

        expect(html).toContain("squad-title");
        expect(html).toContain("squad-room-code");
        expect(html).toContain(translate("squad.createModal.accessPrivacyHint").replace(/&/g, "&amp;"));
        expect(html).toContain(translate("squad.createModal.submit"));
        for (const palette of SQUAD_THEME_PALETTES) {
            expect(html).toContain(`aria-label="${palette.id}"`);
        }
    });

    it("renders SquadSkeleton matching SquadLobbyRow with expand chevron placeholder", () => {
        const html = renderToStaticMarkup(<SquadSkeleton count={1} />);
        expect(html).toContain("px-4 py-3 sm:px-5 sm:py-3.5");
        expect(html).toContain("size-8 rounded-full");
        expect(html).toContain("animation-delay:-450ms");
    });
});
