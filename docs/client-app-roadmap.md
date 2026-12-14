# Orbit client app roadmap

**Goal.** A team can join its workspace, break down a story, plan a sprint, collaborate on the work, and manage its subscription. The public pricing page belongs to the marketing app. Checkout and subscription management belong to the signed-in workspace.

**Starting point.** The client already has account registration, sign-in and password reset, workspace creation and switching, profile and session management, workspace members and roles, project and team management, team story lists and boards, private Docs, project comments and attachments, and an inbox. The audit traced routes and controls through their client and API implementations. It did not exercise a running deployment.

## Release order

Finish partial workflows first, then ship small additions, then take on larger features. Within each group, **P0** means a broken core workflow or a release dependency, **P1** means a primary product capability, and **P2** means a follow-up. The groups describe what exists today. For example, sprint planning has an API already, even though its client screen is a substantial piece of work.

| Order | Priority | Deliverable | What a user can do |
| --- | --- | --- | --- |
| A1 | P0 | Invitation and sign-in handoff | Join the right workspace with a new or existing account |
| A2 | P0 | Story subtasks | Create a task inside a story and find every child on that story |
| A3 | P1 | Project stories and story collaboration | Find project work, assign it, discuss it and attach evidence |
| A4 | P1 | Sprint planning | Move team work from backlog to sprint and see its actual sprint |
| A5 | P1 | Home, settings and navigation | Land somewhere useful and reach controls that work |
| A6 | P1 | Reliable Docs and actionable inbox | Keep edits and open the work behind a notification |
| A7 | P0 for billing | Workspace plan and usage | Understand the current plan and why a limit was reached |
| B1 | P1 | Public pricing | Compare every available plan and choose a billing interval |
| B2 | P1 | Personal and meeting notes | Capture decisions and action items using Docs |
| B3 | P2 | My work | See assigned work across teams in the current workspace |
| C1 | P1 | Razorpay subscriptions | Buy, renew, change or cancel a workspace subscription |
| C2 | P2 | Shared notes | Share selected notes with teammates and control who can edit |
| C3 | P2 | Video calls | Start and join a workspace call and return to its notes |

## A. Finish partially implemented workflows

### A1. Finish invitation acceptance

- [ ] Reuse the working sign-in flow inside the invite dialog. Its current submit handler logs the form values, including the password. Remove that logging as part of wiring the form. Preserve the invite across sign-in and registration, honor one validated return destination, and give Decline a meaningful outcome. [Invite screen](../apps/client/src/_pages/invitation/ui/invitation-page.tsx) · [Sign-in dialog](../apps/client/src/features/auth/sign-in/ui/sign-in-modal.tsx) · [Sign-in flow](../apps/client/src/features/auth/sign-in/model/use-sign-in-flow.ts)
- [ ] **Acceptance.** A new user and an existing user can each follow an invite into the intended workspace. Reopening an accepted, expired or wrong-account invite explains the outcome. Signing in through the dialog keeps credentials out of logs.

### A2. Create and list subtasks on the single-story page

**Current answer.** Users can create team stories, but the single-story screen only offers story editing and deletion. The API already accepts a work item of type `task` with a `parentId` and can query children by that ID. The team story creation flow permits an epic as the parent of a story. Use **Subtasks** for the section and **Add subtask** for the action. A child stays a `task` in storage, so this fits the existing hierarchy without introducing a “sub-story” type. [Story screen](../apps/client/src/_pages/story-overview/ui/story-overview-page.tsx) · [Work-item API](../apps/api/src/modules/workitem/presentation/http/controllers/work-item.controller.ts) · [Team story rules](../apps/api/src/modules/workitem/application/services/team-story-context.service.ts)

- [ ] Resolve the story key within the authenticated workspace and route team, verify it is a story, then use its ID for child operations. On creation, validate the parent on the server, derive the team and project from it, and check the actor’s permission. The generic creation path alone does not establish these constraints. [Create work item](../apps/api/src/modules/workitem/application/usecases/create-work-item/create-work-item.use-case.ts)
- [ ] Place **Subtasks** below the story details. Show the key, title, status and assignee, an inline title field to add one, and a status control to complete or reopen it. Include completed items. Paginate or offer **Load more** so every child is reachable even when the story exceeds one API page.
- [ ] **Acceptance.** An existing child and a newly added child appear under the correct story after reload. Marking one done keeps it visible. A failed save preserves the draft. Another story’s tasks never appear, and a cross-workspace or mismatched-team parent is rejected. Resolve what happens to live children before allowing their parent to be deleted.

### A3. Connect projects, stories and collaboration

- [ ] The project’s **Stories** tab points to a missing route. Reuse the team story list and board views with a project-scoped query and links to the owning team’s story page. Add an assignee control to the story editor with eligible members and an unassigned option. [Project screen](../apps/client/src/features/edit-project/ui/update-project-form.tsx) · [Story form](../apps/client/src/features/story-form/ui/story-form.tsx)
- [ ] Bring the project’s existing threaded comments and attachment controls to the story detail, using the work-item ID. The file adapter already recognizes work-item targets. [File authorization](../apps/api/src/modules/file/infrastructure/authorization/orbit-file-authorization.adapter.ts)
- [ ] **Acceptance.** A member can go from project to story, change its assignee, comment, upload a file and see the changes after reload. An empty project has a useful empty state. A user without access cannot read the discussion or download the attachment.

### A4. Surface the existing sprint lifecycle

- [ ] Add a team backlog and sprint view over the existing lifecycle and scope APIs. Start with creating a sprint, adding or removing stories, starting it, inspecting progress and closing it with a clear disposition for unfinished work. Align the story list contract first. The client reads a sprint summary while the API list returns a sprint ID. [Sprint controllers](../apps/api/src/modules/sprint/presentation/http/controllers) · [Story columns](../apps/client/src/features/story-list/ui/story-table-columns.tsx) · [Work-item list contract](../apps/api/src/modules/workitem/application/contracts/work-item-list-item.output.ts)
- [ ] **Acceptance.** Moving a story into or out of a sprint updates the backlog, story list and sprint view consistently after reload. A completed sprint retains its history.

### A5. Make home, navigation and settings dependable

- [ ] Resolve the root Home placeholder to the appropriate workspace entry. Give workspace Overview a small first-use checklist and links to live projects, team stories and inbox. Wire the account menu to real destinations. The project Activity route currently redirects to Overview. Offer an activity tab when there are actual events to display. [Client routes](../apps/client/app) · [Account menu](../apps/client/src/widgets/sidebar/ui/nav-user.tsx)
- [ ] Persist general preferences and apply them where dates and times are displayed. Complete email verification and email change with a verified destination before changing the sign-in address. Connect notification settings when users have event choices, and expose team member restoration when the server supports the action. [Settings screens](../apps/client/src/widgets/settings) · [Team members](../apps/client/src/_pages/team/ui/team-members-page.tsx)
- [ ] **Acceptance.** A fresh workspace has a clear first action, a returning member reaches their work, and visible controls navigate or persist a change. Preferences survive reload and switching workspaces keeps data scoped correctly.

### A6. Finish document saving and inbox delivery

- [ ] The document editor currently saves on blur or retry, and its image handler returns a placeholder. Save after an editing pause, serialize in-flight edits and expose pending, saved and retry states. Implement owner-aware document file authorization before connecting real image uploads. [Document saving](../apps/client/src/features/document/edit-document/model/use-document-autosave.ts) · [Editor image helper](../apps/client/src/shared/lib/tiptap/tiptap-utils.ts)
- [ ] Keep the inbox’s existing unread count, pagination and live updates. Connect assignments and mentions to notification creation and open the authorized destination. The existing resource-link format has no matching client route. [Notification links](../apps/api/src/modules/notification/application/utils/notification-resource-link.ts) · [Realtime provider](../apps/client/src/widgets/realtime/ui/realtime-provider.tsx)
- [ ] **Acceptance.** Edits made during another save persist, and failed saves remain recoverable. Uploaded images survive reload. An assignment produces one notification, opens the right story, and handles a deleted or inaccessible target gracefully.

### A7. Show workspace plan, usage and quota errors

- [ ] Add **Settings → Billing** using a workspace-authorized read API. Show the effective plan and status plus projects, teams, seats and storage against their limits. Explain seats reserved by invitations and storage reserved by uploads. The server already provisions Free subscriptions and enforces limits. [Settings routes](../apps/client/src/entities/settings/model/routes.ts) · [Subscription foundation](./subscription-foundation.md)
- [ ] Handle the existing quota and unavailable-feature error codes where an operation fails. Show the relevant usage and limit, preserve entered data, and give members an appropriate next action. Keep purchase controls restricted to an authorized billing actor.
- [ ] **Acceptance.** A workspace owner can explain a blocked invite from the billing page. Zero, unlimited and over-limit usage each display accurately. A plan restriction is distinguishable from a missing workspace permission.

## B. Add small features using existing data

| Order | Build | Acceptance |
| --- | --- | --- |
| B1. Public pricing | Add a public, read-only projection of available plans. Use it on the marketing site and in the workspace plan picker. Show Free, paid intervals, actual INR prices, limits, features and applicable trial terms. Preserve the selected offer through sign-in and workspace selection. [Marketing landing page](../apps/web/components/landing/landing-page.tsx) · [Catalog rules](./subscription-foundation.md) | An anonymous visitor can compare every available offer. Retired offers disappear from new purchases, admin edits reach both displays, and public responses omit provider and admin fields. Enable the purchase action when C1 can complete it. |
| B2. Note taking | Add **New note** and a meeting-note template to the existing private Docs editor. Start with agenda, decisions and action items. Reuse the document list, task lists and reliable saving from A6. [Document use cases](../apps/api/src/modules/document/application/usecases) | A member can capture a quick note or meeting minutes, reopen it in the same workspace and continue editing. It stays private to its author until an explicit sharing feature ships. |
| B3. My work | Once story assignment is editable, add an assigned-to-me view across accessible teams in the active workspace. Reuse existing work-item rows and status filters. | Assigned stories and tasks lead to the right detail or parent story. Completed work can be included, and users can distinguish an empty queue from a load failure. |

## C. Build larger new capabilities

### C1. Connect Razorpay and sell workspace subscriptions

1. **Checkout.** From B1 and A7, an authorized workspace owner chooses an available plan and interval. The API resolves the price and provider mapping, creates or resumes one pending subscription, and starts Razorpay Checkout. Show the amount, recurring interval and trial terms before authorization.
2. **Activation.** Verify authorization on the server and reconcile signed webhooks with the stored workspace subscription. Treat the browser callback as a reason to refresh billing status. Handle pending, abandoned, duplicate and out-of-order events before granting paid benefits. [Razorpay webhook validation](https://razorpay.com/docs/webhooks/validate-test)
3. **Ongoing billing.** Support the configured Starter trial once per eligible workspace, renewals, failed payments and retries, payment history, plan changes and cancellation with their effective dates. Keep existing data accessible under the documented downgrade rules. [Subscription lifecycle and rollout](./subscription-roadmap.md)

**Acceptance.** In provider test mode, verify a purchase, an abandoned checkout, a trial conversion, a failed renewal and a cancellation through to the customer-visible state. A repeated callback or webhook cannot create a second subscription or charge record. One workspace’s purchase cannot change another’s entitlements.

### C2. Add explicit note sharing

Extend Docs with invited workspace viewers and editors, a visible sharing state and revocation. Recheck access on every read, edit and attachment download. Detect conflicting saves before supporting simultaneous editing. **Acceptance.** A private note stays private by default. A viewer can read, an editor can update, a removed member loses access, and a stale edit cannot silently overwrite newer minutes.

### C3. Add workspace video calls

Start with a project or team room using a managed media provider. Orbit owns membership checks and issues short-lived room credentials. The provider carries audio and video. Include join and leave, microphone and camera controls, participant names, reconnect and a link to meeting notes with their own permissions. The current realtime connection serves notifications.

**Acceptance.** Two authorized teammates can join from separate browsers, recover from a disconnect and leave. Camera denial still allows an audio call. A copied link alone grants no access. Ship recording, transcription or a meeting calendar only when there is a separate product need.

## First delivery

Ship **A1 and A2** first. They finish two everyday actions with clear end-to-end checks. Follow with the project stories tab and story assignment from A3. For the first paid release, the dependency order is **workspace billing and usage → public plan comparison → verified Razorpay checkout**. Personal notes can ship as soon as document saving is dependable, independently of video calls.
