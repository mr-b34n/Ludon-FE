import { afterEach, describe, expect, it, vi } from "vitest";
import handler from "./og.js";
import {
  DEFAULT_OG_DESCRIPTION,
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_TITLE,
  buildMetaForEntity,
  buildSitemapXml,
  escapeHtml,
  extractBioPlainText,
  parseOgRoute,
  renderOgHtml,
  stripMarkup,
} from "./og-utils.js";

describe("OG preview & sitemap helpers", () => {
  it("parses supported entity routes and rejects private/unsupported paths", () => {
    expect(parseOgRoute("/post/42")).toEqual({ kind: "post", id: "42" });
    expect(parseOgRoute("/post/not-a-number")).toBeNull();
    expect(parseOgRoute("/game/elden-ring?tab=overview")).toEqual({
      kind: "game",
      slug: "elden-ring",
    });
    expect(parseOgRoute("/community/comm-123/")).toEqual({
      kind: "community",
      id: "comm-123",
    });
    expect(parseOgRoute("/profile/@gamer")).toEqual({
      kind: "profile",
      identifier: "@gamer",
    });
    expect(parseOgRoute("/profile/me")).toBeNull();
    expect(parseOgRoute("/settings")).toBeNull();
  });

  it("strips HTML/Markdown markup and escapes HTML special characters", () => {
    expect(stripMarkup("<b>Hello</b> [World](https://a.com) **test**", 40)).toBe(
      "Hello World test"
    );
    expect(stripMarkup("a".repeat(200), 20)).toBe(`${"a".repeat(19)}…`);
    expect(escapeHtml(`<script>"alert('x&y')"</script>`)).toBe(
      "&lt;script&gt;&quot;alert(&#39;x&amp;y&#39;)&quot;&lt;/script&gt;"
    );
  });

  it("builds metadata for post, game, community, profile and falls back cleanly", () => {
    const postMeta = buildMetaForEntity(
      { kind: "post", id: "99" },
      {
        title: "CS2 <Smoke> Lineup",
        content: "**Check** this lineup!",
        images: ["https://media.ludon.games/posts/1/smoke.webp"],
      }
    );
    expect(postMeta.title).toBe("CS2 <Smoke> Lineup | Ludon");
    expect(postMeta.description).toBe("Check this lineup!");
    expect(postMeta.image).toBe("https://media.ludon.games/posts/1/smoke.webp");
    expect(postMeta.type).toBe("article");

    const gameMeta = buildMetaForEntity(
      { kind: "game", slug: "elden-ring" },
      {
        name: "Elden Ring",
        metadata: {
          shortDescription: "Action RPG masterpiece",
          headerImage: "https://cdn.example/elden.jpg",
        },
      }
    );
    expect(gameMeta.title).toBe("Elden Ring | Ludon");
    expect(gameMeta.image).toBe("https://cdn.example/elden.jpg");

    const commMeta = buildMetaForEntity(
      { kind: "community", id: "c1" },
      {
        name: "Valorant VN",
        description: "Community for VN agents",
        logo: "https://media.ludon.games/communities/logos/c1/logo.webp",
      }
    );
    expect(commMeta.title).toBe("Valorant VN | Ludon");
    expect(commMeta.image).toBe(
      "https://media.ludon.games/communities/logos/c1/logo.webp"
    );

    const profileMeta = buildMetaForEntity(
      { kind: "profile", identifier: "@bean" },
      {
        name: "Bean",
        username: "bean",
        status: "offline",
        avatarUrl: "javascript:alert(1)",
      }
    );
    expect(profileMeta.title).toBe("Bean (@bean) | Ludon");
    expect(profileMeta.description).toBe(DEFAULT_OG_DESCRIPTION);
    expect(profileMeta.image).toBe(DEFAULT_OG_IMAGE);
    expect(profileMeta.type).toBe("profile");
  });

  it("extracts plain text from BioContent objects, JSON strings, plain strings, and invalid inputs", () => {
    expect(
      extractBioPlainText({
        version: 1,
        blocks: [
          {
            type: "paragraph",
            spans: [{ text: "Competitive " }, { text: "FPS player", bold: true }],
          },
          {
            type: "paragraph",
            spans: [{ text: "Valorant & CS2" }],
          },
        ],
      })
    ).toBe("Competitive FPS player Valorant & CS2");

    expect(
      extractBioPlainText(
        JSON.stringify({
          version: 1,
          blocks: [{ type: "paragraph", spans: [{ text: "JSON encoded bio" }] }],
        })
      )
    ).toBe("JSON encoded bio");

    expect(extractBioPlainText("**Plain** _bio_ text")).toBe("Plain bio text");
    expect(extractBioPlainText("{bad")).toBe("");
    expect(extractBioPlainText(null)).toBe("");
    expect(extractBioPlainText(undefined)).toBe("");
    expect(extractBioPlainText("")).toBe("");
    expect(extractBioPlainText({ unexpected: true })).toBe("");
    expect(extractBioPlainText("a".repeat(50), 20)).toBe(`${"a".repeat(19)}…`);
  });

  it("enriches profile metadata with unwrapped user, bio, and pure Steam stats", () => {
    const route = { kind: "profile", identifier: "@minh_anh" };
    const wrappedProfile = {
      success: true,
      user: {
        id: "u1",
        username: "minh_anh",
        name: "Minh Anh",
        status: "offline",
        avatarUrl: "https://media.ludon.games/avatars/u1.webp",
        bio: {
          version: 1,
          blocks: [
            {
              type: "paragraph",
              spans: [{ text: "Soulslike enjoyer and indie hunter" }],
            },
          ],
        },
      },
    };

    const withStats = buildMetaForEntity(route, wrappedProfile, undefined, {
      linked: true,
      isPrivateOrEmpty: false,
      stats: {
        totalHours: 1210,
        totalGames: 52,
        totalAchievementsUnlocked: 110,
      },
    });
    expect(withStats.title).toBe("Minh Anh (@minh_anh) | Ludon");
    expect(withStats.image).toBe("https://media.ludon.games/avatars/u1.webp");
    expect(withStats.description).toBe(
      "Verified Steam · 1,210h · 52 games · 110 achievements — Soulslike enjoyer and indie hunter"
    );

    const withStatsNoBio = buildMetaForEntity(
      route,
      {
        success: true,
        user: { username: "minh_anh", name: "Minh Anh", status: "online", bio: null },
      },
      undefined,
      {
        linked: true,
        isPrivateOrEmpty: false,
        stats: {
          totalHours: 1210,
          totalGames: 52,
          totalAchievementsUnlocked: 110,
        },
      }
    );
    expect(withStatsNoBio.description).toBe(
      "Verified Steam · 1,210h · 52 games · 110 achievements"
    );

    const zeroAchievements = buildMetaForEntity(route, wrappedProfile, undefined, {
      linked: true,
      isPrivateOrEmpty: false,
      stats: {
        totalHours: 45,
        totalGames: 8,
        totalAchievementsUnlocked: 0,
      },
    });
    expect(zeroAchievements.description).toBe(
      "Verified Steam · 45h · 8 games — Soulslike enjoyer and indie hunter"
    );

    const privateStatsWithBio = buildMetaForEntity(route, wrappedProfile, undefined, {
      linked: true,
      isPrivateOrEmpty: true,
      stats: null,
    });
    expect(privateStatsWithBio.description).toBe(
      "Verified Steam Gamer — Soulslike enjoyer and indie hunter"
    );

    const privateStatsNoBio = buildMetaForEntity(
      route,
      {
        success: true,
        user: { username: "minh_anh", name: "Minh Anh", status: "online", bio: null },
      },
      undefined,
      { linked: true, isPrivateOrEmpty: true, stats: null }
    );
    expect(privateStatsNoBio.description).toBe("Verified Steam Gamer on Ludon.");

    const unlinkedWithBio = buildMetaForEntity(route, wrappedProfile, undefined, {
      linked: false,
      isPrivateOrEmpty: false,
      stats: null,
    });
    expect(unlinkedWithBio.description).toBe("Soulslike enjoyer and indie hunter");

    const unlinkedNoBio = buildMetaForEntity(
      route,
      {
        success: true,
        user: { username: "minh_anh", name: "Minh Anh", status: "offline", bio: null },
      },
      undefined,
      null
    );
    expect(unlinkedNoBio.description).toBe(DEFAULT_OG_DESCRIPTION);

    const longBioProfile = {
      success: true,
      user: {
        username: "minh_anh",
        name: "Minh Anh",
        bio: "x".repeat(200),
      },
    };
    const truncated = buildMetaForEntity(route, longBioProfile, undefined, {
      linked: true,
      stats: { totalHours: 1210, totalGames: 52, totalAchievementsUnlocked: 110 },
    });
    expect(truncated.description.length).toBe(160);
    expect(truncated.description.endsWith("…")).toBe(true);

    const privateOrMissing = buildMetaForEntity(route, null, undefined, {
      linked: true,
      stats: { totalHours: 999, totalGames: 50, totalAchievementsUnlocked: 10 },
    });
    expect(privateOrMissing.title).toBe(DEFAULT_OG_TITLE);
    expect(privateOrMissing.description).toBe(DEFAULT_OG_DESCRIPTION);
  });

  it("escapes XSS payloads inside JSONB bio spans when rendered to OG HTML", () => {
    const meta = buildMetaForEntity(
      { kind: "profile", identifier: "@xss" },
      {
        success: true,
        user: {
          username: "xss",
          name: "XSS Test",
          bio: {
            version: 1,
            blocks: [
              {
                type: "paragraph",
                spans: [
                  {
                    text: '<script>alert(1)</script> "hello" & <img onerror="x">',
                  },
                ],
              },
            ],
          },
        },
      }
    );
    const html = renderOgHtml(meta);
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img");
    expect(html).toContain("&quot;hello&quot; &amp;");
  });

  describe("api/og handler profile & privacy behavior", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("fetches profile and passport concurrently and prevents passport leak when profile is 403/404", async () => {
      const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
        if (String(url).endsWith("/passport")) {
          return {
            ok: true,
            json: async () => ({
              linked: true,
              stats: { totalHours: 500, totalGames: 20, totalAchievementsUnlocked: 15 },
            }),
          };
        }
        return { ok: false, status: 403, json: async () => ({}) };
      });

      const headers = {};
      let body = "";
      const res = {
        statusCode: 0,
        setHeader(k, v) {
          headers[k] = v;
        },
        end(content) {
          body = content;
        },
      };

      await handler({ query: { path: "/profile/@private_user" } }, res);

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock).toHaveBeenNthCalledWith(
        1,
        expect.stringContaining("/profiles/@private_user"),
        expect.objectContaining({ method: "GET" })
      );
      expect(fetchMock).toHaveBeenNthCalledWith(
        2,
        expect.stringContaining("/profiles/@private_user/passport"),
        expect.objectContaining({ method: "GET" })
      );
      expect(res.statusCode).toBe(200);
      expect(body).toContain(escapeHtml(DEFAULT_OG_TITLE));
      expect(body).not.toContain("Verified Steam");
      expect(body).not.toContain("500h");
    });

    it("renders enriched profile OG HTML when both profile and passport succeed", async () => {
      vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
        if (String(url).endsWith("/profiles/user-123/passport")) {
          return {
            ok: true,
            json: async () => ({
              linked: true,
              stats: { totalHours: 1210, totalGames: 52, totalAchievementsUnlocked: 110 },
            }),
          };
        }
        if (String(url).endsWith("/profiles/user-123")) {
          return {
            ok: true,
            json: async () => ({
              success: true,
              user: {
                id: "user-123",
                username: "bean",
                name: "Bean",
                status: "offline",
                bio: {
                  version: 1,
                  blocks: [{ type: "paragraph", spans: [{ text: "RPG fan" }] }],
                },
              },
            }),
          };
        }
        return { ok: false, status: 404, json: async () => null };
      });

      let body = "";
      const res = {
        statusCode: 0,
        setHeader() {},
        end(content) {
          body = content;
        },
      };

      await handler({ query: { path: "/profile/user-123" } }, res);

      expect(body).toContain("Bean (@bean) | Ludon");
      expect(body).toContain(
        "Verified Steam · 1,210h · 52 games · 110 achievements — RPG fan"
      );
    });

    it("degrades gracefully to bio metadata when passport fetch fails", async () => {
      vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
        if (String(url).endsWith("/passport")) {
          throw new Error("timeout");
        }
        return {
          ok: true,
          json: async () => ({
            success: true,
            user: {
              id: "user-123",
              username: "bean",
              name: "Bean",
              bio: "Fallback bio only",
            },
          }),
        };
      });

      let body = "";
      const res = {
        statusCode: 0,
        setHeader() {},
        end(content) {
          body = content;
        },
      };

      await handler({ query: { path: "/profile/@bean" } }, res);

      expect(res.statusCode).toBe(200);
      expect(body).toContain("Bean (@bean) | Ludon");
      expect(body).toContain("Fallback bio only");
      expect(body).not.toContain("Verified Steam");
    });
  });

  it("renders escaped OG HTML preventing script injection", () => {
    const html = renderOgHtml({
      title: 'Title "with" <script>',
      description: "Desc & more",
      image: "https://ludon.games/og-image.png",
      url: "https://ludon.games/post/1",
      type: "article",
    });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain('property="og:type" content="article"');
    expect(html).toContain('content="Desc &amp; more"');
  });

  it("deduplicates and escapes sitemap entries", () => {
    const xml = buildSitemapXml([
      { path: "/", changefreq: "daily", priority: "1.0" },
      { path: "/", changefreq: "daily", priority: "1.0" },
      "/game/elden-ring",
    ]);
    expect(xml.match(/<loc>https:\/\/ludon\.games\/<\/loc>/g)).toHaveLength(1);
    expect(xml).toContain("<loc>https://ludon.games/game/elden-ring</loc>");
  });
});
