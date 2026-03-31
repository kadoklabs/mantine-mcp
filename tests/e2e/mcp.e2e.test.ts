import { beforeAll, afterAll, describe, expect, it } from "vitest";

import {
  createE2eMcpClient,
  getToolText,
  parseToolJson,
} from "../helpers/mcp-client.js";

type IndexItem = {
  id: string;
  name: string;
  kind: string;
  package: string;
  route: string;
  description: string;
};

type ItemDocResult = {
  item: {
    id: string;
    name: string;
    kind: string;
    package: string;
    route: string;
    description: string;
    llmUrl: string;
  };
  markdown: string;
};

type ItemPropsResult = {
  item: {
    id: string;
    name: string;
    kind: string;
    package: string;
    route: string;
    description: string;
  };
  props: Array<Record<string, unknown>>;
};

type SearchResultItem = {
  id: string;
  name: string;
  kind: string;
  package: string;
  route: string;
  description: string;
  score: number;
};

describe("Mantine MCP server e2e", () => {
  let session: Awaited<ReturnType<typeof createE2eMcpClient>>;

  beforeAll(async () => {
    session = await createE2eMcpClient();
  }, 120_000);

  afterAll(async () => {
    await session?.close();
  });

  it("exposes the expected tools", async () => {
    const result = await session.listTools();
    const toolNames = result.tools.map((tool) => tool.name).sort();

    expect(toolNames).toEqual([
      "get_item_doc",
      "get_item_props",
      "list_items",
      "search_docs",
    ]);
  }, 30_000);

  it("lists live documentation items", async () => {
    const result = await session.callTool("list_items", {
      kind: "component",
      package: "@mantine/core",
      limit: 5,
    });

    const items = parseToolJson<IndexItem[]>(result);
    expect(items.length).toBeGreaterThan(0);
    expect(items[0]).toMatchObject({
      kind: "component",
      package: "@mantine/core",
    });
  }, 30_000);

  it("returns markdown documentation for Button", async () => {
    const result = await session.callTool("get_item_doc", {
      name: "Button",
      kind: "component",
    });

    const doc = parseToolJson<ItemDocResult>(result);
    expect(doc.item.name).toBe("Button");
    expect(doc.item.kind).toBe("component");
    expect(doc.markdown).toContain("Button");
  }, 30_000);

  it("returns props metadata for Button", async () => {
    const result = await session.callTool("get_item_props", {
      name: "Button",
      kind: "component",
    });

    const props = parseToolJson<ItemPropsResult>(result);
    expect(props.item.name).toBe("Button");
    expect(Array.isArray(props.props)).toBe(true);
    expect(props.props.length).toBeGreaterThan(0);
  }, 30_000);

  it("searches docs with live ranking", async () => {
    const result = await session.callTool("search_docs", {
      query: "button",
      kind: "component",
      limit: 5,
    });

    const items = parseToolJson<SearchResultItem[]>(result);
    expect(items.length).toBeGreaterThan(0);
    expect(items[0].name).toBe("Button");
    expect(items[0].score).toBeGreaterThanOrEqual(70);
  }, 30_000);

  it("returns text content for protocol calls", async () => {
    const result = await session.callTool("search_docs", {
      query: "motion",
      kind: "hook",
      limit: 3,
    });

    expect(getToolText(result).length).toBeGreaterThan(0);
  }, 30_000);
});
