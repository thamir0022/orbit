# Orbit admin portal roadmap

**Goal.** Give a small operations team enough information and control to investigate an account, explain a workspace limit, take an authorized action, and trace its outcome.

**Starting point.** Orbit already has protected admin routes, a growth dashboard, searchable user and workspace directories, editable detail pages, workspace membership lists, and per-device and account-wide session revocation. The dashboard revenue card uses labeled sample data. This roadmap builds on those screens.

## Release order

| Order | Deliverable | Operator question |
| --- | --- | --- |
| 0 | Navigation cleanup | Which tools can I use today? |
| 1 | Admin activity log | Who changed this account or workspace, and why? |
| 2 | Admin access and session reliability | Who can take this action, and did sign-out take effect? |
| 3 | Plan catalog and workspace usage | Why can’t this workspace add a member or upload a file? |
| 4 | User memberships and global search | Which account and workspace does this support request concern? |
| 5 | Billing history and collected revenue | What did this customer pay during this period? |
| 6 | Operational dashboard | Which workspaces need attention today? |

Steps 0–4 define the core release. Ship billing once confirmed payment data is available. If Orbit is already collecting payments, move step 5 directly after step 3. Dashboard sections can ship individually as their source data becomes available.

## 0. Make the sidebar reflect working features

- [ ] Keep Dashboard, Users, and Workspaces visible. Remove links to unfinished routes, the fixed notification count, and quick actions that do nothing. Restore each entry when its first workflow ships.
- [ ] **Acceptance.** Every visible navigation item opens a working destination on desktop and mobile. Direct links to existing user and workspace detail pages still work.

## 1. Make privileged actions traceable

- [ ] Add an **Activity** page with newest-first pagination and filters for time, actor, action, and target. Link each record to the affected user, workspace, or plan when available.
- [ ] Start with actions admins can already perform: profile edits, suspension and reactivation, single and bulk session revocation, and plan catalog edits. Record the authenticated actor, target ID, UTC timestamp, outcome, and changed fields. Ask for a brief reason when suspending an account or workspace.
- [ ] Keep audit history append-only. Allowlist recorded fields and exclude credentials, session tokens, recovery codes, and raw request bodies. Preserve enough identifying information to understand an event after its target is renamed.
- [ ] **Acceptance.** An operator can find who suspended a workspace and why. A failed change cannot appear as successful. Retrying an operation does not produce two records claiming the same change succeeded. Verify both database-backed edits and Redis-backed session actions.

## 2. Protect admin access and make revocation dependable

- [ ] Fix the known race between Redis session updates and revocation. Keep the existing single-device and revoke-all controls. Define the cutoff for revoke-all so a genuinely new sign-in can be distinguished from an old session being refreshed.
- [ ] Require MFA for platform staff. Cover enrollment, challenge, recovery, and forced re-enrollment after recovery. Enforce the challenge on the server across sign-in and token refresh.
- [ ] Before granting support staff access, introduce two fixed permission sets. **Platform admin** can manage accounts, workspaces, plans, and sessions. **Read-only support** can inspect approved directory, membership, and usage information. Restrict security-sensitive session metadata, billing records, and the activity log to explicitly authorized staff.
- [ ] **Acceptance.** A revoked device stays signed out during a concurrent heartbeat. Revoking one device preserves the others. A support user calling a write endpoint directly is denied. A workspace administrator gains no platform access from their workspace role. An admin who revokes their own session returns to sign-in.

## 3. Explain plans and capacity

- [ ] Add a **Plans** page over the existing guarded plan catalog API. Support listing, creating, editing, and retiring offers. Show monthly and annual prices, quotas, feature availability, trial duration, and whether an offer is available for purchase.
- [ ] Add **Plan & Usage** to workspace details. Show the effective plan name, subscription status, billing interval and trial end when applicable, plus used and allowed projects, teams, seats, and storage. Explain seats reserved by pending invitations and bytes reserved by uploads.
- [ ] Use subscription records and the same entitlement rules that enforce limits. Preserve unlimited limits, the Free plan rules, and existing subscriber prices. Show edit conflicts with a reload action before retrying.
- [ ] **Acceptance.** Support can explain a rejected invitation from the workspace page. An over-limit workspace shows its actual usage, an unlimited resource reads “Unlimited,” and retiring an offer preserves its existing subscriptions. Plan changes appear in Activity.

The subscription module owns catalog terms, usage counters, and billing rules. Its foundation document identifies what is implemented, and its roadmap covers provider integration. [Subscription foundation](./subscription-foundation.md) · [Subscription roadmap](./subscription-roadmap.md)

## 4. Connect support lookup across users and workspaces

- [ ] Add a **Workspaces** tab to user details with paginated memberships, workspace name and slug, ownership or assigned role, membership status, and a link to the workspace. Distinguish a suspended membership from a suspended user or workspace.
- [ ] Wire the sidebar’s **Global search** to a keyboard-accessible picker. Support exact user and workspace IDs, email, and workspace slug. Group results by entity and open the existing detail pages. Enforce directory visibility and staff permissions in the API.
- [ ] **Acceptance.** Starting with a customer email, support can identify a workspace, inspect membership and plan usage, and return to the user. Cover duplicate display names, users with no memberships, deleted records, and keyboard-only navigation.

## 5. Replace sample revenue with verified billing data

- [ ] Add **Billing history** to workspace details once provider-confirmed payment records are populated. Show payment date, amount, currency, status, and available invoice or payment reference. Distinguish an empty history from a failed or unavailable data source.
- [ ] Initially label the dashboard metric **Payments collected** and sum confirmed successful payments in the selected period. Keep currencies separate and exclude failed attempts and duplicate deliveries. Introduce **Net payments collected** only after confirmed refunds can be deducted using their effective dates.
- [ ] **Acceptance.** The dashboard amount reconciles to underlying payment records for the same currency and UTC date range. A repeated webhook leaves the total unchanged. Failed attempts remain visible in history. Replace the sample series and trend together.

## 6. Surface work that needs attention

- [ ] Add compact dashboard lists for trials ending in the next seven days and workspaces approaching a finite quota. Start with an 80% warning threshold, mark reached or exceeded limits separately, and use the same usage values as **Plan & Usage**.
- [ ] Once billing history is live, add recent failed payments. Show the affected workspace, event date, and a link to its billing history. Link trial and quota rows directly to **Plan & Usage**.
- [ ] **Acceptance.** Each row opens the record that explains it. Unlimited quotas never generate capacity warnings. Resolved quota warnings disappear after usage refresh. An empty list clearly reports that nothing currently needs attention.

## Architecture and release checks

- Keep admin screens in the protected Next.js route group. Put requests in feature API files, use the shared HTTP client and TanStack Query, and reuse the portal’s shadcn controls, Hugeicons, pagination, and loading and error states.
- Keep authorization at the API boundary. Obtain the acting identity from authenticated context, scope workspace reads to their target, and retain Orbit’s standard response envelope. Put business rules in their owning module and persistence behind its application ports. [Repository guide](../AGENTS.md)
- For each milestone, verify the operator workflow, a denied request, missing or legacy data, and relevant retry or concurrency behavior. Check keyboard and mobile use, affected lint and type checks, focused API tests, and the admin production build before exposing the navigation entry.
- Keep automation builders, custom report builders, broad notification broadcasts, and a standalone project directory in the backlog until a recurring operator task justifies one.
