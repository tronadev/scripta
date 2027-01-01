/**
 * Extracts the release notes section for `version` from CHANGELOG.md content
 * and formats it as a standalone Markdown document for `data/WHATS_NEW.md`.
 */
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function extractWhatsNewMarkdown(
  changelog: string,
  version: string,
): string {
  const normalizedVersion = version.trim().replace(/^v/i, "");
  const headerPattern = new RegExp(
    `^##\\s+\\[${escapeRegExp(normalizedVersion)}\\](?:\\s+-\\s+([^\\r\\n]+))?\\s*$`,
    "m",
  );
  const match = headerPattern.exec(changelog);
  const titleLine = `# What's new in version ${normalizedVersion}`;

  if (!match || match.index === undefined) {
    return [
      titleLine,
      "",
      `No release notes were found for **v${normalizedVersion}** in \`CHANGELOG.md\`.`,
      "",
      "You can check the full release history from **Help → View Changelog**.",
      "",
    ].join("\n");
  }

  const releaseDate = match[1]?.trim();
  const sectionStart = match.index + match[0].length;
  const remaining = changelog.slice(sectionStart);
  const nextHeaderMatch = /^##\s+/m.exec(remaining);
  const body = (
    nextHeaderMatch ? remaining.slice(0, nextHeaderMatch.index) : remaining
  ).trim();

  const headerLines = [titleLine];
  if (releaseDate) {
    headerLines.push("", `*Released: ${releaseDate}*`);
  }

  if (!body) {
    return `${headerLines.join("\n")}\n`;
  }

  return `${headerLines.join("\n")}\n\n${body}\n`;
}
