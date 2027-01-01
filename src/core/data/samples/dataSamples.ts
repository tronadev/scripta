import type { SampleLanguage } from "../../constants/languages";
import type { SampleDocument } from "./types";

export const DATA_SAMPLES = {
  csv: {
    filename: "sample.csv",
    content: `id,name,role,department,location,score,joined_date,active,notes
1,Alice Nguyen,Staff Engineer,Platform,"Hanoi, Vietnam",96.5,2021-03-15,true,"Led ""Core API"" migration 🚀"
2,Bao Tran,Product Designer,Design,"Ho Chi Minh City, Vietnam",91.0,2022-01-10,true,"Design system owner"
3,Charlie Kim,Data Scientist,Analytics,"Seoul, South Korea",88.4,2020-08-22,true,"Forecasting & SQL models"
4,Diana Patel,QA Lead,Quality,"London, UK",94.2,2019-11-04,false,"On leave 🌴"
5,Ethan Pham,DevOps Engineer,Infrastructure,"Singapore, SG",90.8,2021-06-18,true,"CI/CD & observability"
6,Fiona Chen,Frontend Engineer,Web,"Taipei, Taiwan",95.1,2022-04-01,true,"Accessibility champion ⭐"
7,Minh Tuấn,Backend Engineer,Platform,"Hanoi, Vietnam",89.7,2023-02-14,true,
8,Ngọc Anh,UX Researcher,Design,"Da Nang, Vietnam",92.3,2022-09-05,true,"User interviews & usability"
9,Gabriel Silva,Security Engineer,Infrastructure,"Sao Paulo, Brazil",97.0,2020-05-12,true,"Zero-trust & Vault audit"
10,Hannah Brooks,Technical Writer,Docs,"Austin, USA",86.5,2023-07-03,true,"Docs, guides & release notes"
11,Đức Hòa,SRE,Infrastructure,"Hanoi, Vietnam",93.6,2021-10-19,true,null
12,Isabella Rossi,Product Manager,Product,"Milan, Italy",90.2,2020-02-28,true,"Roadmap & metrics"
13,Jack Wilson,Mobile Engineer,Mobile,"Sydney, Australia",84.9,2023-01-23,true,"PWA & offline sync"
14,Hồng Nhung,QA Engineer,Quality,"Ho Chi Minh City, Vietnam",88.0,2022-06-30,true,"Regression & e2e suites"
15,Kenji Sato,Systems Architect,Platform,"Tokyo, Japan",98.2,2018-09-10,true,"Mentor ⭐"
16,Laura Meyer,Data Analyst,Analytics,"Berlin, Germany",85.7,2023-04-17,false,"Contract ended"
17,Lucas Martin,Frontend Engineer,Web,"Paris, France",91.8,2021-12-01,true,"Editor performance"
18,Maya Nair,AI Engineer,Analytics,"Bengaluru, India",94.9,2022-03-21,true,"Search & ranking"
19,Quốc Bảo,Fullstack Engineer,Web,"Ho Chi Minh City, Vietnam",87.3,2023-08-09,true,
20,Noah Davis,Release Manager,Quality,"Toronto, Canada",89.1,2020-11-16,true,"""Ship weekly"" policy"
21,Olivia Garcia,Product Designer,Design,"Madrid, Spain",93.0,2021-05-24,true,"Dark & light themes"
22,Phương Thảo,HR Partner,Operations,"Hanoi, Vietnam",90.5,2022-08-15,true,"Onboarding & culture"
23,Rafael Costa,Database Engineer,Platform,"Lisbon, Portugal",95.8,2019-07-08,true,"IndexedDB & migrations"
24,Sakura Tanaka,Localization Lead,Docs,"Tokyo, Japan",92.7,2021-04-12,true,"i18n (EN, VI, JP)"
25,Samuel Lee,Security Analyst,Infrastructure,"Singapore, SG",88.9,2023-05-29,true,null
26,Sofia Novak,QA Automation,Quality,"Prague, Czechia",91.4,2022-10-10,true,"Vitest & Playwright"
27,Tuấn Kiệt,DevOps Engineer,Infrastructure,"Da Nang, Vietnam",86.2,2023-03-06,true,"Docker & caching"
28,Thanh Hà,Content Strategist,Docs,"Hanoi, Vietnam",89.9,2021-09-20,false,"Sabbatical"
29,Victor Hugo,Backend Engineer,Platform,"Lyon, France",94.1,2020-04-06,true,"Sync engine"
30,Wendy Zhao,Data Engineer,Analytics,"Shanghai, China",92.0,2021-08-02,true,"ETL pipelines"
31,Xavier Lopez,Mobile Designer,Mobile,"Barcelona, Spain",87.6,2022-11-28,true,"Touch gestures"
32,Yuki Mori,Frontend Engineer,Web,"Osaka, Japan",90.3,2023-06-12,true,"Canvas & SVG preview"
33,Anh Khoa,Platform Engineer,Platform,"Ho Chi Minh City, Vietnam",93.4,2020-12-07,true,"Bundling & perf"
34,Bella Scott,Customer Success,Operations,"New York, USA",88.5,2022-02-21,true,"Enterprise support"
35,Caleb Wright,QA Engineer,Quality,"Dublin, Ireland",83.8,2023-09-04,true,
36,Diệp Chi,UI Engineer,Web,"Hanoi, Vietnam",94.6,2021-07-19,true,"Design tokens"
37,Emil Lindqvist,Staff SRE,Infrastructure,"Stockholm, Sweden",96.1,2019-03-11,true,"99.99% uptime target"
38,Farah Ali,Product Manager,Product,"Dubai, UAE",91.2,2022-05-16,true,"Growth & retention"
39,Gia Huy,Backend Engineer,Platform,"Can Tho, Vietnam",86.9,2023-10-02,false,"Transferred team"
40,Grace Park,Brand Designer,Design,"Seoul, South Korea",92.8,2021-02-08,true,"Icons & typography"
41,Henry Adams,Tech Lead,Web,"Seattle, USA",97.4,2018-11-19,true,"CodeMirror 6 architecture"
42,Khánh Linh,Data Analyst,Analytics,"Hanoi, Vietnam",90.1,2022-07-25,true,"Cohort reports"
43,Liam O'Connor,Platform Engineer,Platform,"Dublin, Ireland",88.2,2023-01-09,true,"Worker pools"
44,Lan Anh,Technical Writer,Docs,"Ho Chi Minh City, Vietnam",91.9,2021-11-01,true,"Sample documents ✨"
45,Mateo Ruiz,Security Engineer,Infrastructure,"Bogota, Colombia",93.3,2020-06-15,true,"Key rotation"
46,Mina Cho,Product Analyst,Product,"Seoul, South Korea",87.1,2022-12-12,true,null
47,Nam Phong,Frontend Engineer,Web,"Da Nang, Vietnam",89.5,2023-04-03,true,"Mermaid & LaTeX UI"
48,Nadia Hassan,Operations Lead,Operations,"Cairo, Egypt",92.4,2020-10-26,true,"Vendor & tooling"
49,Oscar Berg,Data Architect,Analytics,"Oslo, Norway",95.0,2019-05-20,true,"Schema governance"
50,Bảo Ngọc,UX Designer,Design,"Ho Chi Minh City, Vietnam",90.7,2022-04-18,true,"Motion & micro-interactions"
51,Peter Novak,QA Engineer,Quality,"Vienna, Austria",85.3,2023-11-13,true,"Smoke tests"
52,Quinn Taylor,Release Engineer,Infrastructure,"Vancouver, Canada",91.6,2021-01-25,true,"Automated builds"
53,Rina Sato,Frontend Engineer,Web,"Tokyo, Japan",94.0,2022-08-29,true,"Keyboard shortcuts"
54,Sơn Tùng,Mobile Engineer,Mobile,"Hanoi, Vietnam",88.8,2023-02-27,false,"Moved to advisory"
55,Tessa White,Engineering Manager,Platform,"San Francisco, USA",96.9,2019-08-12,true,"Team health & hiring"
`,
  },

  json: {
    filename: "sample.json",
    content: `{
  "name": "scripta-sample-config",
  "version": "1.4.0",
  "editor": {
    "tabSize": 2,
    "wordWrap": true,
    "minimap": false
  },
  "languages": [
    {
      "id": "markdown",
      "label": "Markdown",
      "preview": true,
      "runnable": false,
      "priority": 1,
      "extensions": [".md", ".markdown"],
      "meta": { "engine": "marked", "math": true },
      "notes": null
    },
    {
      "id": "javascript",
      "label": "JavaScript",
      "preview": true,
      "runnable": true,
      "priority": 2,
      "extensions": [".js", ".mjs"],
      "meta": { "engine": "worker", "sandbox": true },
      "notes": "Console runner with table & timing"
    },
    {
      "id": "typescript",
      "label": "TypeScript",
      "preview": true,
      "runnable": true,
      "priority": 3,
      "extensions": [".ts", ".mts"],
      "meta": { "engine": "stripper", "types": true },
      "notes": ""
    },
    {
      "id": "python",
      "label": "Python",
      "preview": true,
      "runnable": true,
      "priority": 4,
      "extensions": [".py"],
      "meta": { "engine": "pyodide", "wasm": true },
      "notes": "In-browser Python runtime"
    },
    {
      "id": "latex",
      "label": "LaTeX",
      "preview": true,
      "runnable": false,
      "priority": 5,
      "extensions": [".tex"],
      "meta": { "engine": "katex", "outline": true },
      "notes": { "sections": true, "refs": true, "toc": { "maxDepth": 3 } }
    },
    {
      "id": "mermaid",
      "label": "Mermaid",
      "preview": true,
      "runnable": false,
      "priority": 6,
      "extensions": [".mmd", ".mermaid"],
      "meta": { "engine": "mermaid", "export": "svg/png" },
      "notes": "Flowcharts, sequence & ER diagrams"
    }
  ],
  "shortcuts": [
    { "action": "New File", "binding": "Alt+N", "category": "File" },
    { "action": "Find & Replace", "binding": "Ctrl+F", "category": "Edit" },
    { "action": "Go to Line", "binding": "Ctrl+G", "category": "Edit" },
    { "action": "Toggle Bookmark", "binding": "Ctrl+F2", "category": "Edit" }
  ],
  "metadata": {
    "author": "Scripta",
    "license": "MIT",
    "localFirst": true
  }
}
`,
  },

  // @TODO: May support in the future (live preview)
  xml: {
    filename: "sample.xml",
    content: `<?xml version="1.0" encoding="UTF-8"?>
<catalog>
  <book id="bk101">
    <author>Gambardella, Matthew</author>
    <title>XML Developer's Guide</title>
    <genre>Computer</genre>
    <price>44.95</price>
  </book>
</catalog>
`,
  },

  // @TODO: May support in the future (syntax highlighting & live preview)
  yaml: {
    filename: "sample.yaml",
    content: `# Scripta YAML Sample
name: scripta-app
version: 1.0.0
settings:
  theme: dark
  tabSize: 2
  wordWrap: true
features:
  - markdown
  - mermaid
  - latex
`,
  },
} satisfies Partial<Record<SampleLanguage, SampleDocument>>;
