# mcp-server-appstore

> **Model Context Protocol (MCP) Server** letting AI coding agents (**Antigravity**, **Claude Desktop**, **Claude Code**, **Cursor**, **Windsurf**) query live **Apple App Store** & **Google Play** ratings, version parity drift, sentiment-tagged customer reviews, and Markdown release reports — with **zero paid API keys**.

[![CI](https://github.com/MIshaqButt/mcp-server-appstore/actions/workflows/ci.yml/badge.svg)](https://github.com/MIshaqButt/mcp-server-appstore/actions/workflows/ci.yml)
[![MCP](https://img.shields.io/badge/MCP-Model_Context_Protocol-00D2FF?style=flat)](https://modelcontextprotocol.io/)
[![Node.js 20+](https://img.shields.io/badge/Node.js-20%2B-10B981?logo=node.js&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-10B981.svg)](./LICENSE)

---

## Why `mcp-server-appstore`?

Mobile engineering teams using AI agents constantly want to ask their IDE assistant:
- *"Check if our iOS and Android versions are aligned on the stores right now."*
- *"Pull the latest 15 App Store reviews and flag any `#crash` or `#login` complaints."*
- *"Compare our rating against 3 competitors and generate a Markdown telemetry table for our GitHub Release."*

`mcp-server-appstore` connects your AI agent directly to live Apple App Store & Google Play telemetry over standard MCP `stdio` — no paid App Store Connect / Play Console credentials required.

---

## Architecture

```mermaid
flowchart LR
    Agent["AI Agent<br/>(Antigravity · Claude · Cursor)"] <-->|MCP stdio JSON-RPC| Server["mcp-server-appstore<br/>(6 Typed Zod Tools)"]
    Server --> Apple["Apple iTunes Lookup API<br/>+ Search + RSS Reviews"]
    Server --> Play["Google Play Store<br/>Metadata Parser"]
    Server --> Engine["Parity & Sentiment Engine<br/>(Version Drift + #crash Tagging)"]
```

---

## Available MCP Tools (6)

| Tool | Description |
| :--- | :--- |
| `lookup_ios_app` | Live Apple App Store metadata (rating, review count, version, release notes, min OS, file size) by Track ID, bundle ID, or URL. |
| `lookup_android_app` | Live Google Play metadata (title, developer, rating, review count, install tier, genre, version) by package name or URL. |
| `search_ios_apps` | Search Apple App Store catalog by keyword & country (`limit` 1–20) for competitor & ASO research. |
| `get_ios_reviews` | Fetch recent App Store RSS customer reviews with automatic `positive` / `neutral` / `issue` sentiment & keyword tagging (`#crash`, `#login`, `#battery`). |
| `compare_store_parity` | Compare iOS vs. Android listings side-by-side to detect major.minor version drift & rating delta. |
| `generate_release_report` | Generate a formatted Markdown fleet telemetry report ready for GitHub Releases or Slack. |

---

## Quick Start

```bash
git clone https://github.com/MIshaqButt/mcp-server-appstore.git
cd mcp-server-appstore
npm install
npm run build
```

### Add to Antigravity / Claude Desktop / Cursor (`mcp_config.json`)

```json
{
  "mcpServers": {
    "appstore": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-server-appstore/dist/index.js"]
    }
  }
}
```

### Example Prompts in Your AI IDE
- *"Use `compare_store_parity` for WhatsApp (`iosId: 310633997`, `androidPackage: com.whatsapp`) and summarize any version drift."*
- *"Run `get_ios_reviews` on `1232780281` (Notion) and list every `issue` review mentioning lag or login."*
- *"Use `generate_release_report` for WhatsApp, Spotify, and Duolingo and output the Markdown table."*

---

## Verification

```bash
npm run typecheck   # Strict TypeScript check
npm test            # Node 22 native unit test suite
npm run build       # Compile ESM dist/index.js
```

---

## Author

Built by **Muhammad Ishaq Butt** — Senior Mobile Application Engineer (Flutter · Next.js · NestJS · AI) as **Day 3/14** of the Open-Source Shipping Sprint.

- **Portfolio:** [mishaqbutt-portfolio.vercel.app](https://mishaqbutt-portfolio.vercel.app)
- **GitHub:** [@MIshaqButt](https://github.com/MIshaqButt)
- **LinkedIn:** [linkedin.com/in/mishaqbutt](https://www.linkedin.com/in/mishaqbutt)
- **Medium:** [@ishaq.info1](https://medium.com/@ishaq.info1)

If this MCP server helps your mobile team or AI workflow, drop a **star** on GitHub!

## License

MIT — see [LICENSE](./LICENSE).
