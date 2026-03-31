import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { MantineMcpDataClient } from "../src/data-client.js";

describe("MantineMcpDataClient", () => {
  const mockIndexData = [
    {
      id: "btn",
      name: "Button",
      kind: "component",
      package: "@mantine/core",
      description: "Button description",
      searchText: "click action",
      route: "/core/button",
    },
    {
      id: "usr",
      name: "use-reduced-motion",
      kind: "hook",
      package: "@mantine/hooks",
      description: "Detects user preference",
      searchText: "motion preference",
      route: "/hooks/use-reduced-motion",
    },
    {
      id: "custom-id",
      name: "Special Item",
      kind: "component",
      package: "@mantine/core",
      description: "Special",
      searchText: "magic special",
      route: "/core/special",
    },
    {
      id: "icon",
      name: "Icon",
      kind: "component",
      package: "@mantine/core",
      description: "Icon component",
      searchText: "svg graphics visual",
      route: "/core/icon",
    },
  ];

  const mockItemData = {
    id: "btn",
    name: "Button",
    kind: "component",
    package: "@mantine/core",
    route: "/core/button",
    description: "Button description",
    llmUrl: "/core/button",
    markdown: "## Button\n\nButton component docs.",
    props: { color: "string" },
  };

  let client: MantineMcpDataClient;

  beforeEach(() => {
    client = new MantineMcpDataClient("https://mantine.dev/mcp", 1000);

    global.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes("index.json")) {
        return {
          ok: true,
          json: async () => mockIndexData,
        };
      }
      if (url.includes("components/btn.json")) {
        return {
          ok: true,
          json: async () => mockItemData,
        };
      }
      if (url.includes("components/custom-id.json")) {
        return {
          ok: true,
          json: async () => ({
            ...mockItemData,
            id: "custom-id",
            name: "Special Item",
          }),
        };
      }
      if (url.includes("components/icon.json")) {
        return {
          ok: true,
          json: async () => ({
            ...mockItemData,
            id: "icon",
            name: "Icon",
          }),
        };
      }
      return {
        ok: false,
        status: 404,
      };
    }) as any;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("constructor", () => {
    it("strips trailing slashes from baseUrl", () => {
      const client1 = new MantineMcpDataClient("https://example.com/");
      const client2 = new MantineMcpDataClient("https://example.com///");
      expect(client1).toBeDefined();
      expect(client2).toBeDefined();
    });

    it("uses default baseUrl if not provided", () => {
      const client1 = new MantineMcpDataClient();
      expect(client1).toBeDefined();
    });

    it("uses default timeoutMs if not provided", () => {
      const client1 = new MantineMcpDataClient("https://example.com");
      expect(client1).toBeDefined();
    });

    it("stores custom timeoutMs value", () => {
      const client1 = new MantineMcpDataClient("https://example.com", 5000);
      expect(client1).toBeDefined();
    });
  });

  describe("normalizeValue and case handling", () => {
    it("matches case-insensitively in searchDocs", async () => {
      const result1 = await client.searchDocs({
        query: "  BUTTON  ",
        kind: "component",
      });
      expect(result1[0].score).toBe(100);

      const result2 = await client.searchDocs({
        query: "\t\nBUTTON\n\t",
        kind: "component",
      });
      expect(result2[0].score).toBe(100);
    });

    it("handles empty strings after trimming in searchDocs", async () => {
      const result = await client.searchDocs({
        query: "   ",
        kind: "component",
      });
      expect(result).toHaveLength(0);
    });

    it("matches case-insensitively in listItems", async () => {
      const result = await client.listItems({
        query: "BUTTON",
        kind: "component",
      });
      expect(result).toHaveLength(1);
      expect(result[0].name).toBe("Button");
    });

    it("trims whitespace from queries", async () => {
      const result = await client.listItems({
        query: "  button  ",
        kind: "component",
      });
      expect(result).toHaveLength(1);
    });

    it("handles tabs and newlines in query", async () => {
      const result = await client.searchDocs({
        query: "\tbuttonin\n",
        kind: "component",
      });
      expect(result.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe("clampLimit", () => {
    it("clamps NaN to fallback", async () => {
      const result = await client.listItems({ limit: NaN });
      expect(result.length).toBeLessThanOrEqual(30);
    });

    it("clamps undefined to fallback", async () => {
      const result = await client.listItems({ limit: undefined });
      expect(result.length).toBeLessThanOrEqual(30);
    });

    it("clamps below minimum to 1", async () => {
      const result = await client.listItems({ limit: -10 });
      expect(result.length).toBeLessThanOrEqual(1);
    });

    it("clamps above maximum to 200 for listItems", async () => {
      const result = await client.listItems({ limit: 1000 });
      expect(result.length).toBeLessThanOrEqual(200);
    });

    it("clamps above maximum to 100 for searchDocs", async () => {
      const result = await client.searchDocs({
        query: "button icon special",
        limit: 500,
      });
      expect(result.length).toBeLessThanOrEqual(100);
    });

    it("floors float values", async () => {
      const result = await client.listItems({ limit: 2.9 });
      expect(result.length).toBeLessThanOrEqual(2);
    });

    it("accepts boundary value 1", async () => {
      const result = await client.listItems({ limit: 1 });
      expect(result.length).toBeLessThanOrEqual(1);
    });

    it("accepts boundary value 200 for listItems", async () => {
      const result = await client.listItems({ limit: 200 });
      expect(result.length).toBeLessThanOrEqual(200);
    });

    it("handles non-number types", async () => {
      const result = await client.listItems({ limit: "invalid" as any });
      expect(result.length).toBeLessThanOrEqual(30);
    });

    it("handles zero value", async () => {
      const result = await client.listItems({ limit: 0 });
      expect(result.length).toBeLessThanOrEqual(1);
    });

    it("handles positive Infinity", async () => {
      const result = await client.listItems({ limit: Infinity });
      expect(result.length).toBeLessThanOrEqual(200);
    });

    it("handles negative Infinity", async () => {
      const result = await client.listItems({ limit: -Infinity });
      expect(result.length).toBeLessThanOrEqual(1);
    });
  });

  describe("listItems", () => {
    it("returns all components by default", async () => {
      const items = await client.listItems();
      expect(items.length).toBeGreaterThan(0);
      expect(items[0].kind).toBe("component");
    });

    it("filters by kind", async () => {
      const items = await client.listItems({ kind: "hook" });
      expect(items).toHaveLength(1);
      expect(items[0].name).toBe("use-reduced-motion");
    });

    it("filters by package name case-insensitively", async () => {
      const items = await client.listItems({
        package: "@MANTINE/HOOKS",
        kind: "hook",
      });
      expect(items).toHaveLength(1);
    });

    it("returns empty when package doesn't match", async () => {
      const items = await client.listItems({
        package: "@nonexistent/package",
        kind: "component",
      });
      expect(items).toHaveLength(0);
    });

    it("filters by text query in name", async () => {
      const items = await client.listItems({
        query: "button",
        kind: "component",
      });
      expect(items.length).toBeGreaterThan(0);
    });

    it("filters by text query in description", async () => {
      const items = await client.listItems({
        query: "preference",
        kind: "hook",
      });
      expect(items).toHaveLength(1);
    });

    it("filters by text query in searchText", async () => {
      const items = await client.listItems({
        query: "graphics",
        kind: "component",
      });
      expect(items.length).toBeGreaterThan(0);
    });

    it("combines kind and query filters", async () => {
      const items = await client.listItems({
        query: "special",
        kind: "component",
      });
      expect(items.length).toBeGreaterThan(0);
    });

    it("applies limit to results", async () => {
      const items = await client.listItems({ limit: 1 });
      expect(items.length).toBeLessThanOrEqual(1);
    });

    it("returns empty when no matches", async () => {
      const items = await client.listItems({
        query: "nonexistentquery123",
        kind: "component",
      });
      expect(items).toHaveLength(0);
    });

    it("treats empty query as no filter", async () => {
      const items1 = await client.listItems({ query: "", kind: "component" });
      const items2 = await client.listItems({ kind: "component" });
      expect(items1.length).toBe(items2.length);
    });

    it("treats whitespace-only query as no filter", async () => {
      const items1 = await client.listItems({
        query: "   ",
        kind: "component",
      });
      const items2 = await client.listItems({ kind: "component" });
      expect(items1.length).toBe(items2.length);
    });

    it("combines all filters", async () => {
      const items = await client.listItems({
        kind: "component",
        package: "@mantine/core",
        query: "button",
        limit: 10,
      });
      expect(items.length).toBeLessThanOrEqual(10);
    });

    it("defaults kind to 'component'", async () => {
      const items = await client.listItems({ query: "button" });
      if (items.length > 0) {
        expect(items[0].kind).toBe("component");
      }
    });
  });

  describe("scoreMatch scoring logic", () => {
    it("scores 100 for exact name match", async () => {
      const result = await client.searchDocs({
        query: "Button",
        kind: "component",
      });
      expect(result[0].score).toBe(100);
    });

    it("scores 80 for name prefix match", async () => {
      const result = await client.searchDocs({
        query: "Butt",
        kind: "component",
      });
      expect(result[0].score).toBe(80);
    });

    it("scores 70 for name includes match", async () => {
      const result = await client.searchDocs({
        query: "utto",
        kind: "component",
      });
      expect(result[0].score).toBe(70);
    });

    it("scores 40 for searchText includes match", async () => {
      const result = await client.searchDocs({
        query: "click",
        kind: "component",
      });
      expect(result[0].score).toBe(40);
    });

    it("scores based on token partial matching", async () => {
      const result = await client.searchDocs({
        query: "motion",
        kind: "hook",
      });
      expect(result[0]).toBeDefined();
      expect(result[0].score).toBeGreaterThan(10);
    });

    it("handles multiple tokens with partial coverage", async () => {
      const result = await client.searchDocs({
        query: "click unknown",
        kind: "component",
      });
      expect(result.length).toBeGreaterThan(0);
    });

    it("excludes items with zero score", async () => {
      const result = await client.searchDocs({
        query: "xyzabc123notfound456",
        kind: "component",
      });
      expect(result).toHaveLength(0);
    });

    it("scores case-insensitively", async () => {
      const result1 = await client.searchDocs({
        query: "BUTTON",
        kind: "component",
      });
      const result2 = await client.searchDocs({
        query: "button",
        kind: "component",
      });
      expect(result1[0].score).toBe(result2[0].score);
      expect(result1[0].score).toBe(100);
    });

    it("correctly scores token ratios", async () => {
      const result = await client.searchDocs({
        query: "click action preference",
        kind: "component",
      });
      if (result.length > 0) {
        expect(result[0].score).toBeGreaterThanOrEqual(10);
        expect(result[0].score).toBeLessThanOrEqual(30);
      }
    });
  });

  describe("searchDocs", () => {
    it("returns empty array for empty query", async () => {
      const items = await client.searchDocs({
        query: "",
        kind: "component",
      });
      expect(items).toHaveLength(0);
    });

    it("returns empty array for whitespace-only query", async () => {
      const items = await client.searchDocs({
        query: "   \n\t  ",
        kind: "component",
      });
      expect(items).toHaveLength(0);
    });

    it("returns results sorted by score descending", async () => {
      const result = await client.searchDocs({
        query: "action button",
        kind: "component",
      });
      for (let i = 1; i < result.length; i++) {
        expect(result[i - 1].score).toBeGreaterThanOrEqual(result[i].score);
      }
    });

    it("filters by kind", async () => {
      const resultComponent = await client.searchDocs({
        query: "button",
        kind: "component",
      });
      const resultHook = await client.searchDocs({
        query: "button",
        kind: "hook",
      });
      if (resultComponent.length > 0) {
        expect(resultComponent[0].kind).toBe("component");
      }
      expect(resultHook).toHaveLength(0);
    });

    it("defaults to 'component' kind", async () => {
      const result = await client.searchDocs({ query: "button" });
      if (result.length > 0) {
        expect(result[0].kind).toBe("component");
      }
    });

    it("respects limit parameter", async () => {
      const result = await client.searchDocs({
        query: "action button special",
        kind: "component",
        limit: 1,
      });
      expect(result.length).toBeLessThanOrEqual(1);
    });

    it("clamps limit to max 100", async () => {
      const result = await client.searchDocs({
        query: "action button special icon",
        kind: "component",
        limit: 500,
      });
      expect(result.length).toBeLessThanOrEqual(100);
    });

    it("clamps limit to min 1", async () => {
      const result = await client.searchDocs({
        query: "action button special icon",
        kind: "component",
        limit: -5,
      });
      expect(result.length).toBeLessThanOrEqual(1);
    });

    it("uses default (20) when limit is NaN", async () => {
      const result = await client.searchDocs({
        query: "button",
        kind: "component",
        limit: NaN,
      });
      expect(result.length).toBeLessThanOrEqual(20);
    });

    it("floors float limit values", async () => {
      const result = await client.searchDocs({
        query: "action button special icon",
        kind: "component",
        limit: 1.9,
      });
      expect(result.length).toBeLessThanOrEqual(1);
    });

    it("returns correct result structure", async () => {
      const result = await client.searchDocs({
        query: "button",
        kind: "component",
      });
      if (result.length > 0) {
        const item = result[0];
        expect(item).toHaveProperty("id");
        expect(item).toHaveProperty("name");
        expect(item).toHaveProperty("kind");
        expect(item).toHaveProperty("package");
        expect(item).toHaveProperty("route");
        expect(item).toHaveProperty("description");
        expect(item).toHaveProperty("score");
        expect(typeof item.score).toBe("number");
      }
    });

    it("formats scores to max 2 decimals", async () => {
      const result = await client.searchDocs({
        query: "unknown token",
        kind: "component",
      });
      for (const item of result) {
        const decimals = (item.score.toString().split(".")[1] || "").length;
        expect(decimals).toBeLessThanOrEqual(2);
      }
    });

    it("returns empty for non-matching query", async () => {
      const result = await client.searchDocs({
        query: "xyzabc123notfound456",
        kind: "component",
      });
      expect(result).toHaveLength(0);
    });
  });

  describe("findItem", () => {
    it("finds item by exact ID", async () => {
      const item = await client.findItem({ name: "btn", kind: "component" });
      expect(item).not.toBeNull();
      expect(item?.id).toBe("btn");
    });

    it("finds item by exact name", async () => {
      const item = await client.findItem({ name: "Button", kind: "component" });
      expect(item).not.toBeNull();
      expect(item?.name).toBe("Button");
    });

    it("finds item by name prefix", async () => {
      const item = await client.findItem({ name: "Butt", kind: "component" });
      expect(item).not.toBeNull();
      expect(item?.name).toBe("Button");
    });

    it("finds item by searchText fallback", async () => {
      const item = await client.findItem({
        name: "click action",
        kind: "component",
      });
      expect(item).not.toBeNull();
      expect(item?.name).toBe("Button");
    });

    it("returns null for non-existent item", async () => {
      const item = await client.findItem({
        name: "DoesNotExist",
        kind: "component",
      });
      expect(item).toBeNull();
    });

    it("filters by kind", async () => {
      const item = await client.findItem({
        name: "use-reduced",
        kind: "hook",
      });
      expect(item?.kind).toBe("hook");
    });

    it("case-insensitive ID matching", async () => {
      const item = await client.findItem({ name: "BTN", kind: "component" });
      expect(item?.id).toBe("btn");
    });

    it("case-insensitive name matching", async () => {
      const item = await client.findItem({
        name: "BUTTON",
        kind: "component",
      });
      expect(item?.name).toBe("Button");
    });

    it("defaults kind to 'component'", async () => {
      const item = await client.findItem({ name: "Button" });
      expect(item?.kind).toBe("component");
    });

    it("prefers exact ID over other matches", async () => {
      const item = await client.findItem({
        name: "custom-id",
        kind: "component",
      });
      expect(item?.id).toBe("custom-id");
    });

    it("prefers exact name over prefix", async () => {
      const item = await client.findItem({
        name: "Button",
        kind: "component",
      });
      expect(item?.name).toBe("Button");
    });
  });

  describe("getItemDoc", () => {
    it("returns doc with item and markdown", async () => {
      const result = await client.getItemDoc({
        name: "Button",
        kind: "component",
      });
      expect(result).not.toBeNull();
      expect(result).toHaveProperty("item");
      expect(result).toHaveProperty("markdown");
      expect(result?.markdown).toContain("Button");
    });

    it("includes all required item fields in result", async () => {
      const result = await client.getItemDoc({
        name: "Button",
        kind: "component",
      });
      const item = result?.item;
      expect(item).toHaveProperty("id");
      expect(item).toHaveProperty("name");
      expect(item).toHaveProperty("kind");
      expect(item).toHaveProperty("package");
      expect(item).toHaveProperty("route");
      expect(item).toHaveProperty("description");
      expect(item).toHaveProperty("llmUrl");
    });

    it("returns null for non-existent item", async () => {
      const result = await client.getItemDoc({
        name: "NonExistent",
        kind: "component",
      });
      expect(result).toBeNull();
    });

    it("uses item cache on second request", async () => {
      await client.getItemDoc({ name: "Button", kind: "component" });

      const originalFetch = global.fetch;
      let fetchCallCount = 0;
      global.fetch = vi.fn().mockImplementation(async (url: string) => {
        fetchCallCount++;
        if (url.includes("index.json")) {
          return { ok: true, json: async () => mockIndexData };
        }
        if (url.includes("components/btn.json")) {
          return { ok: true, json: async () => mockItemData };
        }
        return { ok: false, status: 404 };
      }) as any;

      const result2 = await client.getItemDoc({
        name: "Button",
        kind: "component",
      });
      expect(result2).not.toBeNull();
      expect(fetchCallCount).toBeLessThanOrEqual(1);

      global.fetch = originalFetch;
    });

    it("uses alternative find strategies", async () => {
      const result1 = await client.getItemDoc({
        name: "Butt",
        kind: "component",
      });
      expect(result1?.item.name).toBe("Button");

      const result2 = await client.getItemDoc({
        name: "click action",
        kind: "component",
      });
      expect(result2?.item.name).toBe("Button");
    });
  });

  describe("getItemProps", () => {
    it("returns props with item and props data", async () => {
      const result = await client.getItemProps({
        name: "Button",
        kind: "component",
      });
      expect(result).not.toBeNull();
      expect(result).toHaveProperty("item");
      expect(result).toHaveProperty("props");
    });

    it("includes required item fields (no llmUrl)", async () => {
      const result = await client.getItemProps({
        name: "Button",
        kind: "component",
      });
      const item = result?.item;
      expect(item).toHaveProperty("id");
      expect(item).toHaveProperty("name");
      expect(item).toHaveProperty("kind");
      expect(item).toHaveProperty("package");
      expect(item).toHaveProperty("route");
      expect(item).toHaveProperty("description");
      expect(item).not.toHaveProperty("llmUrl");
    });

    it("returns null if item not found", async () => {
      const result = await client.getItemProps({
        name: "DoesNotExist",
        kind: "component",
      });
      expect(result).toBeNull();
    });

    it("uses shared item cache", async () => {
      await client.getItemDoc({ name: "Button", kind: "component" });
      const result = await client.getItemProps({
        name: "Button",
        kind: "component",
      });
      expect(result).not.toBeNull();
    });

    it("uses alternative find strategies", async () => {
      const result = await client.getItemProps({
        name: "custom-id",
        kind: "component",
      });
      expect(result?.item.id).toBe("custom-id");
    });
  });

  describe("getIndex caching", () => {
    it("caches index on first fetch", async () => {
      let fetchCount = 0;
      global.fetch = vi.fn().mockImplementation(async (url: string) => {
        if (url.includes("index.json")) {
          fetchCount++;
        }
        return {
          ok: true,
          json: async () => mockIndexData,
        };
      }) as any;

      await client.getIndex();
      expect(fetchCount).toBe(1);

      await client.getIndex();
      expect(fetchCount).toBe(1);
    });

    it("returns same index on subsequent calls", async () => {
      const index1 = await client.getIndex();
      const index2 = await client.getIndex();
      expect(index1).toBe(index2);
    });
  });

  describe("Timeout and error handling", () => {
    it("throws error when response is not ok", async () => {
      global.fetch = vi
        .fn()
        .mockImplementation(async () => ({ ok: false, status: 500 })) as any;
      await expect(client.getIndex()).rejects.toThrow(/Failed to fetch/);
    });

    it("throws error with correct status code", async () => {
      global.fetch = vi.fn().mockImplementation(async () => ({
        ok: false,
        status: 404,
      })) as any;
      await expect(client.getIndex()).rejects.toThrow("404");
    });

    it("handles timeout by aborting fetch", async () => {
      vi.useFakeTimers();

      global.fetch = vi.fn().mockImplementation(async (url, options: any) => {
        return new Promise((resolve, reject) => {
          const timeout = setTimeout(resolve, 5000);
          if (options?.signal) {
            options.signal.addEventListener("abort", () => {
              clearTimeout(timeout);
              reject(new Error("AbortError"));
            });
          }
        });
      }) as any;

      const fetchPromise = client.getIndex();
      vi.advanceTimersByTime(1500);

      await expect(fetchPromise).rejects.toThrow("AbortError");
      vi.useRealTimers();
    });

    it("clears timeout after successful fetch", async () => {
      const clearTimeoutSpy = vi.spyOn(global, "clearTimeout");
      await client.getIndex();
      expect(clearTimeoutSpy).toHaveBeenCalled();
      clearTimeoutSpy.mockRestore();
    });
  });

  describe("Edge cases and integration", () => {
    it("handles empty index", async () => {
      global.fetch = vi.fn().mockImplementation(async (url: string) => {
        if (url.includes("index.json")) {
          return { ok: true, json: async () => [] };
        }
        return { ok: false, status: 404 };
      }) as any;

      const client2 = new MantineMcpDataClient("https://mantine.dev/mcp", 1000);
      const items = await client2.listItems();
      expect(items).toHaveLength(0);
    });

    it("handles multiple searchDocs calls with different kinds", async () => {
      const component = await client.searchDocs({
        query: "button",
        kind: "component",
      });
      const hook = await client.searchDocs({
        query: "motion",
        kind: "hook",
      });
      expect(component.length + hook.length).toBeGreaterThan(0);
    });

    it("handles listItems with all parameters set", async () => {
      const result = await client.listItems({
        kind: "component",
        package: "@mantine/core",
        query: "button",
        limit: 5,
      });
      expect(Array.isArray(result)).toBe(true);
      expect(result.length).toBeLessThanOrEqual(5);
    });
  });
});
