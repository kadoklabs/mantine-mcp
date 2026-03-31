import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import type { ContentBlock } from "@modelcontextprotocol/sdk/types.js";
import { main } from "../../src/index.js";

type ToolCallResult = Awaited<ReturnType<Client["callTool"]>>;

class InProcessTransport implements Transport {
  onclose?: () => void;
  onerror?: (error: Error) => void;
  onmessage?: <
    T extends import("@modelcontextprotocol/sdk/types.js").JSONRPCMessage,
  >(
    message: T,
  ) => void;
  sessionId?: string;
  setProtocolVersion?: (version: string) => void;

  private peer?: InProcessTransport;
  private closed = false;

  setPeer(peer: InProcessTransport) {
    this.peer = peer;
  }

  async start() {
    if (this.closed) {
      throw new Error("Transport is already closed");
    }
  }

  async send(
    message: import("@modelcontextprotocol/sdk/types.js").JSONRPCMessage,
  ) {
    if (this.closed || !this.peer) {
      throw new Error("Transport is not connected");
    }

    queueMicrotask(() => {
      this.peer?.onmessage?.(message);
    });
  }

  async close() {
    if (this.closed) {
      return;
    }

    this.closed = true;
    this.onclose?.();
    this.peer?.closeFromPeer();
  }

  private closeFromPeer() {
    if (this.closed) {
      return;
    }

    this.closed = true;
    this.onclose?.();
  }
}

function createInProcessTransportPair() {
  const clientTransport = new InProcessTransport();
  const serverTransport = new InProcessTransport();

  clientTransport.setPeer(serverTransport);
  serverTransport.setPeer(clientTransport);

  return { clientTransport, serverTransport };
}

export type E2eMcpClient = {
  client: Client;
  close: () => Promise<void>;
  listTools: () => Promise<Awaited<ReturnType<Client["listTools"]>>>;
  callTool: (
    name: string,
    arguments_: Record<string, unknown>,
  ) => Promise<Awaited<ReturnType<Client["callTool"]>>>;
};

export async function createE2eMcpClient(): Promise<E2eMcpClient> {
  const client = new Client({ name: "mantine-mcp-e2e", version: "1.0.0" });
  const { clientTransport, serverTransport } = createInProcessTransportPair();

  await main(serverTransport);
  await client.connect(clientTransport);

  return {
    client,
    async close() {
      await client.close();
    },
    async listTools() {
      return client.listTools();
    },
    async callTool(name, arguments_) {
      return client.callTool({ name, arguments: arguments_ });
    },
  };
}

export function getToolText(result: ToolCallResult) {
  if (!("content" in result) || !Array.isArray(result.content)) {
    throw new Error("Expected content in tool result");
  }

  const textItem = result.content.find(
    (item): item is Extract<ContentBlock, { type: "text" }> =>
      item.type === "text",
  );
  if (!textItem) {
    throw new Error("Expected text content in tool result");
  }

  return textItem.text;
}

export function parseToolJson<T>(result: ToolCallResult) {
  return JSON.parse(getToolText(result)) as T;
}
