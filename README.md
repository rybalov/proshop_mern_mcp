# ProShop MERN MCP Server

Model Context Protocol (MCP) server for the ProShop MERN project.

## Technical Overview

### Stack

| Component | Technology | Purpose |
|-----------|-----------|---------|
| Runtime | Node.js 20+ | Execution environment |
| Language | TypeScript 5 | Type safety and compilation |
| MCP SDK | `@modelcontextprotocol/sdk` | MCP protocol implementation |
| Validation | Zod | Tool parameter schema definition and validation |
| Transport | stdio | Communication with MCP clients |

### Architecture

```
src/
└── index.ts          # Entry point: server creation, tool/resource registration
```

The server uses **stdio transport** — the client (e.g. Claude Desktop, Copilot CLI) spawns the process and communicates via stdin/stdout using JSON-RPC.

### Current Capabilities (stubs)

- **Tool `ping`** — health check, returns `"pong"`
- **Tool `echo`** — returns the provided message (demonstrates Zod parameter validation)
- **Resource `server://status`** — JSON with server status and uptime

### Usage

```bash
# Development
npm run dev

# Build
npm run build

# Production
npm start
```

### Connecting to an MCP Client

Example configuration for Claude Desktop (`claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "proshop": {
      "command": "node",
      "args": ["/absolute/path/to/dist/index.js"]
    }
  }
}
```

### Roadmap

- [ ] Add real tools for ProShop data (products, orders, users)
- [ ] Connect to MongoDB via Mongoose
- [ ] Add prompts for common workflows
- [ ] SSE/HTTP transport as an alternative to stdio

## License

ISC
