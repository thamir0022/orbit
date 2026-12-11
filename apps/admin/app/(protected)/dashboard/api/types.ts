export const reportingPeriods = {
  "this-month": "This month",
  "last-month": "Last month",
  "3-months": "3 months",
  "6-months": "6 months",
  "1-year": "1 year",
  "2-years": "2 years",
  "3-years": "3 years",
  "4-years": "4 years",
  "5-years": "5 years",
  "all-time": "All time",
} as const;
export type Period = keyof typeof reportingPeriods;
export type DirectoryKind = "users" | "workspaces";
export interface Bucket {
  date: string;
  count: number;
}
export interface Metric {
  total: number;
  current: Bucket[];
  previous: Bucket[];
}
export interface DateRange {
  start: string;
  end: string;
}
export interface DashboardMetrics {
  current: DateRange;
  previous: DateRange;
  users: Metric;
  workspaces: Metric;
}
export interface DirectoryPage {
  items: {
    id: string;
    name: string;
    detail: string;
    createdAt: string;
    avatarUrl?: string;
  }[];
  hasMore: boolean;
}
