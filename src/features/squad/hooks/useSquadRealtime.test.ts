import { describe, expect, it } from "vitest";
import type { SquadDto } from "@/shared/api/types";
import {
    applySquadAccessFlags,
    applySquadAccessUpdate,
    applySquadPublicPatch,
} from "./useSquadRealtime";

function makeSquad(overrides: Partial<SquadDto> = {}): SquadDto {
    return {
        id: "squad-1",
        leaderId: "leader-1",
        leader: {
            id: "leader-1",
            username: "leader",
            name: "Leader",
            avatarUrl: null,
        },
        gameSlug: "valorant",
        gameName: "Valorant",
        title: "Rank 5 stack",
        description: null,
        region: "VN",
        rankRequirement: null,
        micRequired: true,
        voiceChannel: "discord",
        themeColor: "rose",
        hasDiscordLink: true,
        hasRoomCode: true,
        discordUrl: "https://discord.gg/valorantvietnam",
        roomCode: "VAL-1234",
        maxMembers: 5,
        memberCount: 2,
        status: "open",
        isJoined: true,
        isLeader: false,
        members: [
            {
                userId: "leader-1",
                role: "leader",
                joinedAt: "2026-12-01T00:00:00.000Z",
                username: "leader",
                name: "Leader",
                avatarUrl: null,
            },
            {
                userId: "member-1",
                role: "member",
                joinedAt: "2026-12-01T00:05:00.000Z",
                username: "member",
                name: "Member",
                avatarUrl: null,
            },
        ],
        createdAt: "2026-12-01T00:00:00.000Z",
        updatedAt: "2026-12-01T00:05:00.000Z",
        ...overrides,
    };
}

describe("useSquadRealtime cache helpers", () => {
    it("preserves private access for joined members and wipes it when viewer is kicked", () => {
        const base = makeSquad();

        const stillJoined = applySquadPublicPatch(
            base,
            {
                id: base.id,
                leaderId: base.leaderId,
                leader: base.leader,
                hasDiscordLink: true,
                hasRoomCode: true,
                maxMembers: 5,
                memberCount: 2,
                status: "open",
                members: base.members,
                updatedAt: "2026-12-01T00:06:00.000Z",
            },
            "member-1"
        );
        expect(stillJoined.isJoined).toBe(true);
        expect(stillJoined.discordUrl).toBe("https://discord.gg/valorantvietnam");
        expect(stillJoined.roomCode).toBe("VAL-1234");

        const kicked = applySquadPublicPatch(
            base,
            {
                id: base.id,
                leaderId: base.leaderId,
                leader: base.leader,
                hasDiscordLink: true,
                hasRoomCode: true,
                maxMembers: 5,
                memberCount: 1,
                status: "open",
                members: [base.members[0]],
                updatedAt: "2026-12-01T00:07:00.000Z",
            },
            "member-1"
        );
        expect(kicked.isJoined).toBe(false);
        expect(kicked.discordUrl).toBeNull();
        expect(kicked.roomCode).toBeNull();
        expect(kicked.hasDiscordLink).toBe(true);
    });

    it("updates private access only for joined members and clears removed flags cleanly", () => {
        const memberView = makeSquad({ isJoined: true });
        const updated = applySquadAccessUpdate(memberView, {
            squadId: memberView.id,
            discordUrl: "https://discord.gg/newserver",
            roomCode: "NEW-99",
            hasDiscordLink: true,
            hasRoomCode: true,
            updatedAt: "2026-12-01T00:08:00.000Z",
        });
        expect(updated.discordUrl).toBe("https://discord.gg/newserver");
        expect(updated.roomCode).toBe("NEW-99");

        const outsiderView = makeSquad({
            isJoined: false,
            discordUrl: null,
            roomCode: null,
        });
        const outsiderUpdated = applySquadAccessUpdate(outsiderView, {
            squadId: outsiderView.id,
            discordUrl: "https://discord.gg/newserver",
            roomCode: "NEW-99",
            hasDiscordLink: true,
            hasRoomCode: true,
            updatedAt: "2026-12-01T00:08:00.000Z",
        });
        expect(outsiderUpdated.discordUrl).toBeNull();
        expect(outsiderUpdated.roomCode).toBeNull();

        const clearedFlags = applySquadAccessFlags(memberView, {
            squadId: memberView.id,
            hasDiscordLink: false,
            hasRoomCode: false,
            updatedAt: "2026-12-01T00:09:00.000Z",
        });
        expect(clearedFlags.discordUrl).toBeNull();
        expect(clearedFlags.roomCode).toBeNull();
    });
});
