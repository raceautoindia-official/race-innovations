// MCP (Model Context Protocol) server for raceinnovations.in.
// Endpoint: https://raceinnovations.in/api/mcp  (Streamable HTTP, stateless)
//
// Lets AI assistants such as Claude search the report catalogue, read report
// details and blog posts, list flipbooks and look up company details.
//
// READ-ONLY AND PUBLIC: every tool returns only what the website already
// shows to everyone (see lib/mcp-data.js), so no sign-in is needed. Tools
// that change data or return private data (enquiries, drafts, protected
// PDFs) must not be added here without adding OAuth sign-in first.

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import {
  searchReports,
  getReport,
  searchBlogPosts,
  getBlogPost,
  listFlipbooks,
  getCompanyInfo,
} from "../../../lib/mcp-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INSTRUCTIONS = `Public information from RACE Innovations (raceinnovations.in), a Chennai-based automotive consulting firm: automotive market intelligence reports (market, EV, segment and country reports, OEM benchmarking, forecasts) and ODC (over-dimensional cargo) route survey / LBI reports.
Use search_reports to find reports and get_report for one report's details (contents, format, price where listed). Use search_blog_posts and get_blog_post for articles, list_flipbooks for reports readable online, and get_company_info for services and contact details.
Every result includes a page URL on raceinnovations.in; cite it. Buying a report or requesting a sample happens on the report's page or through the contact page.`;

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

const asText = (data) => ({ content: [{ type: "text", text: JSON.stringify(data, null, 2) }] });
const notFound = (what) => ({ content: [{ type: "text", text: `${what} not found.` }], isError: true });

function buildServer() {
  const server = new McpServer(
    { name: "race-innovations", title: "RACE Innovations", version: "1.0.0" },
    { instructions: INSTRUCTIONS }
  );

  server.registerTool(
    "search_reports",
    {
      title: "Search reports",
      description:
        "Search RACE Innovations' report catalogue: automotive market reports and LBI / ODC route survey reports. Returns titles, page URLs, category, country, period, price where listed and a short summary.",
      inputSchema: {
        query: z.string().max(200).optional().describe("Words to look for, e.g. 'EV India' or 'tractor'. Omit to list everything."),
        type: z.enum(["all", "market", "lbi"]).default("all").describe("'market' for market intelligence reports, 'lbi' for ODC route survey / LBI reports."),
        country: z.string().max(60).optional().describe("Filter by country, e.g. 'India'."),
        category: z.string().max(80).optional().describe("Filter by category, e.g. 'EV Intelligence'."),
        limit: z.number().int().min(1).max(50).default(10),
      },
      annotations: READ_ONLY,
    },
    async (args) => asText(await searchReports(args))
  );

  server.registerTool(
    "get_report",
    {
      title: "Get report details",
      description:
        "Details of one report by its slug (from search_reports): description, highlights, table of contents, who it's for, deliverables, FAQs, format, pages, price where listed and the page URL.",
      inputSchema: { slug: z.string().min(1).max(300).describe("The report's slug, e.g. 'indian-automotive-market-2025-forecast-report'.") },
      annotations: READ_ONLY,
    },
    async ({ slug }) => {
      const report = await getReport(slug);
      return report ? asText(report) : notFound("Report");
    }
  );

  server.registerTool(
    "search_blog_posts",
    {
      title: "Search blog posts",
      description:
        "Search RACE Innovations' published blog articles on the automotive industry (sales, EV, commercial vehicles, markets). Newest first when no query is given.",
      inputSchema: {
        query: z.string().max(200).optional().describe("Words to look for in titles and summaries."),
        category: z.string().max(80).optional(),
        limit: z.number().int().min(1).max(50).default(10),
      },
      annotations: READ_ONLY,
    },
    async (args) => asText(await searchBlogPosts(args))
  );

  server.registerTool(
    "get_blog_post",
    {
      title: "Read a blog post",
      description: "The full text of one published blog post by its slug (from search_blog_posts), with date, category and URL.",
      inputSchema: { slug: z.string().min(1).max(300) },
      annotations: READ_ONLY,
    },
    async ({ slug }) => {
      const post = await getBlogPost(slug);
      return post ? asText(post) : notFound("Blog post");
    }
  );

  server.registerTool(
    "list_flipbooks",
    {
      title: "List flipbooks",
      description: "Reports and documents that can be read online in RACE Innovations' page-flip reader, with their URLs.",
      inputSchema: {
        query: z.string().max(200).optional().describe("Words to look for in titles."),
        limit: z.number().int().min(1).max(50).default(20),
      },
      annotations: READ_ONLY,
    },
    async (args) => asText(await listFlipbooks(args))
  );

  server.registerTool(
    "get_company_info",
    {
      title: "Company information",
      description: "What RACE Innovations does, its services with page URLs, and contact details.",
      annotations: READ_ONLY,
    },
    async () => asText(getCompanyInfo())
  );

  return server;
}

// ── Light rate limit per client IP (in memory, per server process) ────────
const WINDOW_MS = 60_000;
const MAX_REQUESTS = 120;
const hits = new Map();

function rateLimited(req) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now > entry.reset) {
    hits.set(ip, { count: 1, reset: now + WINDOW_MS });
    if (hits.size > 5000) {
      for (const [key, v] of hits) if (now > v.reset) hits.delete(key);
    }
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_REQUESTS;
}

// Public, read-only endpoint: any origin may call it (browser-based MCP
// clients such as the MCP Inspector need this).
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, Mcp-Protocol-Version",
};

function withCors(res) {
  const headers = new Headers(res.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

async function handle(req) {
  if (rateLimited(req)) {
    return withCors(
      Response.json(
        { jsonrpc: "2.0", error: { code: -32000, message: "Too many requests; try again in a minute." }, id: null },
        { status: 429, headers: { "Retry-After": "60" } }
      )
    );
  }
  // Stateless: a fresh server and transport per request, no sessions to keep.
  const server = buildServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  try {
    await server.connect(transport);
    return withCors(await transport.handleRequest(req));
  } catch (err) {
    console.error("MCP request failed:", err);
    return withCors(
      Response.json(
        { jsonrpc: "2.0", error: { code: -32603, message: "Internal server error" }, id: null },
        { status: 500 }
      )
    );
  } finally {
    // JSON responses are complete once handleRequest returns.
    transport.close().catch(() => {});
    server.close().catch(() => {});
  }
}

export const POST = handle;

// Stateless server: no standalone event stream to open (GET) and no session
// to end (DELETE). The spec lets servers answer 405 to both.
function methodNotAllowed() {
  return new Response(null, { status: 405, headers: { ...CORS, Allow: "POST, OPTIONS" } });
}
export const GET = methodNotAllowed;
export const DELETE = methodNotAllowed;

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
