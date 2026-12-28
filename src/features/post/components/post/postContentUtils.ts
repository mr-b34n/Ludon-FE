export function getFacebookSnippet(text: string, maxLen = 260): string {
    const cleanLines = text
        .split(/\r?\n/)
        .map((l) => l.replace(/^#{1,6}\s+/, "").replace(/^>\s?/, "").replace(/^```\w*/, "").replace(/^[-*]\s+/, ""))
        .filter((l) => l.trim().length > 0);

    const previewText = cleanLines.slice(0, 3).join(" ");
    if (previewText.length <= maxLen && cleanLines.length <= 3) {
        return previewText.replace(/[\s,;:-]+$/, "").trim();
    }
    const sliced = previewText.slice(0, maxLen);
    const lastSpace = sliced.lastIndexOf(" ");
    const trimmed = lastSpace > 160 ? sliced.slice(0, lastSpace) : sliced;
    return trimmed.replace(/[\s,;:-]+$/, "").trim();
}
