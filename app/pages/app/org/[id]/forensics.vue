<script setup lang="ts">
  const route = useRoute();
  const orgId = computed(() => route.params.id as string);
  const transactions = ref<any[]>([]);
  const loading = ref(true);
  const error = ref<string | null>(null);

  const { data: orgMeta } = useAsyncData(
    `org-forensic-meta-${orgId.value}`,
    async () => {
      const response = await hcbFetch(`api/v3/organizations/${orgId.value}`);
      return { name: response.name, logo: response.logo };
    },
    { server: false }
  );

  async function loadAllTransactions() {
    const batchSize = 100;
    const loaded: any[] = [];
    let page = 1;

    while (true) {
      const data = await hcbFetch(
        `api/v3/organizations/${orgId.value}/transactions?per_page=${batchSize}&page=${page}`
      );
      loaded.push(...data);
      if (data.length < batchSize) break;
      page += 1;
    }

    transactions.value = loaded;
  }

  onMounted(async () => {
    loading.value = true;
    try {
      await loadAllTransactions();
    } catch (e) {
      error.value = e instanceof Error ? e.message : "Unable to build report.";
    } finally {
      loading.value = false;
    }
  });

  const pageTitle = computed(() =>
    orgMeta.value?.name
      ? `${orgMeta.value.name} Forensic Report - HCBScan`
      : "Forensic Report - HCBScan"
  );

  const pageDescription = computed(() =>
    orgMeta.value?.name
      ? `Forensic accountability report for ${orgMeta.value.name}`
      : "Forensic accountability report for an HCB organization"
  );

  useSeoMeta({
    title: pageTitle,
    ogTitle: pageTitle,
    description: pageDescription,
    ogDescription: pageDescription,
    ogImage: "https://hcbscan.3kh0.net/readme.png",
    twitterImage: "https://hcbscan.3kh0.net/readme.png",
  });
</script>

<template>
  <div class="space-y-6">
    <div v-if="error">
      <ErrorBanner :message="error" />
    </div>

    <div class="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
      <div>
        <p class="text-xs uppercase tracking-[0.3em] text-text-muted">
          Audit Edition
        </p>
        <h1 class="text-3xl font-bold">
          {{ orgMeta?.name || "Organization" }} Forensic Report
        </h1>
        <p class="mt-2 text-text-secondary max-w-3xl">
          High-precision filter for hospitality, AI infrastructure, Vermont HQ
          overhead, and missing evidence. Each flagged transaction includes the
          raw txn ID.
        </p>
      </div>

      <NuxtLink
        :to="`/app/org/${orgId}/txns`"
        class="inline-flex items-center justify-center rounded-lg border border-border bg-surface-2 px-4 py-2 text-sm font-medium text-text-primary hover:bg-surface-3 transition-colors"
      >
        Back to transactions
      </NuxtLink>
    </div>

    <ForensicLedger :transactions="transactions" :loading="loading" />
  </div>
</template>
