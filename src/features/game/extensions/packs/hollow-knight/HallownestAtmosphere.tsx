import { useId, type CSSProperties } from "react";
import type { GameExtensionSlotProps } from "../../types";
import "./hollow-knight.css";

type MoteDepth = "far" | "mid" | "near";

interface SoulMote {
    left: string;
    top: string;
    size: number;
    delay: string;
    duration: string;
    sway: string;
    depth: MoteDepth;
    peakDark: number;
    peakLight: number;
}

interface RainStreak {
    left: string;
    length: number;
    delay: string;
    duration: string;
    opacityDark: number;
    opacityLight: number;
}

type ParticleStyle = CSSProperties & Record<`--hk-${string}`, string>;

const SOUL_MOTES: readonly SoulMote[] = [
    // Far layer — sparse, calm ambient motes
    { left: "12%", top: "30%", size: 2, delay: "-1.4s", duration: "15.5s", sway: "10px", depth: "far", peakDark: 0.22, peakLight: 0.12 },
    { left: "28%", top: "44%", size: 2, delay: "-6.2s", duration: "16.2s", sway: "-9px", depth: "far", peakDark: 0.2, peakLight: 0.11 },
    { left: "48%", top: "26%", size: 2, delay: "-9.1s", duration: "14.8s", sway: "12px", depth: "far", peakDark: 0.18, peakLight: 0.1 },
    { left: "66%", top: "38%", size: 2, delay: "-3.8s", duration: "16.5s", sway: "-10px", depth: "far", peakDark: 0.22, peakLight: 0.12 },
    { left: "84%", top: "26%", size: 2, delay: "-11.3s", duration: "15.0s", sway: "9px", depth: "far", peakDark: 0.18, peakLight: 0.1 },

    // Mid layer — restrained focal motes
    { left: "10%", top: "68%", size: 2.5, delay: "-2.1s", duration: "12.8s", sway: "14px", depth: "mid", peakDark: 0.34, peakLight: 0.18 },
    { left: "24%", top: "80%", size: 3, delay: "-7.6s", duration: "13.4s", sway: "-12px", depth: "mid", peakDark: 0.36, peakLight: 0.18 },
    { left: "52%", top: "74%", size: 3, delay: "-1.2s", duration: "13.0s", sway: "-14px", depth: "mid", peakDark: 0.34, peakLight: 0.16 },
    { left: "74%", top: "82%", size: 2.5, delay: "-3.3s", duration: "11.8s", sway: "-12px", depth: "mid", peakDark: 0.32, peakLight: 0.16 },
    { left: "88%", top: "64%", size: 2.5, delay: "-6.7s", duration: "12.9s", sway: "14px", depth: "mid", peakDark: 0.32, peakLight: 0.16 },

    // Near layer — quiet out-of-focus drift
    { left: "18%", top: "54%", size: 5.5, delay: "-3.1s", duration: "11.4s", sway: "18px", depth: "near", peakDark: 0.16, peakLight: 0.08 },
    { left: "71%", top: "58%", size: 5.5, delay: "-1.8s", duration: "11.0s", sway: "18px", depth: "near", peakDark: 0.15, peakLight: 0.08 },
];

const CITY_RAIN: readonly RainStreak[] = [
    { left: "9%", length: 62, delay: "-0.6s", duration: "3.2s", opacityDark: 0.08, opacityLight: 0.06 },
    { left: "21%", length: 78, delay: "-1.9s", duration: "3.8s", opacityDark: 0.06, opacityLight: 0.05 },
    { left: "34%", length: 56, delay: "-0.3s", duration: "3.0s", opacityDark: 0.08, opacityLight: 0.05 },
    { left: "48%", length: 84, delay: "-2.4s", duration: "4.0s", opacityDark: 0.06, opacityLight: 0.04 },
    { left: "63%", length: 68, delay: "-1.2s", duration: "3.5s", opacityDark: 0.07, opacityLight: 0.05 },
    { left: "77%", length: 74, delay: "-1.7s", duration: "3.4s", opacityDark: 0.08, opacityLight: 0.06 },
    { left: "91%", length: 60, delay: "-0.4s", duration: "3.1s", opacityDark: 0.09, opacityLight: 0.06 },
];

export const HallownestAtmosphere = ({
    theme,
    centered = false,
}: GameExtensionSlotProps & { centered?: boolean }) => {
    const isLight = theme === "light";
    const uid = useId().replace(/:/g, "");
    const glassGradId = `hk-glass-${uid}`;
    const lanternGradId = `hk-lantern-${uid}`;

    return (
        <div
            data-game-slot="hollow-knight-atmosphere"
            data-theme-mode={theme}
            className="pointer-events-none select-none absolute inset-0 overflow-hidden"
        >
            {/* City of Tears Architectural Stage — Gothic Spire Window, Streetlamp & Bench */}
            <div
                aria-hidden="true"
                data-hk-architecture="city-of-tears"
                className={
                    centered
                        ? "block absolute top-0 bottom-[268px] sm:bottom-[148px] md:bottom-[104px] left-1/2 -translate-x-1/2 w-[320px] sm:w-[460px] md:w-[520px] pointer-events-none select-none text-primary"
                        : "hidden md:block absolute inset-y-0 left-[51%] -translate-x-1/2 w-[420px] pointer-events-none select-none text-primary"
                }
            >
                <svg
                    viewBox="0 0 440 540"
                    fill="none"
                    preserveAspectRatio="xMidYMax meet"
                    className="w-full h-full"
                >
                    <defs>
                        <linearGradient id={glassGradId} x1="0" y1="0" x2="0" y2="1">
                            <stop
                                offset="0%"
                                stopColor="currentColor"
                                stopOpacity={isLight ? "0.08" : "0.06"}
                            />
                            <stop
                                offset="55%"
                                stopColor="currentColor"
                                stopOpacity={isLight ? "0.035" : "0.025"}
                            />
                            <stop
                                offset="100%"
                                stopColor="currentColor"
                                stopOpacity={isLight ? "0.01" : "0.005"}
                            />
                        </linearGradient>
                        <radialGradient id={lanternGradId} cx="50%" cy="50%" r="50%">
                            <stop
                                offset="0%"
                                stopColor={isLight ? "#1F4A6E" : "#E4E7EE"}
                                stopOpacity={isLight ? "0.24" : "0.42"}
                            />
                            <stop
                                offset="40%"
                                stopColor="currentColor"
                                stopOpacity={isLight ? "0.09" : "0.14"}
                            />
                            <stop
                                offset="100%"
                                stopColor="currentColor"
                                stopOpacity="0"
                            />
                        </radialGradient>
                    </defs>

                    {/* Outer Gothic Pointed Arch Glass Backlight */}
                    <path
                        d="M90 540V228C90 120 156 54 220 20C284 54 350 120 350 228V540H90Z"
                        fill={`url(#${glassGradId})`}
                    />

                    {/* Subtle flanking side spires */}
                    <path
                        d="M44 540V285L66 226L88 285V540"
                        stroke="currentColor"
                        strokeOpacity={isLight ? "0.14" : "0.1"}
                        strokeWidth="1"
                    />
                    <path
                        d="M352 540V285L374 226L396 285V540"
                        stroke="currentColor"
                        strokeOpacity={isLight ? "0.14" : "0.1"}
                        strokeWidth="1"
                    />

                    {/* Outer Double Arch Ribs */}
                    <path
                        d="M90 540V228C90 120 156 54 220 20C284 54 350 120 350 228V540"
                        stroke="currentColor"
                        strokeOpacity={isLight ? "0.18" : "0.15"}
                        strokeWidth="1.2"
                    />
                    <path
                        d="M108 540V234C108 136 164 78 220 46C276 78 332 136 332 234V540"
                        stroke="currentColor"
                        strokeOpacity={isLight ? "0.13" : "0.11"}
                        strokeWidth="0.9"
                    />

                    {/* Left & Right Inner Lancet Arches */}
                    <path
                        d="M124 540V268C124 218 148 184 170 164C192 184 216 218 216 268V540"
                        stroke="currentColor"
                        strokeOpacity={isLight ? "0.22" : "0.18"}
                        strokeWidth="1.2"
                    />
                    <path
                        d="M224 540V268C224 218 248 184 270 164C292 184 316 218 316 268V540"
                        stroke="currentColor"
                        strokeOpacity={isLight ? "0.22" : "0.18"}
                        strokeWidth="1.2"
                    />

                    {/* Slender Mullions & Horizontal Transoms */}
                    <path
                        d="M170 164V540M220 46V540M270 164V540"
                        stroke="currentColor"
                        strokeOpacity={isLight ? "0.13" : "0.1"}
                        strokeWidth="0.9"
                    />
                    <path
                        d="M108 292H332M108 386H332M124 468H316"
                        stroke="currentColor"
                        strokeOpacity={isLight ? "0.1" : "0.08"}
                        strokeWidth="0.9"
                    />

                    {/* Upper Gothic Rose / Quatrefoil Tracery */}
                    <circle
                        cx="220"
                        cy="126"
                        r="30"
                        stroke="currentColor"
                        strokeOpacity={isLight ? "0.22" : "0.18"}
                        strokeWidth="1.1"
                    />
                    <circle
                        cx="220"
                        cy="126"
                        r="19"
                        stroke="currentColor"
                        strokeOpacity={isLight ? "0.14" : "0.11"}
                        strokeWidth="0.9"
                    />
                    <path
                        d="M220 96L228 118L250 126L228 134L220 156L212 134L190 126L212 118L220 96Z"
                        stroke="currentColor"
                        strokeOpacity={isLight ? "0.16" : "0.13"}
                        strokeWidth="0.9"
                    />

                    {/* City of Tears Ground Ledge */}
                    <path
                        d="M52 504H388"
                        stroke="currentColor"
                        strokeOpacity={isLight ? "0.24" : "0.22"}
                        strokeWidth="1.2"
                    />
                    <path
                        d="M78 512H362"
                        stroke="currentColor"
                        strokeOpacity={isLight ? "0.1" : "0.08"}
                        strokeWidth="0.9"
                    />

                    {/* Wrought-Iron Curved Streetlamp Post */}
                    <g opacity={isLight ? "0.28" : "0.28"}>
                        <path
                            d="M168 504V372C168 342 184 328 206 328C220 328 228 336 228 346"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                        />
                        {/* Decorative base & collar */}
                        <path
                            d="M161 504L168 486L175 504Z"
                            fill="currentColor"
                            fillOpacity="0.65"
                        />
                        <path
                            d="M163 402H173M164 366H172"
                            stroke="currentColor"
                            strokeWidth="1.4"
                        />
                        {/* Hanging lamp hook & iron cap */}
                        <line x1="228" y1="346" x2="228" y2="357" stroke="currentColor" strokeWidth="1.2" />
                        <path
                            d="M217 363L228 355L239 363H217Z"
                            fill="currentColor"
                            fillOpacity="0.8"
                        />
                        <path
                            d="M220 363L222 379H234L236 363"
                            stroke="currentColor"
                            strokeWidth="1.2"
                            fill="currentColor"
                            fillOpacity="0.28"
                        />
                        <path
                            d="M224 379L228 386L232 379Z"
                            fill="currentColor"
                            fillOpacity="0.7"
                        />
                    </g>

                    {/* Breathing Lantern Luminescence */}
                    <g className="hk-lantern-glow" style={{ transformOrigin: "228px 371px" }}>
                        <circle cx="228" cy="371" r="68" fill={`url(#${lanternGradId})`} />
                        <circle
                            cx="228"
                            cy="371"
                            r="3.2"
                            fill={isLight ? "#1E4278" : "#F4F9FF"}
                            opacity={isLight ? "0.55" : "0.9"}
                        />
                    </g>

                    {/* Iconic Hallownest Ornate Iron Bench Silhouette */}
                    <g opacity={isLight ? "0.26" : "0.26"}>
                        {/* Backrest ornate ironwork */}
                        <path
                            d="M224 470C224 452 246 446 270 446C294 446 316 452 316 470"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                        />
                        <path
                            d="M236 470V456M252 470V450M270 470V447M288 470V450M304 470V456"
                            stroke="currentColor"
                            strokeWidth="1.1"
                        />
                        {/* Center crest diamond */}
                        <path
                            d="M270 441L274 446L270 451L266 446Z"
                            fill="currentColor"
                        />
                        {/* Bench seat plank */}
                        <rect
                            x="212"
                            y="472"
                            width="116"
                            height="6"
                            rx="2.5"
                            fill="currentColor"
                            fillOpacity="0.7"
                        />
                        {/* Curled armrests */}
                        <path
                            d="M216 472V464C216 459 222 459 222 464M324 472V464C324 459 318 459 318 464"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                        />
                        {/* Ornate curved legs */}
                        <path
                            d="M224 478C222 490 218 498 214 504M232 478C234 490 237 498 240 504M308 478C306 490 303 498 300 504M316 478C318 490 322 498 326 504"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                        />
                    </g>
                </svg>
            </div>

            {/* Distant diagonal rain — City of Tears */}
            {CITY_RAIN.map((streak, index) => {
                const style: ParticleStyle = {
                    left: streak.left,
                    "--hk-rain-len": `${streak.length}px`,
                    "--hk-rain-opacity": String(isLight ? streak.opacityLight : streak.opacityDark),
                    "--hk-delay": streak.delay,
                    "--hk-duration": streak.duration,
                };
                return <span key={`rain-${index}`} className="hk-rain" style={style} />;
            })}

            {/* Depth-layered drifting Soul motes */}
            {SOUL_MOTES.map((mote, index) => {
                const style: ParticleStyle = {
                    left: mote.left,
                    top: mote.top,
                    width: `${mote.size}px`,
                    height: `${mote.size}px`,
                    "--hk-delay": mote.delay,
                    "--hk-duration": mote.duration,
                    "--hk-sway": mote.sway,
                    "--hk-peak": String(isLight ? mote.peakLight : mote.peakDark),
                };
                return (
                    <span
                        key={`mote-${index}`}
                        data-depth={mote.depth}
                        className="hk-ember"
                        style={style}
                    />
                );
            })}

            {/* Engraved Bottom Portal Hairline Finial */}
            <div
                aria-hidden="true"
                className="absolute bottom-0 inset-x-0 flex items-center justify-center pointer-events-none select-none opacity-30 text-primary"
            >
                <div className="h-px w-full max-w-[360px] bg-gradient-to-r from-transparent via-primary/45 to-transparent flex items-center justify-center">
                    <span className="w-1 h-1 rotate-45 bg-primary/70 shrink-0" />
                </div>
            </div>
        </div>
    );
};
