import type { SampleLanguage } from "../../constants/languages";
import type { SampleDocument } from "./types";

export const WEB_SAMPLES = {
  html: {
    filename: "sample.html",
    content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Scripta HTML5 Showcase</title>
  <style>
    :root {
      --bg: #f8fafc;
      --surface: #ffffff;
      --surface-alt: #f1f5f9;
      --text: #0f172a;
      --muted: #475569;
      --border: #e2e8f0;
      --accent: #059669;
      --accent-soft: #d1fae5;
      --accent-text: #065f46;
      --shadow: 0 4px 16px rgba(15, 23, 42, 0.06);
    }

    [data-theme="dark"] {
      --bg: #0f172a;
      --surface: #1e293b;
      --surface-alt: #0b1220;
      --text: #f1f5f9;
      --muted: #94a3b8;
      --border: #334155;
      --accent: #34d399;
      --accent-soft: rgba(52, 211, 153, 0.14);
      --accent-text: #6ee7b7;
      --shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
    }

    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      padding: 2rem 1.25rem;
      font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
      line-height: 1.6;
      color: var(--text);
      background: var(--bg);
      transition: background 0.2s ease, color 0.2s ease;
    }

    .container {
      max-width: 760px;
      margin: 0 auto;
      display: grid;
      gap: 1.25rem;
    }

    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 1.25rem 1.5rem;
      box-shadow: var(--shadow);
    }

    .hero-top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
    }

    .badge {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      padding: 0.2rem 0.65rem;
      border-radius: 999px;
      background: var(--accent-soft);
      color: var(--accent-text);
      font-size: 0.75rem;
      font-weight: 600;
      letter-spacing: 0.02em;
    }

    h1 {
      margin: 0.65rem 0 0.35rem;
      font-size: 1.75rem;
      line-height: 1.25;
    }

    h2 {
      margin: 0 0 0.75rem;
      font-size: 1.05rem;
      letter-spacing: -0.01em;
    }

    p {
      margin: 0.35rem 0;
      color: var(--muted);
    }

    .btn {
      appearance: none;
      border: 1px solid var(--border);
      background: var(--surface-alt);
      color: var(--text);
      border-radius: 8px;
      padding: 0.45rem 0.85rem;
      font-size: 0.85rem;
      font-weight: 500;
      cursor: pointer;
      transition: border-color 0.15s ease, transform 0.1s ease;
    }

    .btn:hover {
      border-color: var(--accent);
    }

    .btn:active {
      transform: translateY(1px);
    }

    .btn-primary {
      background: var(--accent);
      border-color: var(--accent);
      color: #052e16;
      font-weight: 600;
    }

    .timeline {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 0.55rem;
    }

    .timeline li {
      display: grid;
      grid-template-columns: 72px 1fr;
      gap: 0.75rem;
      padding: 0.5rem 0.75rem;
      border-radius: 8px;
      background: var(--surface-alt);
      font-size: 0.875rem;
    }

    .year {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-weight: 700;
      color: var(--accent);
    }

    .playground-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 1rem;
    }

    .control-box {
      border: 1px dashed var(--border);
      border-radius: 10px;
      padding: 0.9rem;
      display: grid;
      gap: 0.55rem;
      align-content: start;
    }

    .row {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
    }

    input[type="text"] {
      width: 100%;
      padding: 0.45rem 0.65rem;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: var(--bg);
      color: var(--text);
      font-size: 0.875rem;
    }

    input[type="range"] {
      width: 100%;
      accent-color: var(--accent);
    }

    progress {
      width: 100%;
      height: 10px;
      accent-color: var(--accent);
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.85rem;
    }

    th,
    td {
      text-align: left;
      padding: 0.5rem 0.65rem;
      border-bottom: 1px solid var(--border);
    }

    th {
      color: var(--muted);
      font-weight: 600;
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.82em;
      padding: 0.1rem 0.35rem;
      border-radius: 4px;
      background: var(--surface-alt);
      color: var(--accent-text);
    }

    details {
      margin-top: 0.65rem;
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 0.55rem 0.75rem;
      background: var(--surface-alt);
      font-size: 0.875rem;
    }

    summary {
      cursor: pointer;
      font-weight: 600;
    }

    .tips {
      display: grid;
      gap: 0.4rem;
      margin: 0;
      padding-left: 1.1rem;
      font-size: 0.875rem;
      color: var(--muted);
    }

    @media print {
      body {
        background: #ffffff;
        color: #000000;
        padding: 0;
      }
      .card {
        box-shadow: none;
        border-color: #cbd5e1;
        break-inside: avoid;
      }
      .no-print {
        display: none;
      }
    }
  </style>
</head>
<body>
  <main class="container">
    <header class="card">
      <div class="hero-top">
        <span class="badge">● HTML5 Live Preview</span>
        <button id="themeBtn" class="btn no-print" type="button">
          Dark Mode
        </button>
      </div>
      <h1>The Web's Foundation, Live in Scripta</h1>
      <p>
        HTML gives documents structure, CSS adds visual craft, and JavaScript
        brings them to life. Edit any line on the left to see instant updates
        inside this sandboxed preview.
      </p>
    </header>

    <section class="card">
      <h2>A Short History of HTML</h2>
      <ul class="timeline">
        <li><span class="year">1991</span><span>Tim Berners-Lee shares the first 18 HTML tags for linking research papers.</span></li>
        <li><span class="year">1995</span><span>HTML 2.0 standardizes forms, tables, and early web interoperability.</span></li>
        <li><span class="year">1999</span><span>HTML 4.01 separates document semantics from styling via CSS.</span></li>
        <li><span class="year">2014</span><span>HTML5 introduces semantic landmarks, native audio/video, and Canvas.</span></li>
        <li><span class="year">Today</span><span>Evergreen standards power responsive apps right inside your browser.</span></li>
      </ul>
    </section>

    <section class="card">
      <h2>Interactive Playground</h2>
      <div class="playground-grid">
        <div class="control-box">
          <strong>Click Counter</strong>
          <div class="row">
            <button id="incBtn" class="btn btn-primary" type="button">Count: 0</button>
            <button id="resetBtn" class="btn" type="button">Reset</button>
          </div>
          <p id="clickTime" style="font-size: 0.78rem;">Not clicked yet.</p>
        </div>

        <div class="control-box">
          <strong>Live Greeting</strong>
          <input id="nameInput" type="text" placeholder="Type your name..." />
          <p id="greeting" style="font-size: 0.85rem;">Hello, Builder!</p>
        </div>

        <div class="control-box">
          <strong>Native Progress</strong>
          <progress id="progressBar" max="100" value="65"></progress>
          <input id="progressSlider" type="range" min="0" max="100" value="65" />
          <p id="progressLabel" style="font-size: 0.78rem;">65% complete</p>
        </div>
      </div>

      <details>
        <summary>Native Disclosure (&lt;details&gt; &amp; &lt;summary&gt;)</summary>
        <p>
          Expandable sections like this require zero JavaScript—HTML handles
          keyboard support and toggling automatically.
        </p>
      </details>
    </section>

    <section class="card">
      <h2>Handy Semantic Elements</h2>
      <table>
        <thead>
          <tr>
            <th>Tag</th>
            <th>Purpose</th>
          </tr>
        </thead>
        <tbody>
          <tr><td><code>&lt;header&gt;</code> / <code>&lt;main&gt;</code></td><td>Defines page landmarks for readers and screen readers.</td></tr>
          <tr><td><code>&lt;section&gt;</code> / <code>&lt;article&gt;</code></td><td>Groups thematic or self-contained content cleanly.</td></tr>
          <tr><td><code>&lt;details&gt;</code></td><td>Creates built-in collapsible accordions without scripts.</td></tr>
          <tr><td><code>&lt;progress&gt;</code></td><td>Shows task completion with native accessibility roles.</td></tr>
        </tbody>
      </table>
    </section>

    <footer class="card">
      <h2>Tips for HTML in Scripta</h2>
      <ul class="tips">
        <li>Use <strong>Reload</strong> in the preview header to reset script state and timers.</li>
        <li>Click <strong>Open in new window</strong> to test full-viewport layouts outside the split pane.</li>
        <li>Press <strong>Print</strong> to output cleanly using the built-in <code>@media print</code> styles.</li>
        <li>Place a <code>.css</code> tab in the same <strong>TabGroup</strong> to auto-link external styles into this preview.</li>
      </ul>
    </footer>
  </main>

  <script>
    (function () {
      var root = document.documentElement;
      var themeBtn = document.getElementById("themeBtn");
      var isDark = false;

      themeBtn.addEventListener("click", function () {
        isDark = !isDark;
        root.setAttribute("data-theme", isDark ? "dark" : "light");
        themeBtn.textContent = isDark ? "Light Mode" : "Dark Mode";
      });

      var count = 0;
      var incBtn = document.getElementById("incBtn");
      var resetBtn = document.getElementById("resetBtn");
      var clickTime = document.getElementById("clickTime");

      incBtn.addEventListener("click", function () {
        count += 1;
        incBtn.textContent = "Count: " + count;
        clickTime.textContent = "Last click at " + new Date().toLocaleTimeString();
      });

      resetBtn.addEventListener("click", function () {
        count = 0;
        incBtn.textContent = "Count: 0";
        clickTime.textContent = "Counter reset.";
      });

      var nameInput = document.getElementById("nameInput");
      var greeting = document.getElementById("greeting");

      nameInput.addEventListener("input", function () {
        var name = nameInput.value.trim();
        greeting.textContent = "Hello, " + (name || "Builder") + "!";
      });

      var slider = document.getElementById("progressSlider");
      var bar = document.getElementById("progressBar");
      var label = document.getElementById("progressLabel");

      slider.addEventListener("input", function () {
        bar.value = slider.value;
        label.textContent = slider.value + "% complete";
      });
    })();
  </script>
</body>
</html>
`,
  },

  css: {
    filename: "sample.css",
    content: `/* Scripta CSS Sample — Styles for All 4 Built-in HTML Templates */

:root {
  --card-bg: #1e293b;
  --card-border: rgba(148, 163, 184, 0.25);
  --card-ink: #f8fafc;
  --card-muted: #94a3b8;
  --accent: #10b981;
  --accent-soft: hsla(160, 84%, 39%, 0.16);
  --warning: #f59e0b;
  --warning-soft: rgba(245, 158, 11, 0.16);
  --danger: #ef4444;
  --danger-soft: rgba(239, 68, 68, 0.16);
}

/* 1. Card & Media */
.card {
  width: min(360px, 100%);
  display: grid;
  gap: 1rem;
  padding: 1.5rem;
  border-radius: 1rem;
  background-color: var(--card-bg);
  border: 1px solid var(--card-border);
  color: var(--card-ink);
  box-shadow: 0 18px 40px rgba(2, 6, 23, 0.45);
}

.card-header {
  display: grid;
  gap: 0.5rem;
}

.card-header h3 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
  letter-spacing: -0.01em;
}

.tag {
  justify-self: start;
  padding: 0.2rem 0.65rem;
  border-radius: 999px;
  background-color: var(--accent-soft);
  color: #34d399;
  font-size: 0.72rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.card-body p {
  margin: 0 0 0.75rem;
  color: var(--card-muted);
  line-height: 1.6;
  font-size: 0.92rem;
}

.meta {
  display: flex;
  gap: 0.75rem;
  font-size: 0.8rem;
  color: #cbd5e1;
}

.card-footer {
  display: flex;
}

/* 2. Buttons & Badges */
.container {
  display: grid;
  gap: 1rem;
  padding: 1.5rem;
  border-radius: 1rem;
  background-color: var(--card-bg);
  border: 1px solid var(--card-border);
  box-shadow: 0 14px 32px rgba(2, 6, 23, 0.35);
}

.container h2 {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 700;
  color: var(--card-ink);
}

.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.65rem;
}

.btn {
  padding: 0.55rem 1.1rem;
  border: 1px solid transparent;
  border-radius: 0.6rem;
  background-color: var(--accent);
  color: #052e16;
  font-weight: 600;
  font-size: 0.88rem;
  cursor: pointer;
  transition: transform 0.15s ease, background-color 0.15s ease, border-color 0.15s ease;
}

.btn:hover {
  background-color: hsl(160, 72%, 46%);
  transform: translateY(-1px);
}

.btn-primary {
  background-color: var(--accent);
  color: #052e16;
}

.btn-secondary {
  background-color: #334155;
  color: var(--card-ink);
}

.btn-secondary:hover {
  background-color: #475569;
}

.btn-outline {
  background-color: transparent;
  border-color: var(--card-border);
  color: var(--card-ink);
}

.btn-outline:hover {
  background-color: rgba(148, 163, 184, 0.12);
  border-color: var(--accent);
}

.badge {
  display: inline-flex;
  align-items: center;
  padding: 0.25rem 0.7rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  border: 1px solid transparent;
}

.badge-success {
  background-color: var(--accent-soft);
  border-color: rgba(16, 185, 129, 0.35);
  color: #34d399;
}

.badge-warning {
  background-color: var(--warning-soft);
  border-color: rgba(245, 158, 11, 0.35);
  color: #fbbf24;
}

.badge-danger {
  background-color: var(--danger-soft);
  border-color: rgba(239, 68, 68, 0.35);
  color: #f87171;
}

/* 3. Typography Article */
.article {
  max-width: 540px;
  display: grid;
  gap: 0.85rem;
  padding: 1.75rem;
  border-radius: 1rem;
  background-color: var(--card-bg);
  border: 1px solid var(--card-border);
  color: var(--card-ink);
  line-height: 1.65;
}

.article h1 {
  margin: 0;
  font-size: 1.6rem;
  line-height: 1.25;
  letter-spacing: -0.02em;
}

.article p {
  margin: 0;
  color: var(--card-muted);
}

.article .lead {
  font-size: 1.05rem;
  color: #e2e8f0;
}

.article blockquote {
  margin: 0.25rem 0;
  padding: 0.65rem 1rem;
  border-left: 3px solid var(--accent);
  background-color: var(--accent-soft);
  border-radius: 0 0.5rem 0.5rem 0;
  font-style: italic;
  color: #d1fae5;
}

.article .link {
  justify-self: start;
  color: #34d399;
  font-weight: 600;
  text-decoration: none;
  border-bottom: 1px solid transparent;
  transition: border-color 0.15s ease;
}

.article .link:hover {
  border-bottom-color: #34d399;
}

/* 4. Clean Canvas */
.canvas {
  display: grid;
  place-items: center;
  padding: 2rem;
}

.box {
  width: 160px;
  height: 160px;
  display: grid;
  place-items: center;
  border-radius: 1.25rem;
  background: linear-gradient(135deg, #10b981, #0ea5e9);
  color: #052e16;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-weight: 700;
  font-size: 1rem;
  box-shadow: 0 20px 40px rgba(16, 185, 129, 0.28);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.box:hover {
  transform: translateY(-4px) scale(1.03);
  box-shadow: 0 24px 48px rgba(14, 165, 233, 0.35);
}
`,
  },

  svg: {
    filename: "sample.svg",
    content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="320" height="180">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#1e293b" />
    </linearGradient>
    <linearGradient id="accent" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#10b981" />
      <stop offset="100%" stop-color="#38bdf8" />
    </linearGradient>
  </defs>

  <rect width="320" height="180" rx="16" fill="url(#bg)" />
  <circle cx="80" cy="90" r="36" fill="none" stroke="url(#accent)" stroke-width="6" />
  <path d="M64 90 L76 102 L98 78" fill="none" stroke="#10b981" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
  <text x="136" y="84" fill="#f8fafc" font-family="system-ui, sans-serif" font-size="20" font-weight="700">
    Scripta SVG
  </text>
  <text x="136" y="108" fill="#94a3b8" font-family="system-ui, sans-serif" font-size="12">
    Scalable Vector Preview
  </text>
</svg>
`,
  },

  mermaid: {
    filename: "sample.mmd",
    content: `flowchart LR
    subgraph Input["Input & Editing"]
        A(["Open File or Sample"]) --> B["CodeMirror 6 Editor"]
        B --> C{"Detect Language"}
    end

    subgraph Preview["Live Preview"]
        D["Markdown + KaTeX"]
        E["Mermaid / SVG"]
        F["LaTeX Typesetting"]
        G["CSV / JSON Table"]
    end

    subgraph Runners["Code Runners"]
        H["JS / TS Console Worker"]
        I["Python (Pyodide WASM)"]
    end

    subgraph Storage["Persistence & Export"]
        J[("IndexedDB Session")]
        K(["Export / Save to Disk"])
    end

    C -->|".md"| D
    C -->|".mmd / .svg"| E
    C -->|".tex"| F
    C -->|".csv / .json"| G
    C -->|".js / .ts"| H
    C -->|".py"| I

    D & E & F & G & H & I --> K
    B -.->|"auto-save (1s)"| J

%% Other Mermaid diagram types you can try in Scripta:
%% sequenceDiagram, classDiagram, stateDiagram-v2, erDiagram,
%% gantt, pie, mindmap, timeline, xychart-beta, gitGraph, quadrantChart
`,
  },
} satisfies Partial<Record<SampleLanguage, SampleDocument>>;
