import { describe, expect, it } from "vitest";
import type { PostPollDto } from "@/shared/api/types/post.types";
import {
    applyOptimisticPollVote,
    computeNextPollSelection,
    getPollOptionPercent,
} from "./pollHelpers";

const basePoll: PostPollDto = {
    allowMultiple: false,
    expiresAt: null,
    isExpired: false,
    totalVoters: 0,
    userVotedOptionIds: [],
    options: [
        { id: "opt-a", label: "Option A", position: 0, votesCount: 0 },
        { id: "opt-b", label: "Option B", position: 1, votesCount: 0 },
    ],
};

describe("pollHelpers", () => {
    it("computes next poll selection for single-choice and multi-choice modes", () => {
        expect(computeNextPollSelection([], "opt-a", false)).toEqual(["opt-a"]);
        expect(computeNextPollSelection(["opt-a"], "opt-b", false)).toEqual(["opt-b"]);
        expect(computeNextPollSelection(["opt-a"], "opt-a", false)).toEqual([]);

        expect(computeNextPollSelection(["opt-a"], "opt-b", true)).toEqual(["opt-a", "opt-b"]);
        expect(computeNextPollSelection(["opt-a", "opt-b"], "opt-a", true)).toEqual(["opt-b"]);
    });

    it("applies optimistic votes across initial vote, switch, retract, and multi-choice", () => {
        const afterFirst = applyOptimisticPollVote(basePoll, ["opt-a"]);
        expect(afterFirst.totalVoters).toBe(1);
        expect(afterFirst.userVotedOptionIds).toEqual(["opt-a"]);
        expect(afterFirst.options.map((o) => o.votesCount)).toEqual([1, 0]);

        const afterSwitch = applyOptimisticPollVote(afterFirst, ["opt-b"]);
        expect(afterSwitch.totalVoters).toBe(1);
        expect(afterSwitch.userVotedOptionIds).toEqual(["opt-b"]);
        expect(afterSwitch.options.map((o) => o.votesCount)).toEqual([0, 1]);

        const afterRetract = applyOptimisticPollVote(afterSwitch, []);
        expect(afterRetract.totalVoters).toBe(0);
        expect(afterRetract.userVotedOptionIds).toEqual([]);
        expect(afterRetract.options.map((o) => o.votesCount)).toEqual([0, 0]);

        const multiBase: PostPollDto = { ...basePoll, allowMultiple: true };
        const multiOne = applyOptimisticPollVote(multiBase, ["opt-a", "opt-b"]);
        expect(multiOne.totalVoters).toBe(1);
        expect(multiOne.options.map((o) => o.votesCount)).toEqual([1, 1]);

        const multiTwo = applyOptimisticPollVote(multiOne, ["opt-b"]);
        expect(multiTwo.totalVoters).toBe(1);
        expect(multiTwo.options.map((o) => o.votesCount)).toEqual([0, 1]);
    });

    it("calculates poll option percentages safely", () => {
        expect(getPollOptionPercent(0, 0)).toBe(0);
        expect(getPollOptionPercent(2, 4)).toBe(50);
        expect(getPollOptionPercent(1, 3)).toBe(33);
    });
});
