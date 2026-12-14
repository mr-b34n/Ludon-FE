import { type GameData } from "./types";
import {
    GAME_ILLU_BG as gameIlluBg,
} from "@/shared/constants/images";

export const INITIAL_GAMES: GameData[] = [];

export const STEAM_URL_MAP: Record<string, string> = {
    "raft": "https://store.steampowered.com/app/648800/Raft/",
    "red-dead-redemption-2": "https://store.steampowered.com/app/1174180/Red_Dead_Redemption_2/",
    "rdr2": "https://store.steampowered.com/app/1174180/Red_Dead_Redemption_2/",
    "counter-strike-2": "https://store.steampowered.com/app/730/CounterStrike_2/",
    "cs2": "https://store.steampowered.com/app/730/CounterStrike_2/",
    "cyberpunk-2077": "https://store.steampowered.com/app/1091500/Cyberpunk_2077/",
    "elden-ring": "https://store.steampowered.com/app/1245620/ELDEN_RING/",
    "black-myth-wukong": "https://store.steampowered.com/app/2358720/Black_Myth_Wukong/",
    "grand-theft-auto-v": "https://store.steampowered.com/app/271590/Grand_Theft_Auto_V/",
    "gtav": "https://store.steampowered.com/app/271590/Grand_Theft_Auto_V/",
    "hades-ii": "https://store.steampowered.com/app/1145350/Hades_II/",
    "hollow-knight-silksong": "https://store.steampowered.com/app/1030300/Hollow_Knight_Silksong/"
};

export const GAME_APPID_MAP: Record<string, number> = {
    "counter-strike-2": 730,
    "cs2": 730,
    "raft": 648800,
    "red-dead-redemption-2": 1174180,
    "rdr2": 1174180,
    "cyberpunk-2077": 1091500,
    "elden-ring": 1245620,
    "black-myth-wukong": 2358720,
    "grand-theft-auto-v": 271590,
    "gtav": 271590,
    "hades-ii": 1145350,
    "hollow-knight-silksong": 1030300,
};

export const getGameBySlug = (slug: string): GameData => {
    const cleanSlug = (slug || "game").trim().toLowerCase();
    const resolvedAppid = GAME_APPID_MAP[cleanSlug] || (!Number.isNaN(Number(cleanSlug)) ? Number(cleanSlug) : undefined);
    const found = INITIAL_GAMES.find(g => 
        g.slug === cleanSlug || 
        g.id === cleanSlug || 
        g.aliases?.includes(cleanSlug) ||
        g.tag?.toLowerCase() === cleanSlug.replace(/-/g, " ")
    );
    if (found) {
        return {
            ...found,
            appid: found.appid || resolvedAppid,
            steamUrl: found.steamUrl || STEAM_URL_MAP[found.slug.toLowerCase()] || STEAM_URL_MAP[found.communityId?.toLowerCase() || ""] || `https://store.steampowered.com/search/?term=${encodeURIComponent(found.name)}`
        };
    }

    // Fallback generation for unknown game slugs so the page never 404s
    const titleName = cleanSlug
        .split("-")
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");

    return {
        slug: cleanSlug,
        id: cleanSlug,
        appid: resolvedAppid,
        name: titleName,
        tag: titleName,
        steamUrl: STEAM_URL_MAP[cleanSlug],
        developer: undefined,
        publisher: undefined,
        releaseDate: undefined,
        platforms: [],
        genre: [],
        ratingScore: undefined,
        totalReviewsCount: undefined,
        sentiment: undefined,
        sentimentVi: undefined,
        logoUrl: undefined,
        bannerUrl: gameIlluBg,
        description: undefined,
        descriptionVi: undefined,
        features: [],
        featuresVi: [],
        screenshots: [],
        systemReqs: undefined
    };
};
