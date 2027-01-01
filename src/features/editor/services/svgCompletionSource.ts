import {
  snippetCompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
  type CompletionSource,
} from "@codemirror/autocomplete";

const SVG_TAG_COMPLETIONS: readonly Completion[] = [
  snippetCompletion(
    'svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 #{100} #{100}" width="#{100}" height="#{100}">\n  #{}\n</svg>',
    { label: "svg", type: "class", detail: "SVG root element", boost: 9 },
  ),
  snippetCompletion("g>\n  #{}\n</g>", {
    label: "g",
    type: "class",
    detail: "Group container",
    boost: 9,
  }),
  snippetCompletion("defs>\n  #{}\n</defs>", {
    label: "defs",
    type: "class",
    detail: "Reusable definitions",
    boost: 9,
  }),
  snippetCompletion('path d="#{M0 0}" fill="#{none}" stroke="#{currentColor}" />', {
    label: "path",
    type: "class",
    detail: "Vector path",
    boost: 9,
  }),
  snippetCompletion('rect x="#{0}" y="#{0}" width="#{100}" height="#{60}" rx="#{4}" />', {
    label: "rect",
    type: "class",
    detail: "Rectangle shape",
    boost: 9,
  }),
  snippetCompletion('circle cx="#{50}" cy="#{50}" r="#{25}" />', {
    label: "circle",
    type: "class",
    detail: "Circle shape",
    boost: 9,
  }),
  snippetCompletion('ellipse cx="#{50}" cy="#{50}" rx="#{40}" ry="#{25}" />', {
    label: "ellipse",
    type: "class",
    detail: "Ellipse shape",
    boost: 8,
  }),
  snippetCompletion('line x1="#{0}" y1="#{0}" x2="#{100}" y2="#{100}" stroke="#{currentColor}" />', {
    label: "line",
    type: "class",
    detail: "Straight line segment",
    boost: 8,
  }),
  snippetCompletion('polygon points="#{50,5 95,90 5,90}" />', {
    label: "polygon",
    type: "class",
    detail: "Closed polygon",
    boost: 8,
  }),
  snippetCompletion('polyline points="#{0,50 40,20 80,60}" fill="none" stroke="#{currentColor}" />', {
    label: "polyline",
    type: "class",
    detail: "Open polyline",
    boost: 8,
  }),
  snippetCompletion('text x="#{0}" y="#{16}" fill="#{currentColor}">#{Label}</text>', {
    label: "text",
    type: "class",
    detail: "Text element",
    boost: 8,
  }),
  snippetCompletion('tspan dx="#{0}" dy="#{0}">#{Text}</tspan>', {
    label: "tspan",
    type: "class",
    detail: "Inline text span",
    boost: 7,
  }),
  snippetCompletion(
    'linearGradient id="#{grad}" x1="0%" y1="0%" x2="100%" y2="0%">\n  <stop offset="0%" stop-color="#{}" />\n  <stop offset="100%" stop-color="#{}" />\n</linearGradient>',
    { label: "linearGradient", type: "class", detail: "Linear gradient paint server", boost: 9 },
  ),
  snippetCompletion(
    'radialGradient id="#{rgrad}" cx="50%" cy="50%" r="50%">\n  <stop offset="0%" stop-color="#{}" />\n  <stop offset="100%" stop-color="#{}" />\n</radialGradient>',
    { label: "radialGradient", type: "class", detail: "Radial gradient paint server", boost: 8 },
  ),
  snippetCompletion('stop offset="#{0%}" stop-color="#{}" />', {
    label: "stop",
    type: "class",
    detail: "Gradient color stop",
    boost: 8,
  }),
  snippetCompletion('clipPath id="#{clip}">\n  #{}\n</clipPath>', {
    label: "clipPath",
    type: "class",
    detail: "Clipping path",
    boost: 8,
  }),
  snippetCompletion('mask id="#{mask}">\n  #{}\n</mask>', {
    label: "mask",
    type: "class",
    detail: "Alpha/luminance mask",
    boost: 7,
  }),
  snippetCompletion('filter id="#{filter}">\n  #{}\n</filter>', {
    label: "filter",
    type: "class",
    detail: "Filter effects container",
    boost: 7,
  }),
  snippetCompletion('feGaussianBlur in="SourceGraphic" stdDeviation="#{4}" />', {
    label: "feGaussianBlur",
    type: "class",
    detail: "Gaussian blur filter",
    boost: 7,
  }),
  snippetCompletion('feDropShadow dx="#{0}" dy="#{2}" stdDeviation="#{3}" flood-opacity="#{0.3}" />', {
    label: "feDropShadow",
    type: "class",
    detail: "Drop shadow filter",
    boost: 7,
  }),
  snippetCompletion('use href="##{id}" />', {
    label: "use",
    type: "class",
    detail: "Reuse defined element",
    boost: 8,
  }),
  snippetCompletion('symbol id="#{sym}" viewBox="0 0 #{24} #{24}">\n  #{}\n</symbol>', {
    label: "symbol",
    type: "class",
    detail: "Reusable symbol definition",
    boost: 7,
  }),
  snippetCompletion(
    'pattern id="#{pat}" width="#{10}" height="#{10}" patternUnits="userSpaceOnUse">\n  #{}\n</pattern>',
    { label: "pattern", type: "class", detail: "Repeating fill pattern", boost: 7 },
  ),
  snippetCompletion('image href="#{}" x="#{0}" y="#{0}" width="#{100}" height="#{100}" />', {
    label: "image",
    type: "class",
    detail: "Embedded raster/vector image",
    boost: 7,
  }),
  snippetCompletion("marker id=\"#{arrow}\" viewBox=\"0 0 10 10\" refX=\"5\" refY=\"5\" markerWidth=\"6\" markerHeight=\"6\" orient=\"auto-start-reverse\">\n  #{}\n</marker>", {
    label: "marker",
    type: "class",
    detail: "Path start/end marker",
    boost: 7,
  }),
  snippetCompletion("title>#{Accessible Title}</title>", {
    label: "title",
    type: "class",
    detail: "Accessible title",
    boost: 7,
  }),
  snippetCompletion("desc>#{Description}</desc>", {
    label: "desc",
    type: "class",
    detail: "Accessible description",
    boost: 7,
  }),
];

const SVG_ATTR_BY_TAG: Readonly<Record<string, readonly string[]>> = {
  svg: ["xmlns", "viewBox", "width", "height", "preserveAspectRatio", "fill"],
  rect: ["x", "y", "width", "height", "rx", "ry"],
  circle: ["cx", "cy", "r"],
  ellipse: ["cx", "cy", "rx", "ry"],
  line: ["x1", "y1", "x2", "y2"],
  path: ["d", "pathLength"],
  polygon: ["points"],
  polyline: ["points"],
  text: [
    "x",
    "y",
    "dx",
    "dy",
    "text-anchor",
    "dominant-baseline",
    "font-family",
    "font-size",
    "font-weight",
    "letter-spacing",
  ],
  tspan: ["x", "y", "dx", "dy", "font-size", "font-weight", "fill"],
  linearGradient: ["id", "x1", "y1", "x2", "y2", "gradientUnits", "gradientTransform"],
  radialGradient: ["id", "cx", "cy", "r", "fx", "fy", "gradientUnits", "gradientTransform"],
  stop: ["offset", "stop-color", "stop-opacity"],
  clipPath: ["id", "clipPathUnits"],
  mask: ["id", "maskUnits", "x", "y", "width", "height"],
  filter: ["id", "x", "y", "width", "height", "filterUnits"],
  feGaussianBlur: ["in", "stdDeviation", "result"],
  feDropShadow: ["dx", "dy", "stdDeviation", "flood-color", "flood-opacity"],
  use: ["href", "x", "y", "width", "height"],
  symbol: ["id", "viewBox", "preserveAspectRatio"],
  pattern: ["id", "x", "y", "width", "height", "patternUnits", "patternTransform"],
  image: ["href", "x", "y", "width", "height", "preserveAspectRatio"],
  g: ["id", "transform", "opacity", "clip-path", "mask", "filter"],
  defs: [],
};

const SVG_COMMON_ATTRS: readonly string[] = [
  "id",
  "class",
  "style",
  "fill",
  "fill-opacity",
  "fill-rule",
  "stroke",
  "stroke-width",
  "stroke-opacity",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-dasharray",
  "stroke-dashoffset",
  "opacity",
  "transform",
  "clip-path",
  "mask",
  "filter",
  "vector-effect",
  "preserveAspectRatio",
  "viewBox",
  "role",
  "aria-label",
];

function collectDocumentIds(docText: string): string[] {
  const ids = new Set<string>();
  const re = /\bid\s*=\s*["']([^"']+)["']/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(docText)) !== null) {
    const id = match[1].trim();
    if (id) ids.add(id);
  }
  return Array.from(ids);
}

function getEnclosingOpenTag(textBeforeCursor: string): {
  tagName: string;
  insideQuote: boolean;
} | null {
  const lastOpen = textBeforeCursor.lastIndexOf("<");
  const lastClose = textBeforeCursor.lastIndexOf(">");
  if (lastOpen === -1 || lastOpen < lastClose) return null;

  const fragment = textBeforeCursor.slice(lastOpen + 1);
  if (fragment.startsWith("/") || fragment.startsWith("!") || fragment.startsWith("?")) {
    return null;
  }

  const tagMatch = /^([A-Za-z][A-Za-z0-9:_-]*)\s/.exec(fragment);
  if (!tagMatch) return null;

  // Count quotes to skip attribute completion inside quoted values
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < fragment.length; i++) {
    const ch = fragment[i];
    if (ch === '"' && !inSingle) inDouble = !inDouble;
    else if (ch === "'" && !inDouble) inSingle = !inSingle;
  }

  return {
    tagName: tagMatch[1],
    insideQuote: inSingle || inDouble,
  };
}

function makeAttrCompletion(name: string, boost: number): Completion {
  return snippetCompletion(`${name}="#{}"`, {
    label: name,
    type: "property",
    detail: "SVG attribute",
    boost,
  });
}

/**
 * Context-aware SVG CompletionSource (zero dependencies) for standalone `.svg` tabs:
 * - Dynamic `#id` suggestions inside `url(#...)` and `href="#..."`
 * - Core SVG elements after `<`
 * - Tag-specific + presentation attributes inside open SVG tags
 */
export const svgCompletionSource: CompletionSource = (
  context: CompletionContext,
): CompletionResult | null => {
  const textBefore = context.state.doc.sliceString(0, context.pos);

  // 1. Dynamic url(#id) / href="#id" references
  const refMatch = context.matchBefore(/(?:url\(\s*['"]?|href\s*=\s*['"])#[A-Za-z0-9_.:-]*$/i);
  if (refMatch) {
    const hashIdx = refMatch.text.lastIndexOf("#");
    const ids = collectDocumentIds(context.state.doc.toString());
    if (ids.length === 0) return null;
    return {
      from: refMatch.from + hashIdx + 1,
      options: ids.map((id) => ({
        label: id,
        type: "variable",
        detail: "SVG element id",
        boost: 10,
      })),
      validFor: /^[A-Za-z0-9_.:-]*$/,
    };
  }

  // 2. SVG element tag names after `<`
  const tagMatch = context.matchBefore(/<[A-Za-z][A-Za-z0-9]*$/);
  if (tagMatch) {
    return {
      from: tagMatch.from + 1,
      options: [...SVG_TAG_COMPLETIONS],
      validFor: /^[A-Za-z0-9]*$/,
    };
  }

  // 3. Attribute completion inside an open tag (outside quoted values)
  const openTag = getEnclosingOpenTag(textBefore);
  if (openTag && !openTag.insideQuote) {
    const attrWord = context.matchBefore(/[A-Za-z_:][A-Za-z0-9_:.-]*$/);
    if (!attrWord && !context.explicit) return null;

    const tagSpecific = SVG_ATTR_BY_TAG[openTag.tagName] ?? [];
    const seen = new Set<string>();
    const options: Completion[] = [];

    for (const attr of tagSpecific) {
      seen.add(attr);
      options.push(makeAttrCompletion(attr, 8));
    }
    for (const attr of SVG_COMMON_ATTRS) {
      if (!seen.has(attr)) {
        options.push(makeAttrCompletion(attr, 4));
      }
    }

    return {
      from: attrWord ? attrWord.from : context.pos,
      options,
      validFor: /^[A-Za-z0-9_:.-]*$/,
    };
  }

  if (context.explicit && textBefore.endsWith("<")) {
    return {
      from: context.pos,
      options: [...SVG_TAG_COMPLETIONS],
    };
  }

  return null;
};
