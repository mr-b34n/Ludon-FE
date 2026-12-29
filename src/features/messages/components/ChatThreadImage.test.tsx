import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ConversationDto, DirectMessageDto } from "@/shared/api/types";
import { ChatThread } from "./ChatThread";
import { ConversationSidebar } from "./ConversationSidebar";

const sampleConv: ConversationDto = {
    id: "conv-1",
    lastMessageAt: "2026-12-24T05:00:00.000Z",
    createdAt: "2026-12-24T04:00:00.000Z",
    peer: {
        id: "user-2",
        username: "teammate",
        name: "Teammate",
        avatarUrl: null,
    },
    isOnline: true,
    unreadCount: 0,
    lastMessage: {
        id: "msg-1",
        conversationId: "conv-1",
        senderId: "user-2",
        recipientId: "user-1",
        content: "",
        messageType: "image",
        imageUrl: "https://media.ludon.games/direct-messages/user-2/screen.webp",
        createdAt: "2026-12-24T05:00:00.000Z",
    },
};

describe("Direct message image attachments", () => {
    it("shows photo preview label in ConversationSidebar for image-only messages", () => {
        const html = renderToStaticMarkup(
            <ConversationSidebar
                conversations={[sampleConv]}
                filteredConversations={[sampleConv]}
                loadingConvs={false}
                selectedConvId="conv-1"
                currentUserId="user-1"
                onlineUserIds={{ "user-2": true }}
                typingByConversation={{}}
                totalUnread={0}
                filter="all"
                onFilterChange={vi.fn()}
                userQuery=""
                onUserQueryChange={vi.fn()}
                searchResults={[]}
                searchingUsers={false}
                hasSearchedUsers={false}
                searchUsersError={null}
                onSelectConversation={vi.fn()}
                onStartChatWithUserId={vi.fn()}
            />
        );

        expect(html).toContain("Sent a photo");
    });

    it("renders attached image message, optional caption, and image picker in ChatThread", () => {
        const msgs: DirectMessageDto[] = [
            {
                id: "msg-img-1",
                conversationId: "conv-1",
                senderId: "user-2",
                recipientId: "user-1",
                content: "Nice clutch!",
                messageType: "image",
                imageUrl: "https://media.ludon.games/direct-messages/user-2/clutch.webp",
                createdAt: "2026-12-24T05:00:00.000Z",
            },
        ];

        const html = renderToStaticMarkup(
            <ChatThread
                selectedConv={sampleConv}
                isPeerOnline={true}
                isPeerTyping={false}
                isPeerBlocked={false}
                currentUserId="user-1"
                messages={msgs}
                loadingMsgs={false}
                hasMoreMessages={false}
                loadingOlder={false}
                draft=""
                sending={false}
                errorMsg={null}
                isDossierOpen={false}
                quickFriends={[]}
                myOpenSquads={[]}
                joiningSquadId={null}
                onBack={vi.fn()}
                onToggleDossier={vi.fn()}
                onOpenProfile={vi.fn()}
                onOpenSquad={vi.fn()}
                onLoadOlder={vi.fn()}
                onDraftChange={vi.fn()}
                onSend={vi.fn()}
                onSelectImage={vi.fn()}
                onClearImage={vi.fn()}
                onSendSquadInvite={vi.fn()}
                onJoinSquad={vi.fn()}
                onStartChatWithUserId={vi.fn()}
            />
        );

        expect(html).toContain("https://media.ludon.games/direct-messages/user-2/clutch.webp");
        expect(html).toContain("Nice clutch!");
        expect(html).toContain('aria-label="Attach image"');
    });
});
