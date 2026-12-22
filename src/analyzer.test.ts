import { describe, it, expect } from "vitest";
import { analyzeDomSnapshot, formatMarkdownReport } from "./analyzer.js";

describe("analyzeDomSnapshot", () => {
  it("detects Shopify Plus, apps, pixels, payments, and SEO/GEO flags", () => {
    const report = analyzeDomSnapshot({
      url: "https://www.demo-shop.com/products/shirt",
      title: "Demo Shirt — Best Cotton",
      metaDescription: "Soft organic cotton shirt.",
      canonical: "https://www.demo-shop.com/products/shirt",
      ogTitle: "Demo Shirt",
      ogDescription: "Soft organic cotton shirt.",
      htmlSnippet: `<script src="https://cdn.shopify.com/app.js"></script><span class="shop_pay"></span>`,
      scriptUrls: [
        "https://static.klaviyo.com/onsite/js/klaviyo.js",
        "https://cdn.judge.me/assets/installed.js",
        "https://connect.facebook.net/en_US/fbevents.js",
      ],
      linkUrls: [],
      jsonLdTypes: ["Product"],
      shopifyThemeName: "Dawn",
      shopifyCurrency: "USD",
      isShopifyPlus: true,
    });

    expect(report.domain).toBe("demo-shop.com");
    expect(report.platform).toBe("Shopify Plus");
    expect(report.apps).toEqual(["Klaviyo", "Judge.me"]);
    expect(report.pixels).toEqual(["Meta Pixel"]);
    expect(report.paymentMethods).toEqual(["Shop Pay"]);
    expect(report.hasCanonical).toBe(true);
    expect(report.hasOpenGraph).toBe(true);

    const md = formatMarkdownReport(report);
    expect(md).toContain("# Store & SEO Inspection: demo-shop.com");
    expect(md).toContain("Shopify Plus");
  });
});
