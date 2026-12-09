// Read-only, public data for the MCP server (app/api/mcp/route.js).
//
// Everything returned here is already shown to the public on the website:
// active reports, published blog posts, unprotected flipbooks and company
// details. Never add passwords, enquiries, unpublished drafts, sample PDFs
// or protected (watermarked / non-editable) files without adding sign-in to
// the MCP endpoint first.

import db from "./db";
import { getAllReports, getReportBySlug } from "./report-service";
import { getPostBySlug } from "./blog-service";
import { toPublicFlipbook } from "./flipbook-service";
import { ORGANIZATION, SITE_URL } from "./seo";

const clip = (value, max) => {
  const s = String(value ?? "").replace(/\s+/g, " ").trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
};

function htmlToText(html) {
  return String(html || "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|tr|blockquote)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&rsquo;|&lsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&ndash;/g, "–")
    .replace(/&mdash;/g, "—")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}

// Every word of the query must appear somewhere in the item's text; items
// matching more often rank higher.
function matchScore(query, fields) {
  const words = String(query || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1);
  if (!words.length) return 1;
  const hay = fields.join(" ").toLowerCase();
  let score = 0;
  for (const w of words) {
    const hits = hay.split(w).length - 1;
    if (!hits) return 0;
    score += hits;
  }
  return score;
}

const reportUrl = (slug) => `${SITE_URL}/reports/${encodeURIComponent(slug)}`;

// Same rule as the LBI Reports page: report_type 'lbi', or an older report
// whose category is one of the LBI categories.
async function lbiSlugs() {
  return new Set((await getAllReports({ reportType: "lbi" })).map((r) => r.slug));
}

function reportSummary(r, lbi) {
  return {
    title: r.title,
    slug: r.slug,
    url: reportUrl(r.slug),
    type: lbi.has(r.slug) ? "lbi" : "market",
    category: r.category || null,
    country: r.country || null,
    region: r.region || null,
    period: r.period || null,
    price: r.price ? `${r.currency || ""} ${r.price}`.trim() : null,
    summary: clip(r.metaDescription || r.description || r.heroDescription, 300),
  };
}

export async function searchReports({ query, type = "all", country, category, limit = 10 }) {
  const [all, lbi] = await Promise.all([getAllReports(), lbiSlugs()]);
  const wanted = all.filter((r) => r.isActive && r.slug).filter((r) => {
    if (type === "lbi" && !lbi.has(r.slug)) return false;
    if (type === "market" && lbi.has(r.slug)) return false;
    if (country && !String(r.country || "").toLowerCase().includes(country.toLowerCase())) return false;
    if (category && !String(r.category || "").toLowerCase().includes(category.toLowerCase())) return false;
    return true;
  });
  const scored = wanted
    .map((r) => ({
      r,
      score: matchScore(query, [
        r.title,
        r.previewTitle,
        r.description,
        r.metaDescription,
        r.category,
        r.country,
        r.region,
        (r.tags || []).join(" "),
      ]),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || String(b.r.updatedAt).localeCompare(String(a.r.updatedAt)));
  return {
    total: scored.length,
    reports: scored.slice(0, limit).map((x) => reportSummary(x.r, lbi)),
  };
}

const listOf = (items, max, len) =>
  (Array.isArray(items) ? items : [])
    .slice(0, max)
    .map((x) => (typeof x === "string" ? clip(x, len) : x));

export async function getReport(slug) {
  const r = await getReportBySlug(String(slug || "").trim());
  if (!r || !r.isActive) return null;
  return {
    ...reportSummary(r, await lbiSlugs()),
    publisher: r.publisher || null,
    format: r.formatText || null,
    license: r.licenseText || null,
    delivery: r.deliveryText || null,
    pages: r.pages || null,
    geography: r.geography || null,
    forecast: r.forecastText || null,
    description: clip(r.description, 2000),
    overview: clip(r.heroDescription, 2000) || null,
    whyThisReport: clip(r.whyThisReport, 2000) || null,
    highlights: listOf(r.highlights, 20, 300),
    tableOfContents: listOf(r.sections, 40, 300),
    whoItIsFor: listOf(r.buyers, 20, 200),
    deliverables: listOf(r.deliverables, 20, 300),
    faqs: listOf(r.faqs, 15, 600),
    lastUpdated: r.updatedAt || r.createdAt || null,
  };
}

const postUrl = (slug) => `${SITE_URL}/web-blog/${encodeURIComponent(slug)}`;
const isoDate = (v) => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : null;
};

export async function searchBlogPosts({ query, category, limit = 10 }) {
  const [rows] = await db.query(
    `SELECT p.title, p.slug, p.excerpt, p.published_at, p.created_at,
            c.name AS category_name
     FROM posts p
     LEFT JOIN categories c ON c.id = p.category_id
     WHERE p.status = 'published'
     ORDER BY COALESCE(p.published_at, p.created_at) DESC
     LIMIT 500`
  );
  const matches = (rows || [])
    .filter((p) => p.slug)
    .filter(
      (p) =>
        !category ||
        String(p.category_name || "").toLowerCase().includes(category.toLowerCase())
    )
    .map((p) => ({ p, score: matchScore(query, [p.title, p.excerpt, p.category_name]) }))
    .filter((x) => x.score > 0);
  // With a query, best matches first; otherwise newest first (the SQL order).
  if (query) matches.sort((a, b) => b.score - a.score);
  return {
    total: matches.length,
    posts: matches.slice(0, limit).map(({ p }) => ({
      title: p.title,
      slug: p.slug,
      url: postUrl(p.slug),
      date: isoDate(p.published_at || p.created_at),
      category: p.category_name || null,
      excerpt: clip(htmlToText(p.excerpt), 300) || null,
    })),
  };
}

const MAX_POST_CHARS = 15000;

export async function getBlogPost(slug) {
  const { post } = await getPostBySlug(String(slug || "").trim());
  if (!post || post.status !== "published") return null;
  const text = htmlToText(post.content);
  return {
    title: post.title,
    slug: post.slug,
    url: postUrl(post.slug),
    date: isoDate(post.published_at || post.created_at),
    category: post.category_name || null,
    text: text.length > MAX_POST_CHARS ? `${text.slice(0, MAX_POST_CHARS)}…` : text,
    truncated: text.length > MAX_POST_CHARS,
  };
}

export async function listFlipbooks({ query, limit = 20 }) {
  const [rows] = await db.query(`SELECT * FROM pdf`);
  const matches = (rows || [])
    .map(toPublicFlipbook)
    // Client-stamped and non-editable copies stay out of the listing.
    .filter((f) => f.protection === "none" && f.title_slug && f.content)
    .map((f) => ({ f, score: matchScore(query, [f.title]) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => (query ? b.score - a.score : Number(b.f.id) - Number(a.f.id)));
  return {
    total: matches.length,
    flipbooks: matches.slice(0, limit).map(({ f }) => ({
      title: f.title,
      url: `${SITE_URL}/reports/flipbook/${encodeURIComponent(f.title_slug)}`,
      pageFormat: f.page_format || null,
    })),
  };
}

export function getCompanyInfo() {
  const o = ORGANIZATION;
  return {
    name: o.name,
    brand: o.brand,
    website: o.url,
    summary:
      "RACE Innovations is a Chennai-based automotive consulting firm, incorporated in 2011, specialising in commercial vehicles, their applications and logistics: automotive market intelligence (market, EV and segment reports, OEM benchmarking, forecasts) and ODC (over-dimensional cargo) route surveys through its Location-Based Intelligence (LBI) practice.",
    services: [
      { name: "Market reports", url: `${SITE_URL}/market-report` },
      { name: "LBI and ODC route survey reports", url: `${SITE_URL}/lbi-reports` },
      { name: "ODC route survey service (LBI)", url: `${SITE_URL}/intellect/lbi` },
      { name: "Intellect: market research and consulting", url: `${SITE_URL}/intellect` },
      { name: "Technic: vehicle and application engineering", url: `${SITE_URL}/technic` },
      { name: "Connect: India market entry support", url: `${SITE_URL}/connect` },
      { name: "IT services", url: `${SITE_URL}/it` },
      { name: "Accounting, tax and legal advisory", url: `${SITE_URL}/accounting-and-legal` },
    ],
    contact: {
      email: o.email,
      phone: o.telephone,
      address: `${o.address.streetAddress}, ${o.address.addressLocality} ${o.address.postalCode}, ${o.address.addressRegion}, India`,
      contactPage: `${SITE_URL}/contact`,
    },
    corporateProfile: `${SITE_URL}/corporate-profile`,
    social: o.sameAs,
  };
}
