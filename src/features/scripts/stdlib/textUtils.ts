/**
 * Pure text manipulation utilities exposed via `context.utils` in User Scripts.
 */

export function capitalize(str: string): string {
  if (!str) return "";
  return String(str).replace(/\b\w/g, (char) => char.toUpperCase());
}

export function slugify(str: string): string {
  if (!str) return "";
  return String(str)
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9 -]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function sortLines(
  text: string,
  descending = false,
  ignoreCase = true,
): string {
  if (!text) return "";
  const lines = String(text).split(/\r?\n/);
  lines.sort((a, b) => {
    const itemA = ignoreCase ? a.toLowerCase() : a;
    const itemB = ignoreCase ? b.toLowerCase() : b;
    return itemA.localeCompare(itemB);
  });
  if (descending) lines.reverse();
  return lines.join("\n");
}

export function removeDuplicateLines(text: string): string {
  if (!text) return "";
  const lines = String(text).split(/\r?\n/);
  return Array.from(new Set(lines)).join("\n");
}

export function trimLines(text: string): string {
  if (!text) return "";
  return String(text)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .join("\n");
}

export function filterLines(
  text: string,
  pattern: string,
  invert = false,
): string {
  if (!text) return "";
  const regex = new RegExp(pattern);
  const lines = String(text).split(/\r?\n/);
  const filtered = lines.filter((line) => {
    const matches = regex.test(line);
    return invert ? !matches : matches;
  });
  return filtered.join("\n");
}

export function insertSeparator(
  text: string,
  separator = " ",
  mode: "Every Character" | "Every Word" | string = "Every Character",
): string {
  if (!text) return "";
  const sep = separator !== undefined ? separator : " ";
  if (mode === "Every Word") {
    return String(text).split(/\s+/).join(`${sep} `);
  }
  return String(text).split("").join(sep);
}

export function convertCase(text: string, targetCase: string): string {
  if (!text) return "";
  const words = String(text)
    .trim()
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  switch (targetCase) {
    case "UPPERCASE":
      return String(text).toUpperCase();
    case "lowercase":
      return String(text).toLowerCase();
    case "Title Case":
      return words
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(" ");
    case "camelCase":
      return words
        .map((w, i) =>
          i === 0
            ? w.toLowerCase()
            : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(),
        )
        .join("");
    case "PascalCase":
      return words
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join("");
    case "snake_case":
      return words.map((w) => w.toLowerCase()).join("_");
    case "kebab-case":
      return words.map((w) => w.toLowerCase()).join("-");
    case "CONSTANT_CASE":
      return words.map((w) => w.toUpperCase()).join("_");
    default:
      return text;
  }
}
