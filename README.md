# 🎮 Ludon Frontend

![React 19](https://img.shields.io/badge/React-19.2-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript 6](https://img.shields.io/badge/TypeScript-6.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite 8](https://img.shields.io/badge/Vite-8.0-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4.3-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![TanStack Router](https://img.shields.io/badge/TanStack_Router-v1-FF4154?style=for-the-badge&logo=react&logoColor=white)
![TanStack Query](https://img.shields.io/badge/TanStack_Query-v5-FF4154?style=for-the-badge&logo=reactquery&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-v5-43853D?style=for-the-badge&logo=react&logoColor=white)

Ứng dụng web SPA cho nền tảng mạng xã hội & cộng đồng game thủ **Ludon**, xây dựng theo kiến trúc **Feature-Sliced** với React 19, TypeScript 6, Vite 8 (Rolldown), TanStack Router/Query, Zustand, Tailwind CSS v4 và `@phosphor-icons/react`.

> **Tài liệu kỹ thuật chuyên sâu cho Dev & AI:** [`docs/TECHNICAL.md`](./docs/TECHNICAL.md)  
> *(Chứa đầy đủ bản đồ route, HTTP client & token refresh queue, Zustand/Query stores, Socket.IO, quy trình upload R2 WebP, design tokens, feature flags và checklist quy tắc coding.)*

---

## 🛠️ Tech Stack Chính

- **UI & Build:** React 19, TypeScript 6, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), `cva` + `clsx` + `tailwind-merge`
- **Routing & State:** TanStack Router v1 (file-based + `autoCodeSplitting`), TanStack Query v5 (`maxPages: 12`), Zustand v5
- **Icons & Fonts:** `@phosphor-icons/react` (tối ưu bằng custom plugin `vite/plugins/phosphor-solid.ts`), custom `BrandIcons.tsx`, `@fontsource/inter` & `@fontsource/plus-jakarta-sans` (eager), 5 font Bio (lazy)
- **Realtime:** `socket.io-client` (lazy-loaded trên namespace `/notifications`)
- **Kiểm thử & Lint:** Vitest 5 (34 unit test suites), Playwright (14 E2E specs), ESLint 10

---

## 📁 Cấu Trúc Thư Mục

```text
frontend/
├── docs/TECHNICAL.md       # Tài liệu kỹ thuật đầy đủ cho Dev & AI
├── vite/plugins/           # phosphor-solid.ts (cắt weight icon), mock-api.ts
├── tests/e2e/              # Playwright E2E & simulation specs
└── src/
    ├── routes/             # 27 file route TanStack Router (routeTree.gen.ts tự sinh)
    ├── features/           # 14 module tính năng (admin, auth, bookmark, community, feed,
    │                       #   game, messages, notification, post, profile, report,
    │                       #   search, settings, squad)
    ├── shared/             # api, components/ui, config, hooks, lib, locales, services, store, utils
    ├── App.css             # Tailwind v4 @theme & Light/Dark design tokens
    ├── App.tsx
    └── main.tsx
```

---

## ⚙️ Biến Môi Trường

```bash
cp .env.example .env
```

| Biến | Mô tả | Mặc định |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | URL gốc gọi Backend (`/api` dùng proxy Vite/Nginx; production trên Vercel dùng `https://api.ludon.games`) | `/api` |
| `VITE_R2_PUBLIC_URL` | URL công khai của Cloudflare R2 CDN hiển thị media (production: `https://media.ludon.games`) | — |
| `VITE_MOCK_API` | Bật middleware mock cục bộ trong Vite dev server | `false` |
| `VITE_BACKEND_TARGET` | Đích proxy Backend cho Vite dev server (local/Docker) | `http://localhost:3636` |
| `VITE_ENABLE_WAKE_BANNER` | Hiển thị banner báo chờ khi Backend cold-start quá 3.5s | `false` |
| `VITE_GOOGLE_CLIENT_ID` | Google OAuth Client ID cho Google Identity Services (ẩn nút Google nếu bỏ trống) | — |

---

## 🚀 Khởi Chạy & Kiểm Thử

```bash
pnpm install        # Cài đặt dependencies (Node 22 + pnpm 10)
pnpm dev            # Chạy dev server tại http://localhost:3000
pnpm test           # Chạy Vitest unit tests
pnpm build          # Kiểm tra TypeScript (tsc -b) và build production
pnpm preview        # Xem trước bản build production
pnpm lint           # Kiểm tra ESLint
pnpm test:e2e       # Chạy Playwright E2E tests
```
