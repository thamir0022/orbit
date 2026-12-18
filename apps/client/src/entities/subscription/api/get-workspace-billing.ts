import { httpClient } from '@/shared/api/config/http-client'
import { API_ROUTES } from '@/shared/api/routes/api.routes'

interface PlanSummary {
  id: string
  name: string
  description: string
}

interface BillingOverview {
  workspaceId: string
  currentPlan: PlanSummary
  availablePlans: (PlanSummary & {
    currency: string
    monthlyPrice: number
    annualPrice: number
    isUpgrade: boolean
  })[]
}

/** Loads subscription details for the workspace selected in the client. */
export async function getWorkspaceBilling(
  workspaceId: string,
  signal: AbortSignal
) {
  const { data } = await httpClient.get<BillingOverview>(
    API_ROUTES.BILLING.OVERVIEW,
    { signal }
  )
  if (data.workspaceId !== workspaceId)
    throw new Error('Switch to this workspace to view its billing settings.')
  return data
}
