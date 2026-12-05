# Subscription foundation

Phase 1 implements the catalog and workspace billing records described in the [subscription roadmap](./subscription-roadmap.md). Prices are whole-interval amounts in INR paise. Storage uses decimal MB and GB. A quota of `null` is unlimited, a quota of zero allows no consumption, and a trial duration of zero disables new trials.

## Rollout

Pause workspace resource mutations and file cleanup workers during rollout. Build the updated API and run the following command against the intended Orbit deployment before enabling quota enforcement. The Docker helper runs the compiled CLI inside the API service.

```sh
pnpm subscription:sync
```

For an API deployed outside Docker, use `pnpm --filter api build` followed by `pnpm --filter api cli:subscription-sync` with the existing API configuration. MongoDB must support transactions. Phase 1 uses the existing database and requires no additional environment variables or payment-provider setup.

The command creates the subscription indexes, inserts missing Free, Starter, Pro and Business plans, and scans workspaces one at a time. It reconciles existing usage snapshots with current resources and marks expired pending invitations. Each workspace commits independently. Rerun the command after an interruption, then resume writes and workers when it finishes. Existing catalog edits and billing agreements are preserved.

## Provisioning and usage

Both sign-up and authenticated workspace creation save the workspace, owner membership, active Free subscription and initial usage in one MongoDB transaction. The Free plan must be available and have zero monthly and annual prices. Each workspace starts with one member, zero projects, zero teams, and zero used or reserved bytes. Trial eligibility starts unused.

For existing workspaces the backfill counts all non-deleted projects and teams, including archived resources. It counts the owner once, other active members, and unexpired pending invitations. The File module's workspace-level storage ledger supplies used and reserved bytes, including retained files awaiting permanent deletion. Personal storage is separate. Usage may exceed the Free limits.

## Resource-limit enforcement

Phase 3 checks the effective plan from the catalog on each capacity increase. Project and team creation, membership changes, and workspace file operations update usage in the same transaction as the resource change. Archiving retains the slot. Deletion of a project or team releases it. A valid invitation reserves one seat, which transfers to the member on acceptance. Existing resources can still be edited or removed when an administrator lowers a quota below current usage.

Workspace uploads reserve declared bytes before presigning. Promotion transfers the reservation to verified storage usage. Failed or expired uploads release the reservation, and permanent deletion releases used bytes. Additional links to a file consume no storage. Workspace storage limits now come from the plan catalog. Personal uploads continue to use the File module's personal quota.

Capacity failures return HTTP 409 with code `SUBSCRIPTION_LIMIT_EXCEEDED`. The standard error envelope includes `error.details` with `entitlement`, `currentUsage`, `requestedAmount` and `limit`. Storage usage in this error includes used and reserved bytes. Creating a workspace work item, document, sprint, comment or notification with its plan feature disabled raises HTTP 403 with code `SUBSCRIPTION_FEATURE_UNAVAILABLE`.

## Platform-admin plan management

Phase 2 exposes the catalog at `/api/v1/platform-admin/subscription-plans`. Each route requires an authenticated user with an active global platform-admin assignment. The API returns Orbit's standard response envelope.

| Method | Path relative to the catalog | Operation                                                                                          |
| ------ | ---------------------------- | -------------------------------------------------------------------------------------------------- |
| GET    | `/`                          | List active and inactive plans by display order, then code.                                        |
| GET    | `/:id`                       | Read a plan by its UUIDv7.                                                                         |
| POST   | `/`                          | Create a plan with a unique code and explicit pricing, limits, flags, trial days and availability. |
| PATCH  | `/:id`                       | Edit selected fields, including individual quotas and feature flags.                               |

Numeric quotas apply to projects, teams, members and storage bytes. Work items, documents, sprints, comments and notifications use boolean feature flags. When creating a plan, set their quota fields to `null`. For example, `{"limits":{"projects":null},"features":{"comments":false}}` makes projects unlimited and disables comments. Send `{"available":false}` to retire an offer. Its ID and subscriber references are preserved. The Free plan must remain available with zero monthly and annual prices.

Each admin write records the authenticated editor and a timestamp. Price changes clear the provider mapping for the affected interval. Existing recurring agreements and trial end dates are stored with each subscription. An overlapping write can return `409 SUBSCRIPTION_PLAN_EDIT_CONFLICT`; reload the plan before retrying. Phase 1 seed records are editable without a migration.

## Verification

Run `pnpm --filter api test --runInBand` for the API suite. Set `ORBIT_TEST_MONGO_URI` to a disposable replica set to include the subscription database tests. Those tests create a uniquely named database and drop it during teardown.
