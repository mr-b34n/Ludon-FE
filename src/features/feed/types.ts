import { type PostData, type PostType } from "@/features/post";
import type { CreatePostPollDto } from "@/shared/api/types/post.types";
import { type EditableAttachment } from "@/features/post/helpers/postAttachments";

export type PostPrivacy = "public" | "friends" | "private";

export interface CreatePostPayload {
    type?: PostType;
    title?: string;
    content: string;
    linkUrl?: string;
    poll?: CreatePostPollDto;
    attachments: EditableAttachment[];
    privacy: PostPrivacy;
    tags: string[];
    allowComments: boolean;
    pinned: boolean;
    isSpoiler: boolean;
    isNsfw?: boolean;
    communityId?: string | number;
    gameTag?: string;
}

export type PostDataWithSettings = PostData & {
    pinned?: boolean;
    allowComments?: boolean;
    communityId?: string | number;
};
