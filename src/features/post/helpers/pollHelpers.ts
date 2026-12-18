import type { PostPollDto } from "@/shared/api/types/post.types";

export function computeNextPollSelection(
    currentIds: string[],
    targetOptionId: string,
    allowMultiple: boolean
): string[] {
    const exists = currentIds.includes(targetOptionId);
    if (!allowMultiple) {
        return exists ? [] : [targetOptionId];
    }
    if (exists) {
        return currentIds.filter((id) => id !== targetOptionId);
    }
    return [...currentIds, targetOptionId];
}

export function applyOptimisticPollVote(poll: PostPollDto, nextOptionIds: string[]): PostPollDto {
    const prevSet = new Set(poll.userVotedOptionIds);
    const nextSet = new Set(nextOptionIds);

    const options = poll.options.map((opt) => {
        const wasSelected = prevSet.has(opt.id);
        const isSelected = nextSet.has(opt.id);
        let delta = 0;
        if (!wasSelected && isSelected) delta = 1;
        else if (wasSelected && !isSelected) delta = -1;
        return {
            ...opt,
            votesCount: Math.max(0, opt.votesCount + delta),
        };
    });

    const hadVotes = prevSet.size > 0;
    const hasVotes = nextSet.size > 0;
    let totalVoters = poll.totalVoters;
    if (!hadVotes && hasVotes) totalVoters += 1;
    else if (hadVotes && !hasVotes) totalVoters = Math.max(0, totalVoters - 1);

    return {
        ...poll,
        totalVoters,
        userVotedOptionIds: Array.from(nextSet),
        options,
    };
}

export function getPollOptionPercent(votesCount: number, totalVoters: number): number {
    if (totalVoters <= 0 || votesCount <= 0) return 0;
    return Math.min(100, Math.round((votesCount / totalVoters) * 100));
}
