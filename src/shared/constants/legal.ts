export interface LegalSection {
    id: string;
    title: string;
    content: string[];
}

export interface LegalDocument {
    title: string;
    lastUpdated: string;
    intro: string;
    sections: LegalSection[];
}

export type LegalDocType = "terms" | "privacy" | "cookies";

export const LEGAL_CONTACT_EMAIL = "support@ludon.games";

export const LEGAL_DOCS = {
    vi: {
        terms: {
            title: "Điều khoản dịch vụ",
            lastUpdated: "Cập nhật lần cuối: Tháng 12, 2026",
            intro: "Ludon là dự án demo phi thương mại, được xây dựng cho mục đích học tập. Khi sử dụng Ludon, bạn đồng ý với các điều khoản dưới đây.",
            sections: [
                {
                    id: "demo",
                    title: "1. Dự Án Demo",
                    content: [
                        "Ludon không phải sản phẩm thương mại. Dịch vụ có thể thay đổi, gián đoạn, đặt lại dữ liệu hoặc ngừng hoạt động bất cứ lúc nào mà không cần báo trước.",
                        "Dịch vụ được cung cấp “nguyên trạng”, không có bất kỳ bảo đảm nào. Vui lòng không lưu trữ thông tin quan trọng trên Ludon.",
                    ],
                },
                {
                    id: "eligibility",
                    title: "2. Tài Khoản",
                    content: [
                        "Bạn cần từ 13 tuổi trở lên để sử dụng Ludon (dưới 16 tuổi cần có sự đồng ý của cha mẹ hoặc người giám hộ).",
                        "Bạn chịu trách nhiệm bảo mật mật khẩu và mọi hoạt động dưới tài khoản của mình. Không mạo danh người khác hoặc truy cập trái phép tài khoản người khác.",
                    ],
                },
                {
                    id: "conduct",
                    title: "3. Quy Tắc Cộng Đồng",
                    content: [
                        "Không đăng nội dung thù địch, quấy rối, khiêu dâm, bạo lực, lừa đảo, spam hoặc vi phạm pháp luật.",
                        "Không công khai thông tin cá nhân của người khác, không phát tán phần mềm gian lận (hack/cheat) hoặc mã độc.",
                        "Không tấn công, dò quét lỗ hổng, scraping hoặc làm quá tải hệ thống.",
                    ],
                },
                {
                    id: "ugc",
                    title: "4. Nội Dung Của Bạn",
                    content: [
                        "Bạn giữ quyền sở hữu nội dung mình đăng. Khi đăng, bạn cho phép Ludon lưu trữ và hiển thị nội dung đó trên nền tảng.",
                        "Bạn tự chịu trách nhiệm về nội dung mình đăng và cam kết không vi phạm bản quyền của người khác.",
                        "Ludon có quyền gỡ nội dung hoặc khóa tài khoản vi phạm. Bạn có thể báo cáo vi phạm bằng tính năng Báo cáo hoặc qua email.",
                    ],
                },
                {
                    id: "third-party",
                    title: "5. Bên Thứ Ba",
                    content: [
                        "Ludon hỗ trợ đăng nhập bằng Google và liên kết Steam; các dịch vụ này có điều khoản riêng.",
                        "Dữ liệu game được lấy từ Steam và RAWG. Ludon không liên kết với Valve hoặc bất kỳ nhà phát hành game nào. Mọi tên game, logo và nhãn hiệu thuộc về chủ sở hữu tương ứng.",
                    ],
                },
                {
                    id: "liability",
                    title: "6. Giới Hạn Trách Nhiệm",
                    content: [
                        "Trong phạm vi pháp luật cho phép, Ludon không chịu trách nhiệm về mất mát dữ liệu, thiệt hại phát sinh từ việc sử dụng Dịch vụ hoặc từ nội dung, hành vi của người dùng khác.",
                    ],
                },
                {
                    id: "termination",
                    title: "7. Chấm Dứt & Thay Đổi",
                    content: [
                        "Bạn có thể tạm ngưng hoặc xóa tài khoản trong mục Cài đặt > Tài khoản.",
                        "Điều khoản có thể được cập nhật; ngày cập nhật được ghi ở đầu văn bản. Tiếp tục sử dụng Ludon nghĩa là bạn chấp nhận bản mới.",
                    ],
                },
                {
                    id: "contact",
                    title: "8. Liên Hệ",
                    content: [`Mọi câu hỏi hoặc báo cáo vi phạm: ${LEGAL_CONTACT_EMAIL}.`],
                },
            ],
        },
        privacy: {
            title: "Chính sách bảo mật",
            lastUpdated: "Cập nhật lần cuối: Tháng 12, 2026",
            intro: "Chính sách này giải thích ngắn gọn Ludon - một dự án demo phục vụ học tập - thu thập và sử dụng dữ liệu của bạn như thế nào.",
            sections: [
                {
                    id: "collection",
                    title: "1. Dữ Liệu Thu Thập",
                    content: [
                        "Thông tin tài khoản: email, username, tên hiển thị, mật khẩu (đã mã băm), ảnh đại diện và thông tin hồ sơ bạn điền.",
                        "Nội dung và hoạt động: bài viết, bình luận, đánh giá, tin nhắn, squad, cộng đồng, bạn bè, bookmark và thư viện game.",
                        "Từ bên thứ ba: email, tên, ảnh đại diện khi đăng nhập bằng Google; SteamID, hồ sơ công khai và danh sách game khi liên kết Steam.",
                        "Dữ liệu kỹ thuật: địa chỉ IP và thông tin trình duyệt/thiết bị để quản lý phiên đăng nhập và bảo mật.",
                    ],
                },
                {
                    id: "usage",
                    title: "2. Mục Đích Sử Dụng",
                    content: [
                        "Vận hành các tính năng của Ludon, xác thực tài khoản, gửi email xác minh/đặt lại mật khẩu, chống spam và xử lý báo cáo vi phạm.",
                        "Ludon không sử dụng dữ liệu của bạn cho quảng cáo.",
                    ],
                },
                {
                    id: "visibility",
                    title: "3. Thông Tin Công Khai",
                    content: [
                        "Hồ sơ, bài viết, bình luận và đánh giá công khai có thể được bất kỳ ai xem. Tin nhắn riêng chỉ hiển thị với người tham gia cuộc trò chuyện.",
                    ],
                },
                {
                    id: "sharing",
                    title: "4. Chia Sẻ Dữ Liệu",
                    content: [
                        "Ludon không bán dữ liệu của bạn.",
                        "Dữ liệu chỉ được xử lý bởi các dịch vụ cần thiết để vận hành nền tảng: nhà cung cấp máy chủ/cơ sở dữ liệu, Cloudflare R2 (lưu ảnh), Resend (gửi email), Google và Steam. Một số dịch vụ này đặt máy chủ ngoài Việt Nam.",
                    ],
                },
                {
                    id: "retention",
                    title: "5. Lưu Trữ & Bảo Mật",
                    content: [
                        "Mật khẩu được mã băm, kết nối được mã hóa qua HTTPS. Tuy nhiên đây là dự án demo, không thể bảo đảm an toàn tuyệt đối.",
                        "Khi xóa tài khoản, hồ sơ của bạn bị ẩn và các phiên đăng nhập bị thu hồi ngay. Dữ liệu có thể bị xóa vĩnh viễn khi hệ thống được đặt lại hoặc khi bạn gửi yêu cầu.",
                    ],
                },
                {
                    id: "rights",
                    title: "6. Quyền Của Bạn",
                    content: [
                        "Bạn có thể chỉnh sửa hồ sơ, đổi mật khẩu, quản lý phiên đăng nhập, hủy liên kết Steam hoặc xóa tài khoản trong mục Cài đặt.",
                        `Để yêu cầu bản sao hoặc xóa vĩnh viễn dữ liệu, vui lòng gửi email đến ${LEGAL_CONTACT_EMAIL}.`,
                    ],
                },
                {
                    id: "contact",
                    title: "7. Liên Hệ",
                    content: [`Mọi câu hỏi về dữ liệu cá nhân: ${LEGAL_CONTACT_EMAIL}.`],
                },
            ],
        },
        cookies: {
            title: "Chính sách Cookie",
            lastUpdated: "Cập nhật lần cuối: Tháng 12, 2026",
            intro: "Ludon sử dụng cookie và bộ nhớ cục bộ (localStorage) của trình duyệt chỉ cho các mục đích cần thiết dưới đây.",
            sections: [
                {
                    id: "essential",
                    title: "1. Lưu Trữ Thiết Yếu",
                    content: [
                        "Lưu token đăng nhập để duy trì phiên và chống giả mạo yêu cầu (CSRF).",
                    ],
                },
                {
                    id: "preferences",
                    title: "2. Tùy Chọn & Tiện Ích",
                    content: [
                        "Ghi nhớ giao diện Sáng/Tối, ngôn ngữ, bản nháp bài viết, lịch sử tìm kiếm và tùy chọn cộng đồng ngay trên thiết bị của bạn.",
                    ],
                },
                {
                    id: "manage",
                    title: "3. Không Theo Dõi & Cách Quản Lý",
                    content: [
                        "Ludon không dùng cookie quảng cáo hoặc theo dõi. Google và Steam có thể đặt cookie riêng khi bạn đăng nhập hoặc liên kết tài khoản.",
                        "Bạn có thể xóa cookie và dữ liệu trang web trong cài đặt trình duyệt; khi đó bạn sẽ bị đăng xuất.",
                    ],
                },
            ],
        },
    },
    en: {
        terms: {
            title: "Terms of Service",
            lastUpdated: "Last updated: December 2026",
            intro: "Ludon is a non-commercial demo project built for learning purposes. By using Ludon, you agree to the terms below.",
            sections: [
                {
                    id: "demo",
                    title: "1. Demo Project",
                    content: [
                        "Ludon is not a commercial product. The Service may change, go offline, reset its data, or shut down at any time without notice.",
                        "The Service is provided “as is”, without warranties of any kind. Please do not store important information on Ludon.",
                    ],
                },
                {
                    id: "eligibility",
                    title: "2. Accounts",
                    content: [
                        "You must be at least 13 years old to use Ludon (users under 16 need consent from a parent or guardian).",
                        "You are responsible for keeping your password safe and for all activity under your account. Do not impersonate others or access other users' accounts without permission.",
                    ],
                },
                {
                    id: "conduct",
                    title: "3. Community Guidelines",
                    content: [
                        "No hateful, harassing, sexual, violent, fraudulent, spam, or illegal content.",
                        "Do not share other people's personal information, and do not distribute cheats, hacks, or malware.",
                        "Do not attack, scan for vulnerabilities, scrape, or overload the Service.",
                    ],
                },
                {
                    id: "ugc",
                    title: "4. Your Content",
                    content: [
                        "You own the content you post. By posting, you allow Ludon to store and display it on the platform.",
                        "You are responsible for your content and agree not to infringe anyone's copyright.",
                        "Ludon may remove violating content or ban accounts. You can report violations with the Report feature or by email.",
                    ],
                },
                {
                    id: "third-party",
                    title: "5. Third Parties",
                    content: [
                        "Ludon supports signing in with Google and linking Steam; these services have their own terms.",
                        "Game data comes from Steam and RAWG. Ludon is not affiliated with Valve or any game publisher. All game titles, logos, and trademarks belong to their respective owners.",
                    ],
                },
                {
                    id: "liability",
                    title: "6. Limitation of Liability",
                    content: [
                        "To the extent permitted by law, Ludon is not liable for data loss or damages arising from your use of the Service or from other users' content or conduct.",
                    ],
                },
                {
                    id: "termination",
                    title: "7. Termination & Changes",
                    content: [
                        "You can deactivate or delete your account in Settings > Account.",
                        "These Terms may be updated; the latest date is shown at the top. Continuing to use Ludon means you accept the updated version.",
                    ],
                },
                {
                    id: "contact",
                    title: "8. Contact",
                    content: [`Questions or violation reports: ${LEGAL_CONTACT_EMAIL}.`],
                },
            ],
        },
        privacy: {
            title: "Privacy Policy",
            lastUpdated: "Last updated: December 2026",
            intro: "This policy briefly explains how Ludon — a demo project built for learning — collects and uses your data.",
            sections: [
                {
                    id: "collection",
                    title: "1. Data We Collect",
                    content: [
                        "Account info: email, username, display name, password (hashed), avatar, and profile details you add.",
                        "Content and activity: posts, comments, reviews, messages, squads, communities, friends, bookmarks, and game library.",
                        "From third parties: email, name, and avatar when you sign in with Google; SteamID, public profile, and game list when you link Steam.",
                        "Technical data: IP address and browser/device info for session management and security.",
                    ],
                },
                {
                    id: "usage",
                    title: "2. How We Use Data",
                    content: [
                        "To run Ludon's features, authenticate accounts, send verification/password reset emails, prevent spam, and handle reports.",
                        "Ludon does not use your data for advertising.",
                    ],
                },
                {
                    id: "visibility",
                    title: "3. Public Information",
                    content: [
                        "Public profiles, posts, comments, and reviews can be seen by anyone. Direct messages are visible only to conversation participants.",
                    ],
                },
                {
                    id: "sharing",
                    title: "4. Data Sharing",
                    content: [
                        "Ludon does not sell your data.",
                        "Data is processed only by services needed to run the platform: server/database hosting, Cloudflare R2 (image storage), Resend (email), Google, and Steam. Some of these services host servers outside Vietnam.",
                    ],
                },
                {
                    id: "retention",
                    title: "5. Storage & Security",
                    content: [
                        "Passwords are hashed and connections are encrypted over HTTPS. However, this is a demo project and absolute security cannot be guaranteed.",
                        "When you delete your account, your profile is hidden and your sessions are revoked immediately. Data may be permanently erased when the system is reset or upon your request.",
                    ],
                },
                {
                    id: "rights",
                    title: "6. Your Rights",
                    content: [
                        "You can edit your profile, change your password, manage sessions, unlink Steam, or delete your account in Settings.",
                        `To request a copy or permanent deletion of your data, email ${LEGAL_CONTACT_EMAIL}.`,
                    ],
                },
                {
                    id: "contact",
                    title: "7. Contact",
                    content: [`Questions about your personal data: ${LEGAL_CONTACT_EMAIL}.`],
                },
            ],
        },
        cookies: {
            title: "Cookie Policy",
            lastUpdated: "Last updated: December 2026",
            intro: "Ludon uses cookies and your browser's local storage (localStorage) only for the essential purposes below.",
            sections: [
                {
                    id: "essential",
                    title: "1. Essential Storage",
                    content: [
                        "Stores sign-in tokens to keep your session and prevent cross-site request forgery (CSRF).",
                    ],
                },
                {
                    id: "preferences",
                    title: "2. Preferences & Convenience",
                    content: [
                        "Remembers your Light/Dark theme, language, post drafts, recent searches, and community preferences on your device.",
                    ],
                },
                {
                    id: "manage",
                    title: "3. No Tracking & Managing Storage",
                    content: [
                        "Ludon does not use advertising or tracking cookies. Google and Steam may set their own cookies when you sign in or link accounts.",
                        "You can clear cookies and site data in your browser settings; doing so will sign you out.",
                    ],
                },
            ],
        },
    },
} as const satisfies Record<"vi" | "en", Record<LegalDocType, LegalDocument>>;
