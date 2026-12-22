import { analyzeDomSnapshot, formatMarkdownReport, type DomSnapshot, type StoreInspectionReport } from "./analyzer.js";

function collectPageSnapshot(): DomSnapshot {
  const scriptUrls = Array.from(document.querySelectorAll("script[src]"))
    .map((el) => el.getAttribute("src") || "")
    .filter(Boolean);
  const linkUrls = Array.from(document.querySelectorAll("link[href]"))
    .map((el) => el.getAttribute("href") || "")
    .filter(Boolean);

  const jsonLdTypes = new Set<string>();
  document.querySelectorAll('script[type="application/ld+json"]').forEach((el) => {
    try {
      const parsed = JSON.parse(el.textContent || "{}") as Record<string, unknown>;
      const pushType = (node: unknown) => {
        if (!node || typeof node !== "object") return;
        const rec = node as Record<string, unknown>;
        if (typeof rec["@type"] === "string") jsonLdTypes.add(rec["@type"]);
        if (Array.isArray(rec["@graph"])) rec["@graph"].forEach(pushType);
      };
      pushType(parsed);
    } catch {
      // Ignore malformed JSON-LD
    }
  });

  const html = document.documentElement.outerHTML.slice(0, 120000);
  const themeMatch = html.match(/Shopify\.theme\s*=\s*\{[^}]*"name"\s*:\s*"([^"]+)"/);
  const currencyMatch = html.match(/Shopify\.currency\s*=\s*\{[^}]*"active"\s*:\s*"([A-Z]{3})"/);
  const isShopifyPlus =
    /checkout\.shopifyplus\.com/i.test(html) ||
    /Shopify\.Checkout\.isPlus/i.test(html) ||
    /"plan_name"\s*:\s*"shopify_plus"/i.test(html);

  return {
    url: window.location.href,
    title: document.title || "",
    metaDescription:
      document.querySelector('meta[name="description"]')?.getAttribute("content") || "",
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") || "",
    ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute("content") || "",
    ogDescription:
      document.querySelector('meta[property="og:description"]')?.getAttribute("content") || "",
    htmlSnippet: html,
    scriptUrls,
    linkUrls,
    jsonLdTypes: [...jsonLdTypes],
    shopifyThemeName: themeMatch?.[1] ?? null,
    shopifyCurrency: currencyMatch?.[1] ?? null,
    isShopifyPlus,
  };
}

function renderPills(containerId: string, items: string[], pillClass: string, emptyLabel: string): void {
  const el = document.getElementById(containerId);
  if (!el) return;
  el.innerHTML = "";
  if (items.length === 0) {
    const span = document.createElement("span");
    span.className = "pill";
    span.textContent = emptyLabel;
    el.appendChild(span);
    return;
  }
  for (const item of items) {
    const span = document.createElement("span");
    span.className = `pill ${pillClass}`;
    span.textContent = item;
    el.appendChild(span);
  }
}

function setText(id: string, text: string): void {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

let latestReport: StoreInspectionReport | null = null;

async function scanActiveTab(): Promise<void> {
  const loadingEl = document.getElementById("loading");
  const errorEl = document.getElementById("error-box");
  const resultsEl = document.getElementById("results");

  loadingEl?.classList.remove("hidden");
  errorEl?.classList.add("hidden");
  resultsEl?.classList.add("hidden");

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !tab.url || !/^https?:\/\//i.test(tab.url)) {
      throw new Error("Open an http:// or https:// website tab to inspect.");
    }

    setText("domain-label", new URL(tab.url).hostname);

    const injected = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: collectPageSnapshot,
    });

    const snapshot = injected[0]?.result;
    if (!snapshot) {
      throw new Error("Could not read page DOM.");
    }

    const report = analyzeDomSnapshot(snapshot);
    latestReport = report;

    setText("platform-badge", report.platform);
    setText("theme-value", report.themeName ?? "Not detected");
    setText("currency-value", report.currency ?? "-");
    setText("apps-count", String(report.apps.length));

    renderPills("apps-list", report.apps, "pill-blue", "No Shopify apps detected");
    renderPills("pixels-list", report.pixels, "pill-green", "No pixels");
    renderPills("payments-list", report.paymentMethods, "pill-amber", "No payment icons");

    setText("title-len", `${report.titleLength} chars`);
    setText("jsonld-value", report.jsonLdTypes.join(", ") || "None");
    setText(
      "seo-flags",
      `Canonical: ${report.hasCanonical ? "Yes" : "No"} · OG: ${report.hasOpenGraph ? "Yes" : "No"}`
    );

    loadingEl?.classList.add("hidden");
    resultsEl?.classList.remove("hidden");
  } catch (err) {
    loadingEl?.classList.add("hidden");
    if (errorEl) {
      errorEl.textContent = err instanceof Error ? err.message : String(err);
      errorEl.classList.remove("hidden");
    }
  }
}

document.getElementById("refresh-btn")?.addEventListener("click", () => {
  void scanActiveTab();
});

document.getElementById("copy-json-btn")?.addEventListener("click", async () => {
  if (!latestReport) return;
  await navigator.clipboard.writeText(JSON.stringify(latestReport, null, 2));
  setText("copy-json-btn", "Copied JSON!");
  setTimeout(() => setText("copy-json-btn", "Copy JSON Report"), 1200);
});

document.getElementById("copy-md-btn")?.addEventListener("click", async () => {
  if (!latestReport) return;
  await navigator.clipboard.writeText(formatMarkdownReport(latestReport));
  setText("copy-md-btn", "Copied MD!");
  setTimeout(() => setText("copy-md-btn", "Copy Markdown"), 1200);
});

void scanActiveTab();
