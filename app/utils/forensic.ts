type AnyRecord = Record<string, any>;

const SOCIAL_TERMS = [
  "Hotel",
  "Inn",
  "Boutique",
  "Wine",
  "Liquor",
  "Bistro",
  "Cafe",
  "Gallery",
  "Vineyard",
  "Spirits",
  "Cellars",
  "Resort",
  "Spa",
  "Steakhouse",
];

const SOCIAL_BROAD_TERMS = [
  "Catering",
  "Event",
  "Dinner",
  "Lunch",
  "Breakfast",
  "Grocery",
  "Market",
  "Provisions",
  "Restaurant",
];

const APPROVED_VENDORS = [
  "Bambu",
  "Prusa",
  "DigiKey",
  "Adafruit",
  "Raspberry Pi",
  "Mouser",
  "McMaster-Carr",
  "SparkFun",
  "PCBWay",
  "JLCPCB",
  "LCSC",
  "SendCutSend",
  "VEX Robotics",
  "WestCoast Products",
  "REV Robotics",
];

const AI_INFRA_VENDORS = [
  "Anysphere",
  "Cursor",
  "Anthropic",
  "OpenAI",
  "Genderize",
  "Pinecone",
  "LangChain",
];

const PLATFORM_OVERHEADS = [
  "Google Cloud",
  "Google Cloud Platform",
  "Google Maps API",
  "Google Maps",
  "AWS",
  "Amazon Web Services",
  "Azure",
  "Microsoft Azure",
  "Twilio",
  "Twilio SendGrid",
  "SendGrid",
];

const LUXURY_THRESHOLD_CENTS = 5_000;
const SOCIAL_THRESHOLD_CENTS = 10_000;

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeCompact(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function asString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function getValueAtPath(source: AnyRecord, path: string) {
  return path.split(".").reduce<any>((current, key) => {
    if (current && typeof current === "object" && key in current) {
      return current[key];
    }
    return undefined;
  }, source);
}

function firstString(source: AnyRecord, paths: string[]) {
  for (const path of paths) {
    const value = getValueAtPath(source, path);
    const str = asString(value);
    if (str) return str;
  }
  return "";
}

function getAmountCents(txn: AnyRecord) {
  const value = txn.amount_cents ?? txn.amountCents ?? txn.amount ?? 0;
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
}

function levenshteinWithin(a: string, b: string, maxDistance = 1) {
  if (Math.abs(a.length - b.length) > maxDistance) return false;
  if (a === b) return true;

  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    let rowMin = current[0];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const value = Math.min(
        prev[j] + 1,
        current[j - 1] + 1,
        prev[j - 1] + cost
      );
      current.push(value);
      rowMin = Math.min(rowMin, value);
    }
    if (rowMin > maxDistance) return false;
    prev = current;
  }

  return prev[b.length] <= maxDistance;
}

function matchesLooseTerm(text: string, term: string) {
  const raw = text.trim();
  if (!raw) return false;

  const compactText = normalizeCompact(raw);
  const compactTerm = normalizeCompact(term);
  if (!compactTerm) return false;

  if (compactTerm.length >= 5 && compactText.includes(compactTerm)) return true;

  const fuzzyRegex = new RegExp(
    compactTerm
      .split("")
      .map((char) => `${escapeRegex(char)}+`)
      .join("[^a-z0-9]*"),
    "i"
  );
  if (fuzzyRegex.test(raw)) return true;

  const textTokens = compactText.match(/[a-z0-9]+/g) || [compactText];
  return textTokens.some((token) =>
    levenshteinWithin(token, compactTerm, Math.max(1, Math.floor(compactTerm.length / 5)))
  );
}

function buildSearchText(txn: AnyRecord) {
  const parts = [
    firstString(txn, ["vendor", "merchant_name", "merchantName", "payee"]),
    firstString(txn, ["memo", "description", "note", "details"]),
  ];

  return parts.filter(Boolean).join(" ");
}

function buildLocationText(txn: AnyRecord) {
  const parts = [
    firstString(txn, [
      "location",
      "location_name",
      "merchant_location",
      "merchantLocation",
      "address",
      "address1",
      "city",
      "state",
      "state_name",
      "stateCode",
      "region",
      "country",
    ]),
    firstString(txn, [
      "location.city",
      "location.state",
      "location.region",
      "location.address",
      "location.name",
    ]),
  ];

  return parts.filter(Boolean).join(" ");
}

function getReceiptUrl(txn: AnyRecord) {
  const direct = getValueAtPath(txn, "receipt_url") ?? getValueAtPath(txn, "receiptUrl");
  if (direct === null || direct === undefined) return direct;
  if (typeof direct === "string") return direct.trim();
  return direct;
}

function isExplicitlyUnverified(txn: AnyRecord) {
  const verified = txn.is_verified ?? txn.isVerified ?? txn.verified;
  if (verified === false) return true;

  const receiptUrl = getReceiptUrl(txn);
  if (receiptUrl === null) return true;
  if (typeof receiptUrl === "string" && receiptUrl.length === 0) return true;

  const receiptsMissing = txn.receipts?.missing;
  if (receiptsMissing === true) return true;

  return false;
}

function matchesAnyWord(text: string, terms: string[]) {
  return terms.some((term) =>
    normalizeCompact(term).length <= 4
      ? new RegExp(`\\b${escapeRegex(term)}\\b`, "i").test(text)
      : matchesLooseTerm(text, term)
  );
}

function matchesAnyApprovedVendor(text: string) {
  return APPROVED_VENDORS.some((vendor) => matchesLooseTerm(text, vendor));
}

function hasVermontLocation(txn: AnyRecord) {
  const locationText = buildLocationText(txn);
  if (!locationText) return false;

  return /\bVermont\b/i.test(locationText) || /\bVT\b/i.test(locationText);
}

function classifySocial(txn: AnyRecord, vendorText: string, amountCents: number) {
  const isApproved = matchesAnyApprovedVendor(vendorText);
  if (isApproved) return false;

  const exactIn = /\bIn\b/.test(vendorText);
  const boutiqueInn = /\bInn\b/i.test(vendorText);
  const luxuryMatch = matchesAnyWord(vendorText, SOCIAL_TERMS);
  const broadMatch =
    amountCents >= SOCIAL_THRESHOLD_CENTS &&
    matchesAnyWord(vendorText, SOCIAL_BROAD_TERMS);
  const trapMatch = exactIn || boutiqueInn;

  return (
    (amountCents >= LUXURY_THRESHOLD_CENTS && luxuryMatch) ||
    broadMatch ||
    trapMatch
  );
}

function classifyInfra(vendorText: string) {
  return matchesAnyWord(vendorText, [...AI_INFRA_VENDORS, ...PLATFORM_OVERHEADS]);
}

export function analyzeForensicTransactions(txns: AnyRecord[] = []) {
  const summary = {
    luxurySocialCents: 0,
    aiInfraCents: 0,
    unverifiedCents: 0,
  };

  const flagged = txns
    .map((txn) => {
      const amountCents = Math.abs(getAmountCents(txn));
      const vendorText = buildSearchText(txn) || firstString(txn, ["id"]);
      const flags: string[] = [];
      const reasons: string[] = [];

      const social = classifySocial(txn, vendorText, amountCents);
      const infra = classifyInfra(vendorText);
      const hqOverhead = hasVermontLocation(txn);
      const unverified = isExplicitlyUnverified(txn);

      if (social) {
        flags.push("SOCIAL");
        reasons.push("Vendor or memo matches hospitality/social criteria");
        summary.luxurySocialCents += amountCents;
      }

      if (infra) {
        flags.push("AI-INFRA");
        reasons.push("Vendor matches infrastructure or AI SaaS criteria");
        summary.aiInfraCents += amountCents;
      }

      if (hqOverhead) {
        flags.push("HQ-OVERHEAD");
        reasons.push("Location evidence points to Vermont");
      }

      if (unverified) {
        flags.push("UNVERIFIED");
        reasons.push("Receipt URL is missing or verification is false");
        summary.unverifiedCents += amountCents;
      }

      const flaggedTxn = flags.length
        ? {
            ...txn,
            __audit: {
              amountCents,
              vendorText,
              flags,
              reasons,
              hqOverhead,
              social,
              infra,
              unverified,
            },
          }
        : null;

      return flaggedTxn;
    })
    .filter(Boolean) as AnyRecord[];

  return {
    summary,
    flagged,
  };
}

export function auditDisplayName(txn: AnyRecord) {
  return (
    firstString(txn, ["vendor", "merchant_name", "merchantName", "memo", "description"]) ||
    txn.id ||
    "Unknown txn"
  );
}

export function auditReceiptState(txn: AnyRecord) {
  if (isExplicitlyUnverified(txn)) return "Missing evidence";
  return "Verified";
}
