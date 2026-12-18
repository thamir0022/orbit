import { BillingSettingsPage } from '@/_pages/settings/ui/billing-settings-page'

/** Opens billing for the workspace in the settings route. */
export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  return <BillingSettingsPage slug={(await params).slug} />
}
