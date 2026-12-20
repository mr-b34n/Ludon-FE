# Ludon Frontend — Tài Liệu Kỹ Thuật (Dev & AI Handbook)

Tài liệu kỹ thuật chính thức của repository **Ludon Frontend** (`IndieG` — `/frontend`). Được biên soạn trực tiếp từ mã nguồn thực tế nhằm giúp kỹ sư và AI coding agent nắm rõ kiến trúc, quy ước, luồng dữ liệu, giới hạn thư viện và cách tránh sai sót khi mở rộng hệ thống.

> **Lưu ý quan trọng cho AI Agent & Dev mới:**
> Một số tệp quy tắc cũ trong repo (`AGENTS.md`, `GEMINI.md`, `.ag_workflow/CONSTITUTION.md`, `components.json`) vẫn còn ghi nhận thông tin đã lỗi thời. **Tài liệu này là nguồn chuẩn thực tế (Source of Truth):**
> - **Icon:** Chỉ dùng **`@phosphor-icons/react`** (thông qua `AppIcon` + plugin `phosphorSolidPlugin`) và custom SVG trong `BrandIcons.tsx`. **KHÔNG có** `lucide-react` hay `@fortawesome/react-fontawesome`.
> - **UI Primitives:** Tự xây dựng bằng Tailwind CSS v4 + `class-variance-authority` trong `src/shared/components/ui/`. **KHÔNG có** `@radix-ui/*`.
> - **Validation / Markdown / Sanitizer:** **KHÔNG có** `zod`, `react-markdown` hay `dompurify`. Mọi thứ đều viết gọn nhẹ không phụ thuộc ngoài (`env.ts`, `MarkdownContent`, `sanitizeHtml.ts`).

---

## Mục Lục

1. [Tech Stack & Cấu Hình Build](#1-tech-stack--cấu-hình-build)
2. [Cấu Trúc Thư Mục & Kiến Trúc Feature-Sliced](#2-cấu-trúc-thư-mục--kiến-trúc-feature-sliced)
3. [Hệ Thống Routing & Layout Shell](#3-hệ-thống-routing--layout-shell)
4. [HTTP Client, Xác Thực & Vòng Đời Token](#4-http-client-xác-thực--vòng-đời-token)
5. [Quản Lý State (TanStack Query & Zustand)](#5-quản-lý-state-tanstack-query--zustand)
6. [Kiến Trúc Thời Gian Thực (Socket.IO)](#6-kiến-trúc-thời-gian-thực-socketio)
7. [Quy Trình Upload Media Trực Tiếp Lên Cloudflare R2](#7-quy-trình-upload-media-trực-tiếp-lên-cloudflare-r2)
8. [Design System, Styling, Typography & i18n](#8-design-system-styling-typography--i18n)
9. [Overlays, Hotkeys, Drafts & Feature Flags](#9-overlays-hotkeys-drafts--feature-flags)
10. [Bản Đồ 14 Feature Modules](#10-bản-đồ-14-feature-modules)
11. [Biến Môi Trường, Scripts, Testing & Deployment](#11-biến-môi-trường-scripts-testing--deployment)
12. [Quy Tắc Bắt Buộc & Cạm Bẫy Cần Tránh (Dev & AI Checklist)](#12-quy-tắc-bắt-buộc--cạm-bẫy-cần-tránh-dev--ai-checklist)

---

## 1. Tech Stack & Cấu Hình Build

### Dependencies thực tế (`package.json`)
| Nhóm | Thư viện & phiên bản | Ghi chú sử dụng |
| :--- | :--- | :--- |
| **Core** | `react` `^19.2.6`, `react-dom` `^19.2.6`, `typescript` `^6.0.3` | Pure functional components, strict TypeScript |
| **Bundler** | `vite` `^8.0.12` (Rolldown), `@vitejs/plugin-react` `^6.0.1` | Chạy cổng `3000`, `strictPort: true` |
| **Routing** | `@tanstack/react-router` `^1.170.16`, `@tanstack/router-plugin` `^1.168.18` | File-based routing, `autoCodeSplitting: true`, sinh `src/routeTree.gen.ts` |
| **Server State** | `@tanstack/react-query` `^5.101.4` | Cache tập trung + infinite queries (`maxPages: 12`) |
| **Client State** | `zustand` `^5.0.14` | Atomic selectors, không đặt dữ liệu server vào Zustand trừ state đồng bộ nhanh |
| **Styling** | `tailwindcss` `^4.3.1`, `@tailwindcss/vite` `^4.3.1`, `class-variance-authority`, `clsx`, `tailwind-merge` | Design tokens tại `src/App.css`, helper `cn()` tại `@/shared/utils/cn` |
| **Icons** | `@phosphor-icons/react` `^2.1.10` | Mặc định `IconContext = { weight: 'fill' }`, tối ưu bằng `phosphorSolidPlugin` |
| **Fonts** | `@fontsource/inter`, `@fontsource/plus-jakarta-sans` (eager); `cinzel`, `jetbrains-mono`, `merriweather`, `press-start-2p`, `unifrakturmaguntia` (lazy) | Font chính nạp tại `src/main.tsx`, font bio nạp lười tại `src/features/profile/bio/fonts.ts` |
| **Realtime** | `socket.io-client` `^4.8.4` | Dynamic `import('socket.io-client')` chỉ khi người dùng đã đăng nhập |
| **Testing & Lint** | `vitest` `^5.1.0`, `@playwright/test` `^1.64.1`, `eslint` `^10.3.0` | 34 unit test files trong `src/`, 14 E2E specs trong `tests/e2e/specs/` |

### Chi tiết `vite.config.ts` & Custom Vite Plugins
- **Path Aliases:** `@` → `src`, `@/features` → `src/features`, `@/shared` → `src/shared`, `@/app` → `src/app`.
- **Dev Proxy (mặc định `VITE_BACKEND_TARGET || http://localhost:3636`):**
  - `/api` → bỏ tiền tố `/api`, rewrite `Set-Cookie` path (`/auth`, `*`) về `/`.
  - `/auth/refresh` → proxy trực tiếp, rewrite cookie path về `/`.
  - `/socket.io` → WebSocket proxy (`ws: true`).
- **`vite/plugins/phosphor-solid.ts`:** plugin `enforce: "pre"` can thiệp vào `@phosphor-icons/react/dist/defs/<Icon>.es.js` (cả lúc build lẫn `optimizeDeps.rolldownOptions.plugins`), cắt bỏ các weight không dùng (~80% dung lượng icon):
  - 50 icon nét (`BOLD_PREFERRED_ICONS` như `X`, `Plus`, `Check`, `MagnifyingGlass`, `Arrow*`) giữ weight `bold`.
  - 6 icon đa trạng thái (`MULTI_WEIGHT_ICONS`: `BookmarkSimple`, `CaretDown`, `CaretUp`, `DiscordLogo`, `GameController`, `SidebarSimple`) giữ 2 weight.
  - Các icon còn lại giữ `fill` (alias cho `fill`/`bold`/`regular`).
  - Nhúng SHA-256 hash vào tên plugin để tự bust cache `optimizeDeps` khi luật đổi.
- **`vite/plugins/mock-api.ts`:** chỉ kích hoạt khi `VITE_MOCK_API=true` (middleware in-memory cho `/api/search`, `/api/notifications`, `/api/reports`, `/api/admin/*`).
- **Manual Chunks (`build.rollupOptions.output.manualChunks`):** tách riêng `vendor-react`, `vendor-router`, `vendor-query`, `vendor-socket`, `vendor-icons`, `vendor`.
- **Recover sau Deploy (`src/main.tsx`):** lắng nghe `vite:preloadError` và tự gọi `window.location.reload()` khi chunk hash cũ không còn trên CDN.

---

## 2. Cấu Trúc Thư Mục & Kiến Trúc Feature-Sliced

```text
frontend/
├── docs/TECHNICAL.md             # Tài liệu kỹ thuật này
├── vite/plugins/                 # phosphor-solid.ts, mock-api.ts
├── public/                       # favicon, og-image, avatar_default.png, logo/
├── tests/e2e/                    # Playwright E2E & multi-agent simulation specs
└── src/
    ├── main.tsx                  # Entry: nạp Inter/Jakarta, parse env, vite:preloadError
    ├── App.tsx                   # GlobalErrorBoundary → IconContext → QueryClient → Router
    ├── App.css                   # Tailwind v4 @theme, Light/Dark CSS vars, animations
    ├── routeTree.gen.ts          # AUTO-GENERATED bởi TanStack Router — KHÔNG sửa tay
    ├── routes/                   # File-based routing (27 files, dùng .lazy.tsx cho trang nặng)
    ├── features/                 # 14 feature modules độc lập
    │   ├── admin/
    │   ├── auth/
    │   ├── bookmark/
    │   ├── community/
    │   ├── feed/
    │   ├── game/
    │   ├── messages/
    │   ├── notification/
    │   ├── post/
    │   ├── profile/
    │   ├── report/
    │   ├── search/
    │   ├── settings/
    │   └── squad/
    └── shared/
        ├── api/                  # client.ts, extractors.ts, endpoints/*, queries/*, types/*
        ├── components/           # Layout shell (Header, LeftBar, RightBar) + ui/* primitives
        ├── config/               # env.ts, featureFlags.ts
        ├── hooks/                # useTranslate, useHotkeys, useGlobalShortcuts, useDocumentTitle...
        ├── lib/                  # queryClient.ts
        ├── locales/              # en.ts (eager), vi.ts (lazy) + 10 file theo domain mỗi ngôn ngữ
        ├── services/             # upload-service.ts (Cloudflare R2)
        ├── store/                # 6 Zustand stores dùng chung
        └── utils/                # cn, image-processor, overlayManager, sanitizeHtml, formatTimeAgo
```

### Nguyên tắc ranh giới module
- `shared/` **không phụ thuộc ngược** vào component nội bộ của `features/` (trừ shell layout nhập trực tiếp entry công khai của feature khi cần gắn vào Header/Sidebars).
- Mỗi `features/<name>/` gom `api`, `components`, `hooks`, `store`, `types`, `utils` và export công khai qua `index.ts`.
- Mọi lời gọi HTTP đi qua các object API tập trung trong `src/shared/api/endpoints/` (20 API modules) thay vì gọi `fetch` trực tiếp rải rác.

---

## 3. Hệ Thống Routing & Layout Shell

Tất cả route khai báo tại `src/routes/`. Khi thêm/đổi tên file route, TanStack Router Vite plugin tự cập nhật `src/routeTree.gen.ts` (hoặc chạy `pnpm tsr:generate`).

| URL Path | Route File | Layout / Chế độ hiển thị | Guard & Search Params |
| :--- | :--- | :--- | :--- |
| `/auth` | `auth.tsx` + `auth.lazy.tsx` | Standalone (không dùng `_layout`) | `beforeLoad`: redirect `/` nếu đã có `user`; đọc `redirect`, `expired` |
| `/reset-password` | `reset-password.tsx` | Standalone | `validateSearch`: `{ token?: string }` |
| `/` | `_layout/index.tsx` | `_layout` (3 cột) | — |
| `/post/:postId` | `_layout/post/$postId(.lazy).tsx` | `_layout` (3 cột) | Đăng ký Escape overlay (`priority: 5`), lưu `returning_from_post_id` |
| `/community` | `_layout/community/index(.lazy).tsx` | `_layout` (3 cột) | — |
| `/community/:communityId` | `_layout/community/$communityId(.lazy).tsx` | `_layout` (`hideSidebars`, có Hub Sidebar riêng) | `validateSearch`: `{ nav?: string }` |
| `/game` | `_layout/game/index(.lazy).tsx` | `_layout` (3 cột) | — |
| `/game/:gameSlug` | `_layout/game/$gameSlug(.lazy).tsx` | `_layout` (`hideSidebars`) | `validateSearch`: `{ tab?: 'overview' \| 'updates' \| 'discussions' }` |
| `/squad` | `_layout/squad.tsx` | `_layout` (3 cột) | — |
| `/messages` | `_layout/messages.tsx` | `_layout` (`isFullBleed`, `hideSidebars`) | Đọc `userId?: string` |
| `/profile` | `_layout/profile/index.tsx` | Redirect | `beforeLoad`: redirect `/profile/me` |
| `/profile/:userId` | `_layout/profile/$userId(.lazy).tsx` | `_layout` (`hideSidebars`) | Hỗ trợ `me`, UUID, `@username`; key component theo `${currentUserId}_${userId}` |
| `/search` | `_layout/search(.lazy).tsx` | `_layout` (3 cột) | `validateSearch`: `{ q, tab, type, page, size (1..50) }` |
| `/settings` | `_layout/settings/index(.lazy).tsx` | `_layout` (`hideSidebars`) | Đọc `tab?: string` |
| `/admin` | `_layout/admin.tsx` | `_layout` (`hideSidebars`) | Kiểm tra `user?.role === 'admin'`; đọc `tab?: string` |
| `/verify-email` | `_layout/verify-email.tsx` | `_layout` (3 cột) | Đọc `token`, `mode` (`email-change` hoặc đăng ký) |

### Hành vi quan trọng của `_layout.tsx` (`MainLayout`)
- **Ẩn sidebar tự động (`hideSidebars`):** kích hoạt trên `/settings*`, `/messages*`, `/admin*`, `/profile*`, `/game/*`, `/community/*`.
- **Full-bleed mode:** bật trên `/messages*` để khung chat chiếm trọn chiều cao viewport.
- **Global Modals (lazy-loaded):** `CreatePostModal`, `ShortcutsCheatsheetModal`, `OnboardingModal`, `VerifyNoticeModal` và `BackendWakeBanner` (theo cờ env).
- **Khôi phục vị trí cuộn:** bộ nhớ LRU (`MAX_SCROLL_HISTORY = 30`) kết hợp `sessionStorage`.
- **Đồng bộ toàn cục khi đăng nhập:** tự đồng bộ danh sách cộng đồng đã tham gia và `user_settings` (theme, language, quickAccess, followedGames).

---

## 4. HTTP Client, Xác Thực & Vòng Đời Token

Trọng tâm tại `src/shared/api/client.ts` và `src/features/auth/store/useAuthStore.ts`.

### Kiến trúc `client.ts`
1. **Phân giải Base URL (`getApiBaseUrl`):**
   - Ưu tiên: (1) `localStorage.ludon_custom_api_url` / `indieg_custom_api_url` → (2) `VITE_API_BASE_URL` (tự chặn URL `localhost` nếu đang chạy trên domain production) → (3) `""` trên prod hoặc `"http://localhost:3636"` trên local.
   - `isApiEnabled()` trả `false` (ném `ApiError(503)`) nếu đang chạy trên domain remote mà không cấu hình remote API URL.
2. **Đính kèm Auth & Cookie:**
   - Gửi `Authorization: Bearer <token>` từ `localStorage` (`ludon_access_token`, hỗ trợ key legacy `indieg_access_token` / `access_token`).
   - Luôn gửi `credentials: "include"` để đính kèm HttpOnly cookie `refresh_token`.
3. **Chủ động làm mới token & Hàng đợi đồng thời (`performTokenRefresh`):**
   - Decode Base64URL payload của JWT để lấy `exp`; nếu còn dưới **30 giây**, chủ động refresh trước khi gửi request.
   - `useAuthStore` cũng đặt lịch refresh trước hạn **60 giây** và kiểm tra lại mỗi khi sự kiện `visibilitychange` xảy ra.
   - Dùng biến singleton `refreshPromise` ở cấp module để **gộp toàn bộ request cần refresh đồng thời vào 1 lời gọi `POST /auth/refresh` duy nhất**.
   - Gửi refresh token qua cả HttpOnly cookie, header `x-refresh-token` và body JSON (có fallback `/auth/refresh`). Thành công sẽ phát custom event `ludon:token-refreshed`.
4. **Thử lại khi 401 & Dọn phiên sạch sẽ (`handleSessionExpired`):**
   - Khi nhận `401` (trừ endpoint auth/refresh và request đã gắn `_retry: true`), thực hiện 1 lượt refresh + gửi lại request.
   - Nếu thất bại, xóa toàn bộ key user-scoped trong `localStorage`, gọi `queryClient.clear()`, đặt `sessionStorage.ludon_session_expired = "1"`, phát `ludon:session-expired` & `ludon:auth-cleared`, rồi chuyển về `/auth?expired=1&redirect=...`.
5. **Khử trùng lặp GET/HEAD (`inFlightGetRequests`):**
   - `Map<string, Promise<unknown>>` với khóa `${method}:${url}:${token}` ngăn nhiều component gọi trùng cùng một endpoint GET tại cùng thời điểm.
6. **Cold-start Tracker:**
   - Request kéo dài quá **3500ms** phát `ludon:backend-waking` (và `ludon:backend-ready` khi hoàn tất) để phục vụ `BackendWakeBanner`.
7. **Chuẩn hóa phản hồi & phân trang (`extractors.ts`):**
   - `sanitizePaginationParams` giới hạn `limit <= 50`.
   - Chuẩn hóa envelope lỗi NestJS (`message` string hoặc array) thành `ApiError(message, status, data)`.

---

## 5. Quản Lý State (TanStack Query & Zustand)

### Cấu hình `QueryClient` (`src/shared/lib/queryClient.ts`)
- **`staleTime`:** `180_000ms` (3 phút).
- **`gcTime`:** `480_000ms` (8 phút).
- **`refetchOnWindowFocus`:** `false` (tránh gọi lại API dồn dập khi đổi tab).
- **`retry`:** **không bao giờ retry** lỗi `4xx` (`400–499`) hoặc `503`; tối đa **1 lần** với lỗi mạng/`5xx`.
- **`MutationCache.onError`:** tự động hiện `toast.error(...)` cho mọi mutation lỗi trừ khi truyền `meta: { suppressGlobalToast: true }`.
- **Giới hạn bộ nhớ Feed:** `useInfinitePostsQuery` đặt `maxPages: 12` (`limit: 15`) để tránh phình RAM/DOM khi cuộn sâu.
- **Query Keys tập trung:** toàn bộ key định nghĩa trong `src/shared/api/queries/queryKeys.ts` (`QUERY_KEYS.*`), re-export qua `src/shared/api/useQueries.ts`.

### Bản đồ Zustand Stores
| Store | Vị trí | Trách nhiệm |
| :--- | :--- | :--- |
| `useAuthStore` | `features/auth/store/` | `user`, `token`, `isLoading`, khởi tạo phiên, timer refresh, đăng xuất & dọn cache |
| `useThemeStore` | `shared/store/` | `theme` (`light`/`dark`), `mode` (`auto`/`light`/`dark`), `language` (`en`/`vi`), đồng bộ DOM & `localStorage` |
| `useToastStore` | `shared/store/` | Hàng đợi toast + helper imperative `toast.success/error/info/warning` |
| `useSidebarStore` | `shared/store/` | Trạng thái drawer mobile trái/phải (loại trừ lẫn nhau) |
| `useShortcutsStore` | `shared/store/` | Mở/đóng bảng phím tắt & hiển thị chuỗi `G + <key>` |
| `useTitleStore` | `shared/store/` | Ghi đè tiêu đề trang cho `useSyncDocumentTitle` |
| `usePageTransitionStore` | `shared/store/` | Màn chuyển trang mượt giữa các route đặc biệt |
| `useCreatePostModalStore` | `features/feed/store/` | Trạng thái mở modal tạo bài viết + community mặc định |
| `usePostsStore` / `useFeedNavigationStore` | `features/post/store/` | Optimistic local posts/patches & non-reactive `actionsRegistry` Map cho phím tắt `J/K/A/Z/P/B` |
| `useCommunitiesStore` | `features/community/store/` | Tập `joinedCommunityIds` & `pendingCommunityIds` với optimistic toggle + khử trùng lặp in-flight |
| `useGameStore` | `features/game/store/` | `followedSlugs`, `quickAccessSlugs` (tối đa 4) với hàng đợi đồng bộ tuần tự + rollback |
| `useBookmarksStore` | `features/bookmark/store/` | Tập `postId` đã lưu, tự reset khi nhận `ludon:auth-cleared` |
| `useNotificationStore` | `features/notification/store/` | Danh sách thông báo, `unreadCount`, đồng bộ real-time |
| `useMessagesStore` | `features/messages/store/` | `onlineUserIds`, `typingByConversation` (tự hết hạn 5s), `unreadCount`, `activeConversationId`, `reconnectTick` |

> **Quy ước dọn phiên:** Mọi store chứa dữ liệu gắn với tài khoản phải lắng nghe sự kiện `window` `ludon:auth-cleared` để reset state sạch sẽ khi đổi tài khoản hoặc hết phiên.

---

## 6. Kiến Trúc Thời Gian Thực (Socket.IO)

Toàn bộ kết nối WebSocket dùng chung **1 kết nối Socket.IO duy nhất** trên namespace **`/notifications`**, được quản lý tại `src/features/notification/hooks/useNotificationSocket.ts` (gắn trên `Header.tsx`).

### Vòng đời kết nối
- Chỉ lazy-import `socket.io-client` khi `user?.id` tồn tại.
- Xác thực qua `handshake.auth.token` (Bearer JWT); tự cập nhật auth token khi nghe sự kiện `ludon:token-refreshed`.
- Tự kết nối lại vô hạn với backoff `2s → 10s`.
- Gửi `presence:heartbeat` mỗi **45 giây** (TTL server là 90 giây).

### Bảng sự kiện Client ↔ Server
| Hướng | Tên sự kiện | Nơi xử lý trên FE |
| :--- | :--- | :--- |
| **Client → Server** | `presence:heartbeat` | `useNotificationSocket` (mỗi 45s) |
| **Client → Server** | `dm:typing` | `emitDmTyping()` trong `ChatThread` |
| **Client → Server** | `squad:subscribe` / `squad:unsubscribe` | `useSquadRealtime` khi vào/rời `/squad` |
| **Server → Client** | `notification:new`, `notification:read`, `notification:read_all` | `useNotificationStore` + cập nhật tiêu đề tab `(N)` |
| **Server → Client** | `presence:update` | `useMessagesStore` (`onlineUserIds`) → `RightBar` & `MessagesPage` |
| **Server → Client** | `dm:new`, `dm:typing`, `dm:read` | `useMessagesStore` + cập nhật cache hội thoại / khung chat |
| **Server → Client** | `squad:patched`, `squad:access_flags`, `squad:access_updated`, `squad:list_changed` | `useSquadRealtime` vá trực tiếp (in-place patch) TanStack Query cache của Browse & My Squads |

---

## 7. Quy Trình Upload Media Trực Tiếp Lên Cloudflare R2

Triển khai tại `src/shared/services/upload-service.ts` và `src/shared/utils/image-processor.ts`. Backend **không nhận file nhị phân trực tiếp**; toàn bộ ảnh được xử lý phía trình duyệt và PUT thẳng lên R2:

1. **Xin Presigned URL:** `POST /storage/presigned-url` với `{ type, originalSize, originalMimeType, postId? }`.
2. **Tiền xử lý & Nén Canvas (`processImagePipeline`):**
   - Kiểm tra MIME (`image/jpeg`, `image/png`, `image/webp`) và giới hạn dung lượng (`avatar`/`comment`/`community-logo`: 5MB; `cover`/`community-cover`: 10MB; `post`: 15MB).
   - Decode ảnh thật để chặn file lỗi/giả đuôi và chặn ảnh vượt quá `20,000px`.
   - Resize/crop và xuất định dạng **WebP**:
     - `avatar` / `community-logo`: cắt vuông `256×256` (Q85).
     - `cover` / `community-cover`: chiều ngang tối đa `1920px`, không phóng to (Q85).
     - `post`: tối đa `1600×1600` (Q80).
     - `comment`: tối đa `1200×1200` (Q80).
3. **Upload trực tiếp lên R2:** `PUT <presignedUrl>` với `Content-Type: image/webp`.
4. **Xác nhận & Trả URL công khai:**
   - Với `avatar`/`cover`: gọi `PATCH /profiles/me` kèm query `?v=<timestamp>` tránh cache cũ.
   - Với `post`/`comment`/`community-*`: ghép URL public theo `VITE_R2_PUBLIC_URL` (hoặc origin dự phòng).

Khi người dùng cần cắt ảnh thủ công (Avatar, Cover, Logo/Cover cộng đồng), đi qua `ImageCropperModal` (drag-to-pan, zoom 1x–3x, tùy chỉnh `aspectRatio` & `outputWidth`) trước khi đẩy vào `uploadImageToR2`.

---

## 8. Design System, Styling, Typography & i18n

### Design Tokens (`src/App.css` — Tailwind CSS v4)
- **Zero-FOUC Theme Boot (`index.html`):** script đồng bộ trong `<head>` đọc `localStorage.theme_mode` (mặc định `auto` theo `prefers-color-scheme`) và gán `.dark`/`.light`, `data-theme`, `colorScheme`, `<meta name="theme-color">` trước khi React mount.
- **Biến ngữ nghĩa bắt buộc dùng (KHÔNG hardcode màu hex):**
  - Surface: `bg-bg`, `bg-surface`, `bg-surface-inner`, `border-border`
  - Text: `text-text`, `text-text-muted`, `text-text-faint`, `text-text-disabled` *(lưu ý: KHÔNG có token `text-text-subtle`)*
  - Brand & Semantic: `bg-primary` (`#1688E8` dark / `#0B6BCB` light), `accent`, `success`, `gold`, `purple`, `cyan`, `like`.
- **Hiệu năng cuộn dài:** thẻ bài viết trên Feed (`src/features/post/components/Post.tsx`) dùng `[content-visibility:auto] [contain-intrinsic-size:auto_360px]` khi không ở chế độ chi tiết hoặc đang mở menu.
- **Khả năng truy cập:** hỗ trợ `@media (prefers-reduced-motion: reduce)`, `touch-action: manipulation`, `text-wrap: balance` trên tiêu đề.

### Icon & Typography
- Dùng `AppIcon` (`src/shared/components/ui/Icon.tsx`) kết hợp icon từ `@phosphor-icons/react` (tự xử lý weight chuẩn theo `phosphorSolidPlugin`) và `BrandIcons.tsx` cho logo thương hiệu (Discord, Steam, Facebook...).
- Font chính: `Inter` (body) & `Plus Jakarta Sans` (headings). 5 font trang trí cho Bio (`cinzel`, `jetbrains-mono`, `merriweather`, `press-start-2p`, `unifrakturmaguntia`) chỉ được nạp lười khi hiển thị Rich Bio.

### Markdown, Rich Text & Bảo Mật HTML
- `RichTextEditor` (`src/shared/components/ui/RichTextEditor.tsx`): trình soạn ContentEditable lưu dữ liệu dạng Markdown chuẩn kèm `MentionSuggestionsPopover`.
- `MarkdownContent`: bộ phân tích Markdown block + inline tự viết (không phụ thuộc ngoài).
- `sanitizeHtml.ts`: dùng `DOMParser` với allowlist thẻ/thuộc tính nghiêm ngặt, chặn triệt để `javascript:`, `vbscript:`, `data:` và chuỗi ẩn ký tự điều khiển (có fallback khi chạy môi trường Node/Vitest).

### Đa ngôn ngữ (`src/shared/hooks/useTranslate.ts` & `src/shared/locales/`)
- **Tiếng Anh (`en`)** là mặc định và đóng gói sẵn (eager); **Tiếng Việt (`vi`)** tách chunk và nạp lười (`import('../locales/vi')`) khi người dùng chuyển ngôn ngữ.
- Chia theo **10 module từ điển**: `common`, `auth`, `feed`, `community`, `game`, `profile`, `settings`, `admin`, `squad`, `messages`.
- Hỗ trợ `useTranslation()` trong React và `translate()` ngoài React, nội suy `{{param}}` / `{param}` và fallback về `en`.

---

## 9. Overlays, Hotkeys, Drafts & Feature Flags

- **Overlay Stack LIFO (`src/shared/utils/overlayManager.ts`):** mọi modal/lightbox/drawer đăng ký qua `useRegisterOverlay(id, onClose, priority)` để phím `Escape` luôn đóng đúng lớp ưu tiên cao nhất (ví dụ `Lightbox` priority `150`, `PostDetail` back priority `5`).
- **Hotkeys (`useHotkeys.ts`, `useGlobalShortcuts.ts`):** hỗ trợ tổ hợp `Mod` (Mac/Win), chuỗi 2 phím (`G + ...`, timeout 600ms), tự bỏ qua khi đang gõ trong input/textarea/contenteditable hoặc đang gõ bộ gõ tiếng Việt IME (`isComposing || keyCode === 229`).
- **Draft Storage (`src/features/post/helpers/draftStorage.ts`):** lưu nháp trong `localStorage` theo `userId` (`draft_post_<uid>`, `draft_comment_<uid>_<pid>`, `draft_reply_<uid>_<pid>_<cid>`), debounce 300ms, flush khi unmount, tự xóa sau **7 ngày**.
- **Feature Flags (`src/shared/config/featureFlags.ts`):**
  - Đang bật (`true`): `squadLfg`, `communities`, `directMessages`, `gameHub`.
  - Đang tắt (`false`, mã nguồn vẫn giữ): `profileBadges`, `profileGuestbook`, `profileGear`, `profileRichBio`, `communityEvents`, `communityMockLinks`, `rightBarEvents`.
  - Theo biến môi trường: `backendWakeBanner` (`VITE_ENABLE_WAKE_BANNER === 'true'`).

---

## 10. Bản Đồ 14 Feature Modules

| Module | Đường dẫn | Vai trò chính |
| :--- | :--- | :--- |
| `auth` | `src/features/auth/` | Đăng nhập/đăng ký, xác thực email, đổi/đặt lại mật khẩu, `OnboardingModal`, `VerifyNoticeModal`, `useAuthStore` |
| `feed` | `src/features/feed/` | Bảng tin vô hạn, xáo trộn theo điểm, `CreatePostBox`, `CreatePostModal`, `CommunityDrawerModal` |
| `post` | `src/features/post/` | Card bài viết, `PostDetail`, `EditPostModal`, vote optimistic, `CommentSection` đa cấp + ảnh R2, `draftStorage`, data layer `useVotePollMutation` |
| `community` | `src/features/community/` | Danh sách cộng đồng, `CommunityDetailPage` (20 hub components), quản trị & kiểm duyệt cộng đồng |
| `game` | `src/features/game/` | `GamesHubPage` (My Library & Discover), `GameDetail` (Overview/Updates/Discussions), `LibraryGameModal`, `useGameStore` |
| `squad` | `src/features/squad/` | Bảng tìm đội LFG, `SquadCreateModal` + preview, `SquadAccessPanel`, `useSquadRealtime` |
| `messages` | `src/features/messages/` | Nhắn tin 1-1 3 cột (`ConversationSidebar`, `ChatThread`, `PeerDossierPanel`), `SquadInviteCard`, `useMessagesStore` |
| `notification` | `src/features/notification/` | `NotificationDropdown`, `useNotificationSocket` (trục WS toàn app), `useNotificationStore` |
| `profile` | `src/features/profile/` | `UserProfile`, chỉnh sửa hồ sơ + check username + crop avatar/cover, bạn bè, các tab (cùng bio/gear/guestbook/badges ẩn theo flag) |
| `bookmark` | `src/features/bookmark/` | `useBookmarksStore` & `BookmarkList` trong trang hồ sơ |
| `search` | `src/features/search/` | `SearchResultsPage` & 4 section kết quả + hành động nhanh inline |
| `settings` | `src/features/settings/` | 6 tab cài đặt (General, Quick Access, Privacy, Notifications, Account & Security, Feedback) |
| `report` | `src/features/report/` | `ReportModal` dùng chung cho báo cáo `post`, `comment`, `user` |
| `admin` | `src/features/admin/` | `AdminDashboardPage` 5 phân hệ quản trị dành riêng cho `role === 'admin'` |

---

## 11. Biến Môi Trường, Scripts, Testing & Deployment

### Biến môi trường
| Biến | Bắt buộc | Mặc định | Mô tả |
| :--- | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Khuyên dùng | `/api` | URL gốc gọi Backend (`/api` khi chạy qua proxy Vite/Nginx; URL tuyệt đối khi deploy Vercel — production hiện tại: `https://api.ludon.games`) |
| `VITE_R2_PUBLIC_URL` | Có (nếu hiển thị media R2) | — | Domain công khai Cloudflare R2 CDN |
| `VITE_MOCK_API` | Không | `false` | Bật middleware mock trong Vite dev server |
| `VITE_BACKEND_TARGET` | Không (Dev/Docker) | `http://localhost:3636` | Đích proxy backend cho Vite dev server |
| `VITE_ENABLE_WAKE_BANNER` | Không | `false` | Bật banner thông báo khi Backend cold-start quá 3.5s |

### Scripts (`package.json`)
```bash
pnpm dev                # Vite dev server tại http://localhost:3000
pnpm build              # tsc -b && vite build (BẮT BUỘC kiểm tra trước khi hoàn thành task)
pnpm preview            # Xem trước bản build production
pnpm lint               # ESLint 10 flat config
pnpm test               # Vitest unit tests (34 test suites)
pnpm test:e2e           # Playwright E2E tests (tests/e2e/specs/)
pnpm test:e2e:ui        # Playwright UI runner
pnpm tsr:generate       # Tạo lại src/routeTree.gen.ts thủ công nếu cần
```

### Deployment & CI/CD
- **Vercel (production):** project FE deploy bản build tĩnh lên Vercel tại `https://ludon.games` (`www.ludon.games` redirect 308 về apex); `vercel.json` rewrite mọi đường dẫn `/(.*)` → `/index.html` phục vụ SPA. Bản build production dùng `VITE_API_BASE_URL=https://api.ludon.games` (gọi chéo tới backend Azure Container Apps qua Cloudflare) và `VITE_R2_PUBLIC_URL=https://media.ludon.games`.
- **Docker Production (`Dockerfile` + `nginx.conf`):** phương án self-host — multi-stage `node:22-slim` build → `nginx:alpine` lắng nghe cổng `3000`; cache `1y immutable` cho `/assets/`, `no-cache` cho `/index.html`; proxy `/api`, `= /auth/refresh`, `/socket.io/` sang `http://backend:3636`.
- **GitHub Actions (`frontend/.github/workflows/ci.yml`):** chạy `pnpm install --frozen-lockfile`, `lint` (non-blocking), `test`, `build` trên Node 22 + pnpm 10; push vào `main` gọi `VERCEL_DEPLOY_HOOK_URL` (hoặc dựa vào Vercel GitHub Integration).
- **Cold start:** backend production có thể scale-to-zero (Azure Container Apps); bật `VITE_ENABLE_WAKE_BANNER=true` khi build để hiển thị banner chờ nếu request vượt 3.5s.

---

## 12. Quy Tắc Bắt Buộc & Cạm Bẫy Cần Tránh (Dev & AI Checklist)

1. **KHÔNG sửa tay `src/routeTree.gen.ts`** — file do TanStack Router plugin tự sinh.
2. **KHÔNG cài thêm thư viện UI/Icon/Validation/Markdown** (`lucide-react`, `@radix-ui/*`, `zod`, `react-markdown`, `dompurify`) nếu chưa có yêu cầu rõ ràng; tái sử dụng `src/shared/components/ui/`, `AppIcon` (`@phosphor-icons/react`), `MarkdownContent`, `sanitizeHtml`.
3. **KHÔNG thêm icon Phosphor mới mà quên kiểm tra `vite/plugins/phosphor-solid.ts`** nếu icon đó cần nét `bold` hoặc nhiều weight (nếu không nằm trong `BOLD_PREFERRED_ICONS`/`MULTI_WEIGHT_ICONS`, plugin sẽ chỉ giữ weight `fill`).
4. **KHÔNG hardcode màu hex/RGB** trong component — dùng design token từ `src/App.css` (`bg-surface`, `bg-surface-inner`, `text-text`, `text-text-muted`, `border-border`, `bg-primary`).
5. **KHÔNG gọi `fetch` trực tiếp** — luôn đi qua `apiClient` trong `src/shared/api/client.ts` và endpoint module trong `src/shared/api/endpoints/` để hưởng tự động refresh token, dedup GET và chuẩn hóa lỗi.
6. **Chú ý trạng thái Poll/Link Posts:** tầng API & mutation (`postsApi.votePoll`, `useVotePollMutation`) đã sẵn sàng, nhưng UI tạo/render Poll & Link chưa gắn vào `CreatePostModal`/`Post` — kiểm tra kỹ trước khi giả định UI đã tồn tại.
7. **Kiểm tra `featureFlags.ts`** trước khi sửa/thêm tính năng ở Profile (Rich Bio, Gear, Guestbook, Badges) hoặc Community Events để tránh sửa code đang bị ẩn cờ.
8. **Chạy xác minh sau thay đổi lớn:** luôn chạy `pnpm test` và `pnpm build` (`tsc -b && vite build`) để đảm bảo sạch kiểu TypeScript và không lỗi đóng gói.
