import { useMutation, useQueryClient } from '@tanstack/react-query';
import { votesApi, bookmarksApi, postsApi, type PostPollDto, type VoteType } from '@/shared/api';
import { QUERY_KEYS } from '@/shared/api/queries/queryKeys';

export const usePostVoteInteraction = (postId: string | number) => {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { suppressGlobalToast: true },
    mutationFn: async (voteType: VoteType | null | boolean) => {
      try {
        if (voteType === 1 || voteType === true) {
          return await votesApi.votePost(postId, 1);
        } else if (voteType === -1) {
          return await votesApi.votePost(postId, -1);
        } else {
          // voteType === null | false -> delete / unvote
          return await votesApi.deleteVotePost(postId);
        }
      } catch (err) {
        console.warn(`Vote API call failed for post ${postId}`, err);
        throw err;
      }
    },
    onSuccess: (_res, voteType) => {
      // Optimistically update vote status cache without refetching all posts
      queryClient.setQueryData(QUERY_KEYS.postVote(postId), () => {
        if (voteType === 1 || voteType === true) {
          return { voteType: 1, type: 'up' };
        }
        if (voteType === -1) {
          return { voteType: -1, type: 'down' };
        }
        return null;
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.postVote(postId) });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.postById(String(postId)) });
    },
  });
};

/** @deprecated Use usePostVoteInteraction for upvote (1), downvote (-1), or unvote (null) */
export const useLikeInteraction = usePostVoteInteraction;

export const useBookmarkInteraction = (postId: string | number) => {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { suppressGlobalToast: true },
    mutationFn: async (bookmarked: boolean) => {
      const targetId = String(postId);
      try {
        if (bookmarked) {
          await bookmarksApi.create({ targetType: 'post', targetId });
        } else {
          await bookmarksApi.delete('post', targetId);
        }
      } catch (err) {
        console.warn(`Bookmark API call failed for post ${postId}`, err);
        throw err;
      }
      return bookmarked;
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['bookmarks'] });
      void queryClient.invalidateQueries({ queryKey: ['bookmarks', 'check', 'post', String(postId)] });
    },
  });
};

function patchPostPollInUnknownData(data: unknown, targetPostId: string, poll: PostPollDto): unknown {
  if (!data || typeof data !== 'object') return data;

  if (Array.isArray(data)) {
    let changed = false;
    const next = data.map((item) => {
      const patched = patchPostPollInUnknownData(item, targetPostId, poll);
      if (patched !== item) changed = true;
      return patched;
    });
    return changed ? next : data;
  }

  const record = data as Record<string, unknown>;

  if ('pages' in record && Array.isArray(record.pages)) {
    const nextPages = patchPostPollInUnknownData(record.pages, targetPostId, poll);
    return nextPages === record.pages ? data : { ...record, pages: nextPages };
  }

  if ('data' in record && Array.isArray(record.data)) {
    const nextData = patchPostPollInUnknownData(record.data, targetPostId, poll);
    return nextData === record.data ? data : { ...record, data: nextData };
  }

  if ('items' in record && Array.isArray(record.items)) {
    const nextItems = patchPostPollInUnknownData(record.items, targetPostId, poll);
    return nextItems === record.items ? data : { ...record, items: nextItems };
  }

  if ('target' in record && record.target && typeof record.target === 'object') {
    const nextTarget = patchPostPollInUnknownData(record.target, targetPostId, poll);
    return nextTarget === record.target ? data : { ...record, target: nextTarget };
  }

  if ('id' in record && String(record.id) === targetPostId && ('poll' in record || record.type === 'poll')) {
    return { ...record, poll };
  }

  return data;
}

export const useVotePollMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    meta: { suppressGlobalToast: true },
    mutationFn: async ({ postId, optionIds }: { postId: string | number; optionIds: string[] }) => {
      return postsApi.votePoll(postId, optionIds);
    },
    onSuccess: (updatedPoll, { postId }) => {
      const pid = String(postId);
      queryClient.setQueryData(QUERY_KEYS.postById(pid), (old: unknown) =>
        patchPostPollInUnknownData(old, pid, updatedPoll)
      );
      queryClient.setQueriesData({ queryKey: ['posts'] }, (old: unknown) =>
        patchPostPollInUnknownData(old, pid, updatedPoll)
      );
      queryClient.setQueriesData({ queryKey: ['bookmarks'] }, (old: unknown) =>
        patchPostPollInUnknownData(old, pid, updatedPoll)
      );
    },
  });
};
