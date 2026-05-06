#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({
  name: "proshop-mern-mcp",
  version: "1.0.0",
});

// --- Feature Flag Data Store (in-memory) ---

interface Feature {
  name: string;
  status: "Enabled" | "Disabled" | "Shadow";
  traffic_percentage: number;
  last_modified: string;
  depends_on: string[];
}

const features: Map<string, Feature> = new Map([
  [
    "checkout_v2",
    {
      name: "checkout_v2",
      status: "Enabled",
      traffic_percentage: 80,
      last_modified: "2026-05-01T10:00:00Z",
      depends_on: ["payment_gateway", "cart_service"],
    },
  ],
  [
    "payment_gateway",
    {
      name: "payment_gateway",
      status: "Enabled",
      traffic_percentage: 100,
      last_modified: "2026-04-20T08:00:00Z",
      depends_on: [],
    },
  ],
  [
    "cart_service",
    {
      name: "cart_service",
      status: "Enabled",
      traffic_percentage: 100,
      last_modified: "2026-04-15T12:00:00Z",
      depends_on: [],
    },
  ],
  [
    "dark_mode",
    {
      name: "dark_mode",
      status: "Disabled",
      traffic_percentage: 0,
      last_modified: "2026-03-10T09:00:00Z",
      depends_on: ["theme_engine"],
    },
  ],
  [
    "theme_engine",
    {
      name: "theme_engine",
      status: "Disabled",
      traffic_percentage: 0,
      last_modified: "2026-03-01T11:00:00Z",
      depends_on: [],
    },
  ],
]);

function nowISO(): string {
  return new Date().toISOString();
}

function resolveDependencies(feature: Feature): Array<{ name: string; status: string }> {
  return feature.depends_on.map((dep) => {
    const depFeature = features.get(dep);
    return { name: dep, status: depFeature ? depFeature.status : "Unknown" };
  });
}

// --- Tools ---

server.tool(
  "get_feature_info",
  [
    "Retrieve full metadata for a feature flag including status, traffic percentage, last modification timestamp, and dependency states.",
    "",
    "WHEN TO USE: Call this tool when the user asks about a specific feature's current configuration, rollout progress, or dependency chain.",
    "WHEN NOT TO USE: Do not use this to change feature state — use set_feature_state or adjust_traffic_rollout instead.",
    "",
    "INPUT: feature_name — exact feature identifier (snake_case string).",
    "OUTPUT: JSON object with fields: name, status, traffic_percentage, last_modified, depends_on (array of {name, status}).",
    "",
    "Examples:",
    '  { "feature_name": "checkout_v2" }',
    '  { "feature_name": "dark_mode" }',
    '  { "feature_name": "payment_gateway" }',
  ].join("\n"),
  {
    feature_name: z
      .string()
      .describe("Exact feature flag identifier in snake_case, e.g. 'checkout_v2'"),
  },
  async ({ feature_name }) => {
    const feature = features.get(feature_name);
    if (!feature) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: `Feature '${feature_name}' not found. Available features: ${[...features.keys()].join(", ")}. Verify the name and retry.`,
          },
        ],
      };
    }

    const result = {
      name: feature.name,
      status: feature.status,
      traffic_percentage: feature.traffic_percentage,
      last_modified: feature.last_modified,
      depends_on: resolveDependencies(feature),
    };

    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

server.tool(
  "set_feature_state",
  [
    "Change the status of a feature flag to Enabled, Disabled, or Shadow.",
    "",
    "WHEN TO USE: Call this tool when the user explicitly requests enabling, disabling, or shadowing a feature.",
    "WHEN NOT TO USE: Do not use this to adjust traffic percentage — use adjust_traffic_rollout for that. Do not use this for read-only queries — use get_feature_info.",
    "",
    "You MUST NOT set state to 'Enabled' if any dependency is in 'Disabled' status. The server will reject the request with an error listing the blocking dependencies.",
    "",
    "INPUT: feature_name (string), state ('Enabled' | 'Disabled' | 'Shadow').",
    "OUTPUT: JSON with final state and dependency list.",
    "",
    "Examples:",
    '  { "feature_name": "dark_mode", "state": "Enabled" }  → rejected if theme_engine is Disabled',
    '  { "feature_name": "checkout_v2", "state": "Disabled" }',
    '  { "feature_name": "payment_gateway", "state": "Shadow" }',
  ].join("\n"),
  {
    feature_name: z
      .string()
      .describe("Exact feature flag identifier in snake_case"),
    state: z
      .enum(["Enabled", "Disabled", "Shadow"])
      .describe("Target state. You MUST ensure dependencies are Enabled before setting 'Enabled'."),
  },
  async ({ feature_name, state }) => {
    const feature = features.get(feature_name);
    if (!feature) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: `Feature '${feature_name}' not found. Available features: ${[...features.keys()].join(", ")}. Verify the name and retry.`,
          },
        ],
      };
    }

    // Dependency validation: cannot enable if any dependency is Disabled
    if (state === "Enabled") {
      const disabledDeps = feature.depends_on.filter((dep) => {
        const d = features.get(dep);
        return !d || d.status === "Disabled";
      });

      if (disabledDeps.length > 0) {
        return {
          isError: true,
          content: [
            {
              type: "text",
              text: `Cannot enable '${feature_name}': dependencies [${disabledDeps.join(", ")}] are Disabled. You MUST enable all dependencies first, then retry.`,
            },
          ],
        };
      }
    }

    feature.status = state;
    feature.last_modified = nowISO();

    // If disabling, also reset traffic to 0
    if (state === "Disabled") {
      feature.traffic_percentage = 0;
    }

    const result = {
      name: feature.name,
      status: feature.status,
      traffic_percentage: feature.traffic_percentage,
      last_modified: feature.last_modified,
      depends_on: resolveDependencies(feature),
    };

    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
);

server.tool(
  "adjust_traffic_rollout",
  [
    "Set the traffic rollout percentage (0–100) for a feature flag.",
    "",
    "WHEN TO USE: Call this tool when the user wants to gradually roll out or roll back traffic for a feature (canary release, percentage-based rollout).",
    "WHEN NOT TO USE: Do not use this to enable/disable a feature — use set_feature_state. Do not use this for read-only queries — use get_feature_info.",
    "",
    "You MUST NOT set percentage > 0 when the feature status is 'Disabled'. The server enforces a hard lock and will reject the request.",
    "",
    "INPUT: feature_name (string), percentage (integer 0–100).",
    "OUTPUT: JSON with updated traffic_percentage, status, and last_modified.",
    "",
    "Examples:",
    '  { "feature_name": "checkout_v2", "percentage": 50 }  → gradual rollout',
    '  { "feature_name": "checkout_v2", "percentage": 0 }   → pause traffic',
    '  { "feature_name": "dark_mode", "percentage": 10 }    → rejected if Disabled',
  ].join("\n"),
  {
    feature_name: z
      .string()
      .describe("Exact feature flag identifier in snake_case"),
    percentage: z
      .number()
      .int()
      .min(0)
      .max(100)
      .describe("Traffic rollout percentage (0–100). You MUST NOT set > 0 when feature is Disabled."),
  },
  async ({ feature_name, percentage }) => {
    const feature = features.get(feature_name);
    if (!feature) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: `Feature '${feature_name}' not found. Available features: ${[...features.keys()].join(", ")}. Verify the name and retry.`,
          },
        ],
      };
    }

    // Hard lock: percentage > 0 not allowed when Disabled
    if (percentage > 0 && feature.status === "Disabled") {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: `Cannot set traffic to ${percentage}% for '${feature_name}': feature status is Disabled. You MUST first enable the feature via set_feature_state, then adjust traffic.`,
          },
        ],
      };
    }

    feature.traffic_percentage = percentage;
    feature.last_modified = nowISO();

    const result = {
      name: feature.name,
      status: feature.status,
      traffic_percentage: feature.traffic_percentage,
      last_modified: feature.last_modified,
      depends_on: resolveDependencies(feature),
    };

    return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
  }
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
