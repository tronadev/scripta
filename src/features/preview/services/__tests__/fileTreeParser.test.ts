import { describe, it, expect } from "vitest";
import {
  isLikelyFileTree,
  parseFileTree,
  shouldRenderAsFileTree,
  splitNameAndComment,
} from "../fileTreeParser";

describe("fileTreeParser", () => {
  describe("splitNameAndComment", () => {
    it("extracts # and // inline comments preceded by whitespace", () => {
      expect(splitNameAndComment("src/   # source code")).toEqual({
        name: "src/",
        comment: "source code",
      });
      expect(splitNameAndComment("index.ts // entry point")).toEqual({
        name: "index.ts",
        comment: "entry point",
      });
    });

    it("preserves filenames containing # without preceding whitespace", () => {
      expect(splitNameAndComment("#notes.md")).toEqual({ name: "#notes.md" });
      expect(splitNameAndComment("C#")).toEqual({ name: "C#" });
      expect(splitNameAndComment("file.ts #")).toEqual({ name: "file.ts #" });
    });
  });

  describe("parseFileTree", () => {
    it("parses Linux/macOS Unicode box-drawing trees with inline comments", () => {
      const input = [
        "my-app/",
        "├── src/",
        "│   ├── App.tsx # root component",
        "│   └── utils.ts // helpers",
        "├── Dockerfile",
        "├── LICENSE",
        "└── package.json",
        "2 directories, 5 files",
      ].join("\n");

      const result = parseFileTree(input);
      expect(result).not.toBeNull();
      expect(result?.detectedStyle).toBe("unicode");
      expect(result?.stats).toEqual({ folders: 2, files: 5 });

      const root = result!.nodes[0];
      expect(root.name).toBe("my-app");
      expect(root.kind).toBe("folder");
      expect(root.children.map((c) => c.name)).toEqual([
        "src",
        "Dockerfile",
        "LICENSE",
        "package.json",
      ]);
      // Extensionless files stay files
      expect(root.children[1].kind).toBe("file");
      expect(root.children[2].kind).toBe("file");
      // Comments preserved
      expect(root.children[0].children[0].comment).toBe("root component");
      expect(root.children[0].children[1].comment).toBe("helpers");
    });

    it("parses rootless Unicode trees", () => {
      const input = [
        "├── src/",
        "│   └── index.ts",
        "└── README.md",
      ].join("\n");

      const result = parseFileTree(input);
      expect(result).not.toBeNull();
      expect(result?.nodes).toHaveLength(2);
      expect(result?.nodes[0].name).toBe("src");
      expect(result?.nodes[0].children[0].name).toBe("index.ts");
      expect(result?.nodes[1].name).toBe("README.md");
    });

    it("parses Linux ASCII trees (`|--`, `` `-- ``)", () => {
      const input = [
        "project/",
        "|-- src/",
        "|   `-- main.go",
        "`-- go.mod",
      ].join("\n");

      const result = parseFileTree(input);
      expect(result).not.toBeNull();
      expect(result?.detectedStyle).toBe("ascii");
      expect(result?.stats).toEqual({ folders: 2, files: 2 });
      expect(result?.nodes[0].children[0].children[0].name).toBe("main.go");
    });

    it("parses Windows `tree /F /A` output with preamble and guide spacers", () => {
      const input = [
        "Folder PATH listing for volume Data",
        "Volume serial number is 1234-5678",
        "C:.",
        "|   package.json",
        "|   README.md",
        "|",
        "+---src",
        "|   |   App.tsx",
        "|   |",
        "|   +---components",
        "|   |       Button.tsx",
        "|   |",
        "|   \\---utils",
        "|           math.ts",
        "|",
        "\\---public",
        "        index.html",
      ].join("\n");

      const result = parseFileTree(input);
      expect(result).not.toBeNull();
      expect(result?.detectedStyle).toBe("ascii");
      expect(result?.stats).toEqual({ folders: 5, files: 6 });

      const root = result!.nodes[0];
      expect(root.name).toBe("C:.");
      expect(root.kind).toBe("folder");
      expect(root.children.map((c) => c.name)).toEqual([
        "package.json",
        "README.md",
        "src",
        "public",
      ]);

      const src = root.children[2];
      expect(src.kind).toBe("folder");
      expect(src.children.map((c) => c.name)).toEqual([
        "App.tsx",
        "components",
        "utils",
      ]);
      expect(src.children[1].children[0].name).toBe("Button.tsx");
      expect(src.children[2].children[0].name).toBe("math.ts");
      expect(root.children[3].children[0].name).toBe("index.html");
    });

    it("handles mixed Unicode connector widths at the same prefix depth as siblings", () => {
      const input = [
        "src/",
        "├── a.ts",
        "└─ b.ts",
      ].join("\n");

      const result = parseFileTree(input);
      expect(result?.nodes[0].children.map((c) => c.name)).toEqual([
        "a.ts",
        "b.ts",
      ]);
    });

    it("parses indentation-only trees only when allowIndentOnly is true", () => {
      const input = [
        "app/",
        "  components/",
        "    - Button.tsx",
        "  index.ts",
      ].join("\n");

      expect(parseFileTree(input)).toBeNull();
      const result = parseFileTree(input, { allowIndentOnly: true });
      expect(result).not.toBeNull();
      expect(result?.detectedStyle).toBe("indent");
      expect(result?.nodes[0].children[0].children[0].name).toBe("Button.tsx");
      expect(result?.nodes[0].children[1].name).toBe("index.ts");
    });
  });

  describe("auto-detection & shouldRenderAsFileTree", () => {
    it("auto-detects unlabeled and text blocks containing Unicode/ASCII trees", () => {
      const unicodeTree = [
        "src/",
        "├── app.ts",
        "└── lib/",
        "    └── helper.ts",
      ].join("\n");
      const winTree = [
        "C:.",
        "|   a.txt",
        "+---sub",
        "|       b.txt",
        "\\---end",
        "        c.txt",
      ].join("\n");

      expect(isLikelyFileTree(unicodeTree)).toBe(true);
      expect(isLikelyFileTree(winTree)).toBe(true);
      expect(shouldRenderAsFileTree("", unicodeTree)).toBe(true);
      expect(shouldRenderAsFileTree("text", winTree)).toBe(true);
    });

    it("rejects Markdown tables, prose, single connector lines, and code languages", () => {
      const table = [
        "| Name | Value |",
        "| --- | --- |",
        "| a | 1 |",
        "| b | 2 |",
      ].join("\n");
      const prose = "Just a normal paragraph\nwith two lines of text.";
      const singleLine = "├── only-one-line.ts";
      const indentOnly = "src/\n  index.ts\n  utils.ts";

      expect(isLikelyFileTree(table)).toBe(false);
      expect(isLikelyFileTree(prose)).toBe(false);
      expect(isLikelyFileTree(singleLine)).toBe(false);
      expect(shouldRenderAsFileTree("", indentOnly)).toBe(false);
      expect(shouldRenderAsFileTree("tree", indentOnly)).toBe(true);
      expect(shouldRenderAsFileTree("ts", "├── a\n└── b")).toBe(false);
    });
  });
});
