#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema, } from "@modelcontextprotocol/sdk/types.js";
import { MantineMcpDataClient } from "./data-client.js";
// eslint-disable-next-line @typescript-eslint/no-deprecated
const server = new Server({
    name: "@mantine/mcp-server",
    version: "9.0.0-alpha.1",
}, {
    capabilities: {
        tools: {},
    },
});
const timeoutMs = Number(process.env.MANTINE_MCP_TIMEOUT_MS || 10000);
const dataUrl = process.env.MANTINE_MCP_DATA_URL || "https://mantine.dev/mcp";
const client = new MantineMcpDataClient(dataUrl, timeoutMs);
// eslint-disable-next-line @typescript-eslint/require-await
server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
        tools: [
            {
                name: "list_items",
                description: "List Mantine documentation items. Supports filtering by kind (component|hook), package and text query.",
                inputSchema: {
                    type: "object",
                    properties: {
                        kind: { type: "string", enum: ["component", "hook"] },
                        package: { type: "string" },
                        query: { type: "string" },
                        limit: { type: "number" },
                    },
                    additionalProperties: false,
                },
            },
            {
                name: "get_item_doc",
                description: "Get the LLM-ready markdown documentation for a Mantine item by name or id.",
                inputSchema: {
                    type: "object",
                    properties: {
                        name: { type: "string" },
                        kind: { type: "string", enum: ["component", "hook"] },
                    },
                    required: ["name"],
                    additionalProperties: false,
                },
            },
            {
                name: "get_item_props",
                description: "Get normalized props metadata for a Mantine item by name or id.",
                inputSchema: {
                    type: "object",
                    properties: {
                        name: { type: "string" },
                        kind: { type: "string", enum: ["component", "hook"] },
                    },
                    required: ["name"],
                    additionalProperties: false,
                },
            },
            {
                name: "search_docs",
                description: "Search Mantine docs by free text query and return ranked matches.",
                inputSchema: {
                    type: "object",
                    properties: {
                        kind: { type: "string", enum: ["component", "hook"] },
                        query: { type: "string" },
                        limit: { type: "number" },
                    },
                    required: ["query"],
                    additionalProperties: false,
                },
            },
        ],
    };
});
function toToolResult(content) {
    const text = typeof content === "string" ? content : JSON.stringify(content, null, 2);
    return {
        content: [{ type: "text", text }],
    };
}
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    try {
        const { name, arguments: args } = request.params;
        if (name === "list_items") {
            const parsedArgs = {
                kind: args?.kind,
                package: args?.package,
                query: args?.query,
                limit: args?.limit,
            };
            const result = await client.listItems(parsedArgs);
            return toToolResult(result);
        }
        if (name === "get_item_doc") {
            if (!args?.name || typeof args.name !== "string") {
                throw new Error('Argument "name" is required');
            }
            const parsedArgs = {
                name: args.name,
                kind: args.kind,
            };
            const result = await client.getItemDoc(parsedArgs);
            if (!result) {
                throw new Error(`Item not found: ${args.name}`);
            }
            return toToolResult(result);
        }
        if (name === "get_item_props") {
            if (!args?.name || typeof args.name !== "string") {
                throw new Error('Argument "name" is required');
            }
            const parsedArgs = {
                name: args.name,
                kind: args.kind,
            };
            const result = await client.getItemProps(parsedArgs);
            if (!result) {
                throw new Error(`Item not found: ${args.name}`);
            }
            return toToolResult(result);
        }
        if (name === "search_docs") {
            if (!args?.query || typeof args.query !== "string") {
                throw new Error('Argument "query" is required');
            }
            const parsedArgs = {
                query: args.query,
                kind: args.kind,
                limit: args.limit,
            };
            const result = await client.searchDocs(parsedArgs);
            return toToolResult(result);
        }
        throw new Error(`Unknown tool: ${name}`);
    }
    catch (error) {
        const message = error instanceof Error ? error.message : "Unexpected error";
        return {
            isError: true,
            content: [{ type: "text", text: message }],
        };
    }
});
async function main(transport = new StdioServerTransport()) {
    await server.connect(transport);
    console.error("Mantine MCP Server running on stdio");
}
if (process.env.NODE_ENV !== "test") {
    main().catch((error) => {
        console.error("Server error:", error);
        process.exit(1);
    });
}
export { server, client, main, toToolResult };
