"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SidebarTrigger } from "@orbit/ui/components/sidebar";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@orbit/ui/components/select";
import { dashboardMetrics } from "./api/dashboard.api";
import { reportingPeriods, type Period } from "./api/types";
import { DashboardCharts } from "./dashboard-charts";
import { Directory } from "./directory";
import { DashboardFeedback } from "./dashboard-feedback";

/** Shows platform growth for the selected period and the latest registrations. */
export default function Dashboard() {
  const [period, setPeriod] = useState<Period>("this-month");
  const { data, error, refetch } = useQuery(dashboardMetrics(period));

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 p-2 sm:p-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <SidebarTrigger className="md:hidden" />
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Dashboard
          </h1>
        </div>
        <Select
          value={period}
          onValueChange={(value) => setPeriod(value as Period)}
        >
          <SelectTrigger
            aria-label={`Reporting period, ${reportingPeriods[period]}`}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" align="end">
            <SelectGroup>
              {Object.entries(reportingPeriods).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </header>
      {error || !data ? (
        <DashboardFeedback
          label="dashboard metrics"
          error={error}
          retry={refetch}
        />
      ) : (
        <DashboardCharts metrics={data} period={period} />
      )}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Directory kind="users" preview />
        <Directory kind="workspaces" preview />
      </div>
    </div>
  );
}
