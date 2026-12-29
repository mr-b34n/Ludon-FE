export interface CommentData {
    id: string | number;
    postId?: string;
    authorId?: string;
    author: string;
    authorUsername?: string;
    authorAvatar: string;
    authorBio?: string;
    authorStatus?: string;
    authorRankLevel?: number;
    authorDttBalance?: number;
    isShielded?: boolean;
    content: string;
    timeAgo: string;
    createdAt?: string;
    updatedAt?: string;
    deletedAt?: string | null;
    score?: number;
    upvotes?: number;
    downvotes?: number;
    likes: number;
    depth?: number;
    parentId?: string | null;
    image?: string;
    replies?: CommentData[];
    replyCount?: number;
    pinned?: boolean;
    userVote?: number | null;
}

export interface CommentPatch {
    content?: string;
    deleted?: boolean;
    tombstoned?: boolean;
    addedReplies?: CommentData[];
}

export type CommentPatchMap = Record<string, CommentPatch>;

export interface CommentSectionProps {
    postId: string;
    allowComments?: boolean;
}

export interface CommentItemProps {
    postId: string | number;
    comment: CommentData;
    isLoggedIn: boolean;
    isCommentsAllowed?: boolean;
    sortBy?: "top" | "newest";
    depth?: number;
    commentPatches?: CommentPatchMap;
    onAddReply: (parentId: string | number, text: string, image?: string) => Promise<void> | void;
    onDeleteComment?: (commentId: string | number, hasReplies?: boolean) => Promise<void> | void;
    onEditComment?: (commentId: string | number, newContent: string) => Promise<void> | void;
    onTogglePinComment?: (commentId: string | number) => void;
}
