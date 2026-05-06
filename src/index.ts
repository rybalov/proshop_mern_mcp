#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({
  name: "proshop-mern-mcp",
  version: "1.0.0",
});

// --- Tools ---

server.tool(
  "ping",
  "Проверка доступности сервера",
  {},
  async () => ({
    content: [{ type: "text", text: "pong" }],
  })
);

server.tool(
  "echo",
  "Возвращает переданное сообщение",
  { message: z.string().describe("Сообщение для эхо") },
  async ({ message }) => ({
    content: [{ type: "text", text: message }],
  })
);

// --- Resources ---

server.resource("status", "server://status", async (uri) => ({
  contents: [
    {
      uri: uri.href,
      mimeType: "application/json",
      text: JSON.stringify({ status: "ok", uptime: process.uptime() }),
    },
  ],
}));

// --- Start ---

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("ProShop MCP server running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
