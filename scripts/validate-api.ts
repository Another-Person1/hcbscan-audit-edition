#!/usr/bin/env bun

import { writeFileSync } from "fs";
import { join } from "path";

type Transaction = {
  id: string;
  vendor: string;
  amount_cents: number;
  is_verified: boolean;
  receipt_url: string | null;
};

const ROOT = join(import.meta.dirname, "..");
const APPROVED_STEM = [
  "Bambu",
  "Prusa",
  "DigiKey",
  "Adafruit",
  "Mouser",
  "McMaster-Carr",
  "SparkFun",
  "PCBWay",
  "JLCPCB",
  "LCSC",
  "SendCutSend",
  "VEX Robotics",
];

const LUXURY_TERMS = [
  "Hotel",
  "Inn",
  "Boutique",
  "Wine",
  "Liquor",
  "Bistro",
  "Cafe",
  "Gallery",
  "Vineyard",
  "Resort",
  "Spa",
];

const AI_INFRA_TERMS = [
  "Anysphere",
  "Cursor",
  "Anthropic",
  "OpenAI",
  "Genderize",
  "Google Cloud",
  "Google Maps",
];

const transactions: Transaction[] = [
  {
    id: "txn_demo_001",
    vendor: "Bambu Lab",
    amount_cents: 16900,
    is_verified: true,
    receipt_url: "https://example.com/receipt/1",
  },
  {
    id: "txn_demo_002",
    vendor: "OpenAI",
    amount_cents: 4200,
    is_verified: false,
    receipt_url: null,
  },
  {
    id: "txn_demo_003",
    vendor: "Wine Cellar Inn",
    amount_cents: 8900,
    is_verified: true,
    receipt_url: "https://example.com/receipt/3",
  },
];

function toDollars(cents: number) {
  return (cents / 100).toFixed(2);
}

function matches(term: string, vendor: string) {
  return new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(
    vendor
  );
}

function isApprovedStem(vendor: string) {
  return APPROVED_STEM.some((term) => matches(term, vendor));
}

function classify(txn: Transaction) {
  const flags: string[] = [];
  const amount = txn.amount_cents;
  const vendor = txn.vendor;

  if (
    !isApprovedStem(vendor) &&
    amount >= 5000 &&
    LUXURY_TERMS.some((term) => matches(term, vendor))
  ) {
    flags.push("[LUXURY]");
  }

  if (AI_INFRA_TERMS.some((term) => matches(term, vendor))) {
    flags.push("[AI/INFRA]");
  }

  if (!txn.is_verified || txn.receipt_url === null) {
    flags.push("[UNVERIFIED]");
  }

  return {
    ...txn,
    flags,
  };
}

const audited = transactions.map(classify);

const luxuryTotal = audited
  .filter((txn) => txn.flags.includes("[LUXURY]"))
  .reduce((sum, txn) => sum + txn.amount_cents, 0);

const hardwareTotal = audited
  .filter((txn) => isApprovedStem(txn.vendor))
  .reduce((sum, txn) => sum + txn.amount_cents, 0);

const ratio = hardwareTotal === 0 ? "N/A" : (luxuryTotal / hardwareTotal).toFixed(2);

const mdRows = audited.map(
  (txn) =>
    `| ${txn.id} | ${txn.vendor} | $${toDollars(txn.amount_cents)} | ${txn.flags.join(
      " "
    ) || "—"} |`
);

const report = [
  "# Audit Report",
  "",
  "| Txn ID | Vendor | Amount | Flags |",
  "| --- | --- | ---: | --- |",
  ...mdRows,
  "",
  `**Wine-to-Hardware Ratio:** ${ratio}`,
  "",
].join("\n");

const csvLines = [
  "txn_id,vendor,amount_cents,flags,is_verified,receipt_url",
  ...audited.map(
    (txn) =>
      [
        txn.id,
        `"${txn.vendor.replace(/"/g, '""')}"`,
        txn.amount_cents,
        `"${txn.flags.join(" ").replace(/"/g, '""')}"`,
        txn.is_verified,
        txn.receipt_url ? `"${txn.receipt_url.replace(/"/g, '""')}"` : "",
      ].join(",")
  ),
].join("\n");

writeFileSync(join(ROOT, "AUDIT_REPORT.md"), report, "utf-8");
writeFileSync(join(ROOT, "audit_results.csv"), csvLines, "utf-8");
