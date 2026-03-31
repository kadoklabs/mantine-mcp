import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { spawn } from "child_process";
export class MantineMCPClient {
    client;
    transport = null;
    serverProcess = null;
    constructor() {
        this.client = new Client({
            name: "mantine-mcp-test-client",
            version: "1.0.0",
        }, {
            capabilities: {},
        });
    }
    async connect(serverPath) {
        // Spawn server process
        this.serverProcess = spawn(process.execPath, [serverPath], {
            stdio: ["pipe", "pipe", "pipe"],
        });
        // Create stdio transport
        this.transport = new StdioClientTransport({
            command: process.execPath,
            args: [serverPath],
        });
        // Connect client to server via transport
        await this.client.connect(this.transport);
    }
    async disconnect() {
        if (this.client) {
            await this.client.close();
        }
        if (this.serverProcess) {
            this.serverProcess.kill();
            this.serverProcess = null;
        }
        this.transport = null;
    }
    async invokeTool(options) {
        const result = await this.client.callTool({
            name: options.name,
            arguments: options.arguments || {},
        });
        return result;
    }
    getToolResult(result) {
        if (result.content && result.content.length > 0) {
            return result.content[0].text;
        }
        return "";
    }
}
