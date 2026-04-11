<script setup lang="ts">
  import {
    analyzeForensicTransactions,
    auditDisplayName,
  } from "~/utils/forensic";

  const props = defineProps<{
    transactions: any[];
    loading?: boolean;
  }>();

  const audit = computed(() => analyzeForensicTransactions(props.transactions));

  const summaryRows = computed(() => [
    {
      label: "Total Luxury / Social Spend",
      value: fixMoney(audit.value.summary.luxurySocialCents, true),
      detail: `${audit.value.flagged.filter((txn) => txn.__audit.social).length} txn(s)`,
      tone: "text-amber-300",
    },
    {
      label: "Total AI / SaaS Infrastructure Spend",
      value: fixMoney(audit.value.summary.aiInfraCents, true),
      detail: `${audit.value.flagged.filter((txn) => txn.__audit.infra).length} txn(s)`,
      tone: "text-sky-300",
    },
    {
      label: "Total Unverified Spend",
      value: fixMoney(audit.value.summary.unverifiedCents, true),
      detail: `${audit.value.flagged.filter((txn) => txn.__audit.unverified).length} txn(s)`,
      tone: "text-rose-300",
    },
  ]);
</script>

<template>
  <UCard padding="p-6">
    <div class="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
      <div>
        <p class="text-xs uppercase tracking-[0.3em] text-text-muted">
          Forensic Summary
        </p>
        <h2 class="text-2xl font-bold">Accountability ledger</h2>
        <p class="text-sm text-text-secondary mt-1">
          Flags are computed from vendor text, memo context, Vermont location
          evidence, and missing receipt signals. Approved STEM vendors are
          exempt from luxury/social flags unless they are unverified.
        </p>
      </div>
      <p class="text-xs text-text-muted max-w-md">
        Raw txn IDs are surfaced below for every flagged item. Categories can
        overlap, so spend totals are intentionally not mutually exclusive.
      </p>
    </div>

    <div v-if="loading" class="flex flex-col items-center justify-center py-12">
      <Spinner />
      <p class="mt-4 text-white animate-pulse">Loading forensic ledger...</p>
    </div>

    <template v-else>
      <div class="mt-6 overflow-x-auto rounded-xl border border-border">
        <table class="w-full text-sm">
          <thead class="bg-surface-2/80 text-text-secondary">
            <tr>
              <th class="px-4 py-3 text-left font-medium">Metric</th>
              <th class="px-4 py-3 text-left font-medium">Total Spend</th>
              <th class="px-4 py-3 text-left font-medium">Count</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr v-for="row in summaryRows" :key="row.label">
              <td class="px-4 py-3 font-medium text-text-primary">
                {{ row.label }}
              </td>
              <td :class="['px-4 py-3 text-xl font-bold tabular-nums', row.tone]">
                {{ row.value }}
              </td>
              <td class="px-4 py-3 text-text-secondary">
                {{ row.detail }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="mt-8">
        <h3 class="text-lg font-semibold mb-3">Flagged Transactions</h3>
        <div v-if="audit.flagged.length" class="overflow-x-auto rounded-xl border border-border">
          <table class="w-full text-sm">
            <thead class="bg-surface-2/80 text-text-secondary">
              <tr>
                <th class="text-left font-medium px-4 py-3">Raw Txn ID</th>
                <th class="text-left font-medium px-4 py-3">Amount</th>
                <th class="text-left font-medium px-4 py-3">Vendor / Memo</th>
                <th class="text-left font-medium px-4 py-3">Flags</th>
                <th class="text-left font-medium px-4 py-3">Evidence</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border">
              <tr
                v-for="txn in audit.flagged"
                :key="txn.id"
                class="align-top bg-surface/30 hover:bg-surface/50 transition-colors"
              >
                <td class="px-4 py-3 font-mono text-xs text-text-primary">
                  {{ txn.id }}
                </td>
                <td class="px-4 py-3 whitespace-nowrap font-semibold">
                  {{ fixMoney(txn.__audit.amountCents, true) }}
                </td>
                <td class="px-4 py-3">
                  <div class="font-medium text-text-primary">
                    {{ auditDisplayName(txn) }}
                  </div>
                  <div class="text-xs text-text-muted mt-1 break-words">
                    {{ txn.__audit.vendorText || "No vendor text captured" }}
                  </div>
                </td>
                <td class="px-4 py-3">
                  <div class="flex flex-wrap gap-1">
                    <UBadge
                      v-for="flag in txn.__audit.flags"
                      :key="flag"
                      :variant="
                        flag === 'UNVERIFIED'
                          ? 'red'
                          : flag === 'AI-INFRA'
                            ? 'blue'
                            : flag === 'HQ-OVERHEAD'
                              ? 'yellow'
                              : 'green'
                      "
                      size="sm"
                    >
                      {{ flag }}
                    </UBadge>
                  </div>
                </td>
                <td class="px-4 py-3 text-xs text-text-secondary">
                  <ul class="space-y-1">
                    <li v-for="reason in txn.__audit.reasons" :key="reason">
                      {{ reason }}
                    </li>
                  </ul>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div
          v-else
          class="rounded-xl border border-border bg-surface-2/40 p-6 text-sm text-text-muted"
        >
          No transactions matched the forensic filter.
        </div>
      </div>
    </template>
  </UCard>
</template>
