import { type NotificationItem, type NotificationType } from '../types';
import { translate } from '@/shared/hooks/useTranslate';
import { formatTimeAgo } from '@/shared/utils/formatTimeAgo';

export interface BackendNotificationDto {
  id: string;
  type: string;
  entityType: string;
  entityId?: string | null;
  groupKey?: string | null;
  title?: string | null;
  content?: string | null;
  data?: Record<string, unknown>;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
  actor?: {
    id: string;
    username: string;
    name: string;
    avatarUrl?: string | null;
  } | null;
}

export function mapBackendNotificationToItem(
  dto: BackendNotificationDto,
  currentUserId?: string,
): NotificationItem {
  const actorName = dto.actor?.name || dto.actor?.username || translate('notification.defaultActor');
  const data = dto.data || {};
  const str = (v: unknown, fallback = ''): string =>
    typeof v === 'string' && v.length > 0
      ? v
      : typeof v === 'number'
        ? String(v)
        : fallback;
  let title = dto.title || undefined;
  let message = dto.content || '';
  let link: string;
  let type: NotificationType;

  switch (dto.type) {
    case 'POST_COMMENT':
      type = 'comment';
      title = title || translate('notification.types.postCommentTitle');
      message =
        message ||
        translate('notification.types.postCommentMsg', {
          actor: actorName,
          snippet: str(data.snippet),
        });
      link = str(data.postId) ? `/post/${str(data.postId)}` : '/';
      break;
    case 'COMMENT_REPLY':
      type = 'reply';
      title = title || translate('notification.types.commentReplyTitle');
      message =
        message ||
        translate('notification.types.commentReplyMsg', {
          actor: actorName,
          snippet: str(data.snippet),
        });
      link = str(data.postId) ? `/post/${str(data.postId)}` : '/';
      break;
    case 'USER_MENTION': {
      type = 'mention';
      const isPostMention = dto.entityType === 'POST' || data.source === 'post';
      title = title || translate('notification.types.mentionTitle');
      const snippet = str(data.snippet);
      const snippetSuffix = snippet ? `: "${snippet}"` : '';
      message =
        message ||
        translate(
          isPostMention
            ? 'notification.types.mentionPostMsg'
            : 'notification.types.mentionCommentMsg',
          { actor: actorName, snippet: snippetSuffix },
        );
      link = str(data.postId) ? `/post/${str(data.postId)}` : '/';
      break;
    }
    case 'FRIEND_REQUEST':
      type = 'community';
      title = title || translate('notification.types.friendRequestTitle');
      message =
        message ||
        translate('notification.types.friendRequestMsg', { actor: actorName });
      link = dto.actor?.username ? `/profile/${dto.actor.username}` : '/';
      break;
    case 'FRIEND_ACCEPT':
      type = 'community';
      title = title || translate('notification.types.friendAcceptTitle');
      message =
        message ||
        translate('notification.types.friendAcceptMsg', { actor: actorName });
      link = dto.actor?.username ? `/profile/${dto.actor.username}` : '/';
      break;
    case 'GUESTBOOK_NEW':
      type = 'community';
      title = title || translate('notification.types.guestbookTitle');
      message =
        message ||
        translate('notification.types.guestbookMsg', {
          actor: actorName,
          snippet: str(data.snippet),
        });
      link = '/profile/me';
      break;
    case 'COMMUNITY_JOIN_REQUEST':
      type = 'community';
      title = title || translate('notification.types.communityJoinTitle');
      message =
        message ||
        translate('notification.types.communityJoinMsg', {
          actor: actorName,
          community: str(
            data.communityName,
            translate('notification.defaultCommunityOwn'),
          ),
        });
      link = str(data.communityId)
        ? `/community/${str(data.communityId)}`
        : '/community';
      break;
    case 'COMMUNITY_ROLE_CHANGED':
      type = 'community';
      title = title || translate('notification.types.communityRoleTitle');
      message =
        message ||
        translate('notification.types.communityRoleMsg', {
          community: str(
            data.communityName,
            translate('notification.defaultCommunity'),
          ),
          role: str(data.newRole),
        });
      link = str(data.communityId)
        ? `/community/${str(data.communityId)}`
        : '/community';
      break;
    case 'POST_LIKE':
    case 'POST_VOTE_MILESTONE':
      type = 'like';
      title = title || translate('notification.types.postLikeTitle');
      message =
        message ||
        translate('notification.types.postLikeMsg', { actor: actorName });
      link = dto.entityId || str(data.postId)
        ? `/post/${dto.entityId || str(data.postId)}`
        : '/';
      break;
    case 'SYSTEM_ANNOUNCEMENT':
    default:
      type = 'system';
      title = title || translate('notification.types.systemTitle');
      message =
        message || dto.content || translate('notification.types.systemDefaultMsg');
      link = str(data.link, '/');
      break;
  }

  return {
    id: dto.id,
    userId: currentUserId || 'user-current',
    type,
    referenceId: dto.entityId || dto.id,
    title,
    message,
    isRead: dto.isRead,
    createdAt: dto.createdAt,
    timestamp: dto.createdAt ? formatTimeAgo(dto.createdAt, translate) : '',
    avatarUrl: dto.actor?.avatarUrl || undefined,
    link,
  };
}
