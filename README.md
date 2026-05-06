# ProShop MERN MCP Server

Feature flag management MCP server for the ProShop MERN project. Provides tools to query, toggle, and roll out feature flags with dependency validation.

## Technical Overview

### Stack

| Component | Technology | Purpose |
|-----------|-----------|---------|
| Runtime | Node.js 20+ | Execution environment |
| Language | TypeScript 5 | Type safety and compilation |
| MCP SDK | `@modelcontextprotocol/sdk` | MCP protocol implementation |
| Validation | Zod | Tool parameter schema definition and validation |
| Transport | stdio | Communication with MCP clients |
| Data store | `data/features.json` | File-backed feature flag database |

### Architecture

```
src/
└── index.ts              # Server entry point, tool/resource registration
data/
└── features.json         # Feature flag database (read/write at runtime)
.copilot/
└── mcp.json              # MCP client configuration for GitHub Copilot CLI
```

The server uses **stdio transport** — the client (e.g. GitHub Copilot CLI, Claude Desktop) spawns the process and communicates via stdin/stdout using JSON-RPC.

### Tools

| Tool | Description | Key Constraint |
|------|-------------|----------------|
| `get_feature_info` | Returns full feature metadata + dependency states | Read-only |
| `set_feature_state` | Changes feature status (Enabled/Disabled/Testing/Shadow) | Cannot enable if any dependency is Disabled |
| `adjust_traffic_rollout` | Sets traffic percentage 0–100 | Cannot set >0 when feature is Disabled |

All mutations persist to `data/features.json` immediately.

### Data Model

Each feature in `data/features.json` has:

```json
{
  "feature_key": {
    "name": "Human-Readable Name",
    "description": "What this feature does",
    "status": "Enabled | Disabled | Testing | Shadow",
    "traffic_percentage": 0-100,
    "last_modified": "2026-05-06",
    "targeted_segments": ["all", "beta_users", ...],
    "rollout_strategy": "canary | ab_test | full_release",
    "dependencies": ["other_feature_key"]
  }
}
```

### Usage

```bash
# Install dependencies
npm install

# Development (no build required)
npm run dev

# Build
npm run build

# Production
npm start
```

### Connecting to GitHub Copilot CLI

The project includes `.copilot/mcp.json` — Copilot CLI auto-discovers it when launched from this directory:

```bash
# Build first
npm run build

# Start Copilot CLI from the project root
copilot

# Verify with /env — should list "proshop-features" under MCP servers
```

### Connecting to Claude Desktop

Add to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "proshop-features": {
      "command": "node",
      "args": ["/absolute/path/to/proshop_mern_mcp/dist/index.js"]
    }
  }
}
```

### Roadmap

- [ ] Add tools for ProShop entities (products, orders, users)
- [ ] Connect to MongoDB via Mongoose (replace JSON file store)
- [ ] Add prompts for common feature flag workflows
- [ ] SSE/HTTP transport as an alternative to stdio

## License

ISC
