"use client";

import { useState } from "react";
import SyncButton from "@/components/SyncButton";
import ThemeToggle from "@/components/ThemeToggle";
import { Card, Tabs } from "@/components/ui";
import { useMutate } from "@/components/useMutate";
import { Sources, Subscribers, Watchlist } from "@/components/AlertSettings";
import { ALERT_LISTS } from "@/lib/alertLists";
import type { AlertsData } from "@/lib/alerts";

const COMPANY_LISTS = ALERT_LISTS.filter((list) => list.kind === "companies");
const TABS = [
  "General",
  "Recipients",
  ...COMPANY_LISTS.map((list) => list.name),
  "Sources",
];

export default function SettingsPanel({
  syncing,
  onSync,
  syncStatus,
  alerts,
}: {
  syncing: boolean;
  onSync: () => void;
  syncStatus: string | null;
  alerts: AlertsData;
}) {
  const [tab, setTab] = useState("General");
  const { error, busy, mutate } = useMutate();
  const list = COMPANY_LISTS.find((l) => l.name === tab);

  return (
    <div className="mt-6 space-y-5">
      <Tabs tabs={TABS} value={tab} onChange={setTab} />

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      {tab === "General" && (
        <>
          <Card
            title="Appearance"
            description="Switch between the light and dark color theme."
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-neutral-800 dark:text-neutral-200">
                  Dark mode
                </p>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Use a darker theme across the app.
                </p>
              </div>
              <ThemeToggle />
            </div>
          </Card>

          <Card
            title="Sync"
            description="Scan your inbox for new application emails and updates."
          >
            <div className="flex flex-wrap items-center gap-3">
              <SyncButton syncing={syncing} onClick={onSync} />
              {syncStatus && (
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {syncStatus}
                </p>
              )}
            </div>
          </Card>
        </>
      )}

      {tab === "Recipients" && (
        <Subscribers data={alerts.subscribers} busy={busy} mutate={mutate} />
      )}

      {list && (
        <Watchlist
          key={list.key}
          listKey={list.key}
          title={list.name}
          description={list.description}
          data={alerts.companies.filter((c) => c.listKey === list.key)}
          busy={busy}
          mutate={mutate}
        />
      )}

      {tab === "Sources" && <Sources data={alerts.sources} />}
    </div>
  );
}
