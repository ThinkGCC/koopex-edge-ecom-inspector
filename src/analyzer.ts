export interface DomSnapshot {
  url: string;
  title: string;
  metaDescription: string;
  canonical: string;
  ogTitle: string;
  ogDescription: string;
  htmlSnippet: string;
  scriptUrls: string[];
  linkUrls: string[];
  jsonLdTypes: string[];
  shopifyThemeName: string | null;
  shopifyCurrency: string | null;
  isShopifyPlus: boolean;
}

export interface StoreInspectionReport {
  domain: string;
  url: string;
  platform: string;
  isShopifyPlus: boolean;
  themeName: string | null;
  currency: string | null;
  apps: string[];
  pixels: string[];
  paymentMethods: string[];
  titleLength: number;
  metaDescriptionLength: number;
  hasCanonical: boolean;
  hasOpenGraph: boolean;
  jsonLdTypes: string[];
  inspectedAt: string;
}

interface SignatureRule {
  readonly name: string;
  readonly patterns: readonly RegExp[];
}

const APP_RULES: readonly SignatureRule[] = [
  { name: "Klaviyo", patterns: [/static\.klaviyo\.com/i, /klaviyo\.js/i] },
  { name: "Omnisend", patterns: [/omnisnippet1\.com/i, /omnisend/i] },
  { name: "Privy", patterns: [/widget\.privy\.com/i] },
  { name: "Attentive", patterns: [/cdn\.attn\.tv/i] },
  { name: "Judge.me", patterns: [/cdn\.judge\.me/i, /judgeme/i] },
  { name: "Loox", patterns: [/loox\.io\/widget/i] },
  { name: "Yotpo", patterns: [/staticw2\.yotpo\.com/i, /yotpo\.com/i] },
  { name: "Okendo", patterns: [/okendo\.io/i] },
  { name: "Stamped", patterns: [/stamped\.io/i] },
  { name: "Gorgias", patterns: [/gorgias\.chat/i, /gorgias\.io/i] },
  { name: "Tidio", patterns: [/code\.tidio\.co/i] },
  { name: "Recharge", patterns: [/rechargecdn\.com/i, /rechargeapps\.com/i] },
  { name: "ReConvert", patterns: [/reconvert/i, /stilyoapps/i] },
  { name: "Rebuy", patterns: [/rebuyengine\.com/i] },
  { name: "PageFly", patterns: [/pagefly\.io/i] },
  { name: "GemPages", patterns: [/gempages/i] },
  { name: "Smile.io", patterns: [/js\.smile\.io/i] },
  { name: "Loop Returns", patterns: [/loopreturns\.com/i] },
  { name: "Triple Whale", patterns: [/triplewhale/i, /whale3\.io/i] },
  { name: "Weglot", patterns: [/cdn\.weglot\.com/i] },
  { name: "KoopeX Trust Badges", patterns: [/koopex/i] },
];

const PIXEL_RULES: readonly SignatureRule[] = [
  { name: "Meta Pixel", patterns: [/connect\.facebook\.net/i, /fbq\s*\(/i] },
  { name: "TikTok Pixel", patterns: [/analytics\.tiktok\.com/i] },
  { name: "GA4", patterns: [/gtag\/js\?id=G-/i, /G-[A-Z0-9]{6,}/] },
  { name: "GTM", patterns: [/googletagmanager\.com\/gtm\.js/i, /GTM-[A-Z0-9]{4,}/] },
  { name: "Microsoft Clarity", patterns: [/clarity\.ms\/tag/i] },
  { name: "Hotjar", patterns: [/static\.hotjar\.com/i] },
  { name: "Pinterest", patterns: [/ct\.pinterest\.com/i] },
];

const PAYMENT_RULES: readonly SignatureRule[] = [
  { name: "Shop Pay", patterns: [/shop_pay/i, /shop\.app\/pay/i] },
  { name: "Apple Pay", patterns: [/apple-pay/i, /applePay/i] },
  { name: "PayPal", patterns: [/paypal\.com\/sdk/i, /paypalobjects\.com/i] },
  { name: "Klarna", patterns: [/klarna\.com/i, /klarnacdn\.net/i] },
  { name: "Afterpay", patterns: [/afterpay\.com/i] },
  { name: "Stripe", patterns: [/js\.stripe\.com/i] },
];

function matchRules(corpus: string, rules: readonly SignatureRule[]): string[] {
  return rules.filter((r) => r.patterns.some((p) => p.test(corpus))).map((r) => r.name);
}

export function analyzeDomSnapshot(snapshot: DomSnapshot): StoreInspectionReport {
  const corpus = [
    snapshot.htmlSnippet,
    ...snapshot.scriptUrls,
    ...snapshot.linkUrls,
  ].join("\n");

  let platform = "Custom / Unknown";
  if (/cdn\.shopify\.com/i.test(corpus) || snapshot.shopifyThemeName !== null) {
    platform = snapshot.isShopifyPlus ? "Shopify Plus" : "Shopify";
  } else if (/wp-content\/plugins\/woocommerce/i.test(corpus)) {
    platform = "WooCommerce";
  } else if (/cdn\.bigcommerce\.com/i.test(corpus)) {
    platform = "BigCommerce";
  } else if (/static\.wixstatic\.com/i.test(corpus)) {
    platform = "Wix";
  } else if (/static\.squarespace\.com/i.test(corpus)) {
    platform = "Squarespace";
  }

  const domain = new URL(snapshot.url).hostname.replace(/^www\./, "");

  return {
    domain,
    url: snapshot.url,
    platform,
    isShopifyPlus: snapshot.isShopifyPlus,
    themeName: snapshot.shopifyThemeName,
    currency: snapshot.shopifyCurrency,
    apps: matchRules(corpus, APP_RULES),
    pixels: matchRules(corpus, PIXEL_RULES),
    paymentMethods: matchRules(corpus, PAYMENT_RULES),
    titleLength: snapshot.title.trim().length,
    metaDescriptionLength: snapshot.metaDescription.trim().length,
    hasCanonical: Boolean(snapshot.canonical.trim()),
    hasOpenGraph: Boolean(snapshot.ogTitle.trim() && snapshot.ogDescription.trim()),
    jsonLdTypes: snapshot.jsonLdTypes,
    inspectedAt: new Date().toISOString(),
  };
}

export function formatMarkdownReport(report: StoreInspectionReport): string {
  return [
    `# Store & SEO Inspection: ${report.domain}`,
    `- **URL:** ${report.url}`,
    `- **Platform:** ${report.platform}`,
    `- **Shopify Theme:** ${report.themeName ?? "N/A"}`,
    `- **Currency:** ${report.currency ?? "N/A"}`,
    `- **Apps (${report.apps.length}):** ${report.apps.join(", ") || "None detected"}`,
    `- **Pixels:** ${report.pixels.join(", ") || "None detected"}`,
    `- **Payments:** ${report.paymentMethods.join(", ") || "None detected"}`,
    `- **Title Length:** ${report.titleLength} chars`,
    `- **JSON-LD Types:** ${report.jsonLdTypes.join(", ") || "None"}`,
    `- **Canonical:** ${report.hasCanonical ? "Yes" : "No"} | **OpenGraph:** ${report.hasOpenGraph ? "Yes" : "No"}`,
  ].join("\n");
}
