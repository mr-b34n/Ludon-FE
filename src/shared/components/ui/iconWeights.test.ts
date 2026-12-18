import ts from "typescript";
import { describe, expect, it } from "vitest";
import {
    ArrowLeft,
    Bell,
    Check,
    CircleNotch,
    DotsThree,
    Heart,
    House,
    MagnifyingGlass,
    Plus,
    TextB,
    Trophy,
    X,
} from "@phosphor-icons/react";
import { resolveDefaultIconWeight } from "./iconUtils";

const STROKE_ICON_NAMES = new Set([
    "MagnifyingGlass",
    "MagnifyingGlassMinus",
    "MagnifyingGlassPlus",
    "X",
    "Plus",
    "Minus",
    "Check",
    "Checks",
    "ArrowBendUpLeft",
    "ArrowClockwise",
    "ArrowCounterClockwise",
    "ArrowDown",
    "ArrowElbowDownRight",
    "ArrowLeft",
    "ArrowRight",
    "ArrowSquareOut",
    "ArrowUp",
    "ArrowsOut",
    "CircleNotch",
    "ClockCounterClockwise",
    "At",
    "Hash",
    "Code",
    "Quotes",
    "Crop",
    "Crosshair",
    "DotsThree",
    "DotsThreeVertical",
    "DownloadSimple",
    "Link",
    "LinuxLogo",
    "Paperclip",
    "Shuffle",
    "SignIn",
    "SignOut",
    "SlidersHorizontal",
    "List",
    "ListBullets",
    "ListNumbers",
    "TextAlignCenter",
    "TextAlignLeft",
    "TextAlignRight",
    "TextB",
    "TextItalic",
    "TextStrikethrough",
    "TextT",
    "Eraser",
]);

const CARET_ICON_NAMES = new Set(["CaretDown", "CaretLeft", "CaretRight", "CaretUp"]);

const tsxSources = import.meta.glob<string>("../../../**/*.tsx", {
    query: "?raw",
    import: "default",
    eager: true,
});

const phosphorPluginSource = import.meta.glob<string>("../../../../vite/plugins/phosphor-solid.ts", {
    query: "?raw",
    import: "default",
    eager: true,
});

describe("Phosphor icon weights", () => {
    it("defaults stroke-only/glyph icons to bold and solid icons to fill in AppIcon", () => {
        expect(resolveDefaultIconWeight(MagnifyingGlass)).toBe("bold");
        expect(resolveDefaultIconWeight(X)).toBe("bold");
        expect(resolveDefaultIconWeight(Plus)).toBe("bold");
        expect(resolveDefaultIconWeight(Check)).toBe("bold");
        expect(resolveDefaultIconWeight(CircleNotch)).toBe("bold");
        expect(resolveDefaultIconWeight(ArrowLeft)).toBe("bold");
        expect(resolveDefaultIconWeight(DotsThree)).toBe("bold");
        expect(resolveDefaultIconWeight(TextB)).toBe("bold");

        expect(resolveDefaultIconWeight(House)).toBe("fill");
        expect(resolveDefaultIconWeight(Bell)).toBe("fill");
        expect(resolveDefaultIconWeight(Heart)).toBe("fill");
        expect(resolveDefaultIconWeight(Trophy)).toBe("fill");
    });

    it("keeps vite phosphorSolidPlugin in sync with all stroke and multi-weight icons", () => {
        const pluginCode = Object.values(phosphorPluginSource)[0];
        expect(pluginCode).toBeTruthy();

        for (const iconName of STROKE_ICON_NAMES) {
            expect(pluginCode).toContain(`"${iconName}"`);
        }
        expect(pluginCode).toContain("BookmarkSimple");
        expect(pluginCode).toContain("CaretDown");
        expect(pluginCode).toContain("CaretUp");
        expect(pluginCode).toContain('"CaretLeft"');
        expect(pluginCode).toContain('"CaretRight"');
    });

    it("never renders stroke/glyph or chevron Phosphor icons with fill weight anywhere in src", () => {
        const violations: string[] = [];

        for (const [file, content] of Object.entries(tsxSources)) {
            if (file.includes(".test.")) continue;
            const sf = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
            const rel = file.replace(/^(\.\.\/)+/, "");

            const localToOrig = new Map<string, string>();
            let usesAppIcon = false;

            const collectImports = (node: ts.Node) => {
                if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
                    const mod = node.moduleSpecifier.text;
                    if (
                        mod === "@phosphor-icons/react" &&
                        node.importClause?.namedBindings &&
                        ts.isNamedImports(node.importClause.namedBindings)
                    ) {
                        for (const spec of node.importClause.namedBindings.elements) {
                            if (spec.isTypeOnly) continue;
                            const orig = (spec.propertyName || spec.name).text;
                            const local = spec.name.text;
                            if (STROKE_ICON_NAMES.has(orig) || CARET_ICON_NAMES.has(orig)) {
                                localToOrig.set(local, orig);
                            }
                        }
                    }
                    if (mod === "@/shared/components/ui/Icon") {
                        usesAppIcon = true;
                    }
                }
                ts.forEachChild(node, collectImports);
            };
            collectImports(sf);

            if (localToOrig.size === 0) continue;

            const inspectNode = (node: ts.Node) => {
                if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
                    const tagName = node.tagName.getText(sf);
                    const weightAttr = node.attributes.properties.find(
                        (p) => ts.isJsxAttribute(p) && p.name.getText(sf) === "weight"
                    );
                    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;

                    if (localToOrig.has(tagName)) {
                        const orig = localToOrig.get(tagName)!;
                        if (!weightAttr) {
                            violations.push(`${rel}:${line} <${tagName}> (${orig}) missing explicit weight`);
                        } else if (
                            ts.isJsxAttribute(weightAttr) &&
                            weightAttr.initializer &&
                            ts.isStringLiteral(weightAttr.initializer) &&
                            weightAttr.initializer.text === "fill"
                        ) {
                            violations.push(`${rel}:${line} <${tagName}> (${orig}) must not use weight="fill"`);
                        }
                    }

                    if ((tagName === "AppIcon" || tagName === "FontAwesomeIcon") && !weightAttr) {
                        const iconAttr = node.attributes.properties.find(
                            (p) => ts.isJsxAttribute(p) && p.name.getText(sf) === "icon"
                        );
                        const exprText =
                            iconAttr && ts.isJsxAttribute(iconAttr)
                                ? iconAttr.initializer?.getText(sf) ?? ""
                                : "";
                        const isVoteTriangle = /\bfaCaret(Up|Down)\b/.test(exprText);
                        if (!isVoteTriangle) {
                            for (const [local, orig] of localToOrig.entries()) {
                                if (CARET_ICON_NAMES.has(orig) && new RegExp(`\\b${local}\\b`).test(exprText)) {
                                    violations.push(
                                        `${rel}:${line} <${tagName} icon={${local}}> chevron missing weight="bold"`
                                    );
                                }
                            }
                        }
                    }
                } else if (ts.isPropertyAssignment(node) && node.name.getText(sf) === "icon" && !usesAppIcon) {
                    const val = node.initializer.getText(sf);
                    if (localToOrig.has(val)) {
                        const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
                        violations.push(`${rel}:${line} icon: ${val} without AppIcon wrapper`);
                    }
                }
                ts.forEachChild(node, inspectNode);
            };
            inspectNode(sf);
        }

        expect(violations).toEqual([]);
    });
});
