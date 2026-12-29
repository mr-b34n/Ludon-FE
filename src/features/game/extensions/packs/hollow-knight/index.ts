import { defineGameExtension } from "../../types";
import { HallownestArchiveSidebar } from "./HallownestArchiveSidebar";
import { HallownestHeroLayout } from "./HallownestHeroLayout";
import { HallownestOverviewShowcase } from "./HallownestOverviewShowcase";

const hollowKnightExtension = defineGameExtension({
    id: "hollow-knight",
    name: "Hollow Knight",
    themes: {
        // Hallownest — The Forgotten Kingdom palette
        dark: {
            primary: "#A8D8E8",
            primaryHover: "#C7E7F2",
            primaryForeground: "#0B1220",
            primarySoft: "#152438",
            primaryGlow: "rgba(168, 216, 232, 0.16)",
            bg: "#0B1220",
            surface: "#19283B",
            surfaceHover: "#22354D",
            surfaceInner: "#111C2D",
            border: "#26384F",
            borderSubtle: "#1C2C42",
            borderStrong: "#364D6B",
            heroAmbientGlow:
                "radial-gradient(ellipse 58% 52% at 50% 26%, rgba(168, 216, 232, 0.13) 0%, rgba(17, 28, 45, 0.24) 55%, transparent 80%)",
        },
        light: {
            primary: "#1F4A6E",
            primaryHover: "#163854",
            primaryForeground: "#FFFFFF",
            primarySoft: "#DCE8F1",
            primaryGlow: "rgba(31, 74, 110, 0.12)",
            bg: "#F2F4F8",
            surface: "#FFFFFF",
            surfaceHover: "#E2E9F2",
            surfaceInner: "#E8EDF4",
            border: "#C7D3E2",
            borderSubtle: "#DAE3EE",
            borderStrong: "#9EB1C9",
            heroAmbientGlow:
                "radial-gradient(ellipse 58% 52% at 50% 26%, rgba(31, 74, 110, 0.10) 0%, rgba(199, 211, 226, 0.14) 55%, transparent 80%)",
        },
    },
    typography: {
        titleFontPreset: "fantasy",
        titleClassName: "tracking-[0.06em] font-bold",
        loadCustomFont: async () => {
            await Promise.all([
                import("@fontsource/merriweather/latin-400.css"),
                import("@fontsource/merriweather/latin-700.css"),
                import("@fontsource/merriweather/vietnamese-400.css"),
                import("@fontsource/merriweather/vietnamese-700.css"),
            ]);
        },
    },
    layout: {
        hideOverviewGallery: true,
    },
    slots: {
        HeroLayout: HallownestHeroLayout,
        SidebarLayout: HallownestArchiveSidebar,
        OverviewAfterAbout: HallownestOverviewShowcase,
    },
});

export default hollowKnightExtension;
