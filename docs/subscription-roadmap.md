# Implement Subscription & Billing System for Orbit

## Objective

Implement a clean, maintainable, intermediate-level SaaS subscription and recurring billing system for Orbit.

Avoid overengineering. Follow existing project patterns, prioritize simplicity, and introduce only the abstractions necessary for the requirements.

## 1. Project rules

Before implementation, inspect the complete repository, AGENTS.md, architecture rules, existing modules and coding conventions.

Follow Orbit's existing technology stack and architecture:

- NestJS modular monolith.
- DDD and four-layer Clean Architecture.
- MongoDB and Mongoose.
- TypeScript and UUIDv7.
- Existing repositories, mappers, application ports and transaction mechanisms.
- Redis and BullMQ where necessary.
- Existing authentication, authorization and workspace context.
- Existing global exception handling and API response structure.
- Swagger/OpenAPI.
- Next.js App Router.
- Feature-Sliced Design.
- TanStack Query and Shadcn UI.

Reuse existing shared infrastructure, UI components, notification services and utilities.

Do not introduce microservices, CQRS frameworks, separate billing modules, complex plan versioning, event sourcing, custom payment engines or unnecessary abstractions.

Use concise JSDoc comments for important exported declarations and single-line comments for simple explanatory notes.

Do not refactor unrelated functionality.

## 2. Module structure

Introduce a single SubscriptionModule following the existing four-layer architecture:

- domain
- application
- infrastructure
- presentation

The module is responsible for subscription plans, workspace subscriptions, trials, usage limits, payment integration, recurring billing and payment history.

Expose a reusable application-level subscription entitlement service for existing business modules.

Keep provider-specific implementation inside the infrastructure layer.

## 3. Subscription plans

Implement database-driven workspace-based subscription plans.

Seed the following initial plans:

| Plan     | Monthly INR | Annual INR |  Projects |     Teams | Members | Storage |
| -------- | ----------: | ---------: | --------: | --------: | ------: | ------: |
| Free     |           0 |          0 |         3 |         3 |      10 |  500 MB |
| Starter  |         499 |       4990 |        15 |        10 |      25 |    5 GB |
| Pro      |        1499 |      14990 | Unlimited |        30 |     100 |   25 GB |
| Business |        3999 |      39990 | Unlimited | Unlimited |     250 |  100 GB |

All plans initially support unlimited work items, documents, sprints, comments and notifications.

Starter supports a 14-day free trial.

These are seed values only. Never hardcode plan-specific limits or prices in use cases or frontend components.

Support explicit unlimited quotas using null or an equally simple consistent representation.

Store monetary values in minor currency units and storage limits in bytes.

## 4. Persistence

Implement the following main collections:

- subscription_plans
- workspace_subscriptions
- workspace_usage
- subscription_payments
- subscription_webhooks

Each workspace must have exactly one current subscription record.

Store plan metadata, monthly and annual prices, resource limits, supported feature flags, trial configuration, provider plan references and availability.

Store workspace subscription status, billing interval, agreed recurring price, provider subscription references, billing periods, trial eligibility, trial expiry and cancellation state.

Maintain workspace usage counters for projects, teams, membership capacity and storage.

Store payment and invoice references for billing history.

Store webhook event IDs and processing status for reliable and idempotent processing.

Use appropriate unique indexes and existing persistence conventions.

Do not introduce separate plan-version, price-history or entitlement-override collections.

## 5. Workspace provisioning

Automatically assign the default Free plan when a workspace is created.

Initialize its usage record, including the workspace owner.

Use the existing transaction mechanism where applicable.

Implement an idempotent migration for existing workspaces and calculate their current resource usage.

Do not delete existing resources when usage exceeds the Free plan.

## 6. Resource-limit enforcement

Implement a reusable SubscriptionEntitlementService behind a public application contract.

Support:

- Resolving current effective subscription.
- Retrieving plan limits and feature availability.
- Retrieving usage.
- Checking feature access.
- Checking available quota.
- Atomically consuming and releasing quota.

Integrate the service into relevant Project, Team, WorkspaceMember and File application use cases.

Keep authorization separate from subscription enforcement.

Authenticate and authorize the actor before consuming quota.

Use atomic conditional MongoDB updates and existing transactions to prevent concurrent requests from exceeding limits.

Resource creation and usage updates must commit together.

Release quota when resources are deleted and recheck quota when restored.

Count non-deleted projects and teams, including archived resources.

Count the workspace owner, active members and valid pending invitation reservations toward membership limits.

Return a standardized SUBSCRIPTION_LIMIT_EXCEEDED error containing the entitlement, current usage, requested amount and limit.

Return an appropriate distinct error for unavailable features.

Do not rely on frontend checks or asynchronous events alone for enforcement.

## 7. Storage integration

Integrate storage limits into the existing FileModule without replacing its S3-compatible upload architecture.

Reserve storage before generating presigned upload authorization.

Associate reservations with upload sessions.

Verify actual uploaded size and convert reserved capacity into used storage on successful promotion.

Release reservations on failed or expired uploads.

Release storage consumption after permanent file deletion.

Make reservation and release operations idempotent.

Exclude personal profile avatars from workspace storage usage.

Do not double-count references to the same physical file.

## 8. Payment integration

Implement Razorpay Subscriptions as the initial payment provider.

Use a simple IPaymentProvider application port and Razorpay infrastructure adapter.

Keep future Stripe integration possible without implementing Stripe now.

Support monthly and annual recurring subscriptions.

Automatically create and maintain Razorpay plan mappings when paid-plan prices are configured.

Resolve all payment amounts from the database.

Use Razorpay Checkout for customer authorization.

Razorpay must manage recurring payment collection and supported payment retries.

Do not implement manual monthly or annual card-charging jobs.

Verify actual provider capabilities and payment-method restrictions against current official Razorpay documentation.

Handle finite billing-cycle counts and required mandate reauthorization.

Do not store sensitive payment credentials.

## 9. Fourteen-day free trial

Allow eligible workspaces to start a Starter plan trial.

The customer must select monthly or annual billing and authorize recurring payments before the trial activates.

Use Razorpay's future subscription start date to implement the trial.

Clearly disclose the exact first billing date, recurring amount, billing cycle, possible verification charges and cancellation terms before authorization.

Activate trial benefits only after server-side verification of successful recurring payment authorization.

Allow one trial per workspace and persist trial eligibility across plan changes.

Trial duration defaults to 14 days and is configurable by the platform admin.

Existing trials must retain their originally agreed expiration date.

After the trial expires, Razorpay automatically attempts the first recurring subscription payment.

Activate paid Starter benefits after successful payment confirmation.

If the customer cancels before the trial expires, cancel the future provider charge while retaining local trial benefits until expiry.

Return the workspace to Free after a cancelled trial expires.

Handle failed trial-conversion payments using the provider retry lifecycle.

Send a reminder before trial expiration.

## 10. Subscription lifecycle

Support:

- active
- trialing
- past_due
- cancelled
- expired

Track pending checkout separately from the effective subscription.

Implement checkout, verification, recurring renewal, cancellation, plan changes and expiry.

Maintain the current subscription until the replacement is successfully authorized and, where required, paid.

Keep paid access until the confirmed billing period ends after cancellation.

For the initial version, schedule paid-plan changes and billing-cycle changes at the end of the current period.

Avoid custom proration.

Where Razorpay does not support an in-place plan change, use a safe replacement-subscription workflow with new customer authorization.

Prevent overlapping recurring charges and duplicate active provider subscriptions.

On failed renewal, allow supported provider retries. When retries are exhausted and the applicable grace period ends, apply Free entitlements.

Never delete workspace data because of downgrade, failed payment or subscription expiration.

Allow viewing, editing and deleting existing core resources while preventing additional consumption of exhausted quotas.

## 11. Webhooks

Implement a Razorpay webhook endpoint.

Verify signatures using the raw request body and configured webhook secret.

Persist verified webhook events and deduplicate by provider event ID.

Handle subscription authentication, activation, successful recurring charges, payment failures, cancellation, completion and expiration.

Do not activate paid subscriptions solely based on frontend checkout callbacks or provider activation status.

Verify successful payment independently.

Ensure processing is idempotent and does not allow delayed or out-of-order events to overwrite newer subscription state incorrectly.

Use the existing BullMQ infrastructure for failed webhook retries and basic provider reconciliation where needed.

Use a simple scheduled recovery job for persisted but unprocessed events.

Do not introduce a complex event-processing architecture.

## 12. Platform admin functionality

Extend the existing platform-admin API and application with subscription management.

Allow authorized platform administrators to:

- Create, edit and deactivate plans.
- Configure names, descriptions and display order.
- Configure monthly and annual prices.
- Configure project, team, member and storage limits.
- Enable or disable supported features.
- Enable trials and change trial duration.
- View workspace subscriptions and usage.
- Grant complimentary subscription access without creating fake payments.
- Cancel subscriptions safely.
- View payment and invoice history.
- View subscription statistics, including active subscriptions, trialing workspaces, MRR and ARR.

Plan limit and feature changes should apply to existing subscribers.

Price changes apply to future purchases. Create new Razorpay plan mappings while preserving existing customers' originally authorized recurring prices.

Do not silently change existing recurring charges.

Preserve necessary administrative audit information using existing project conventions.

## 13. Workspace client

Add Plans & Billing under workspace settings.

Implement:

- Current plan and subscription status.
- Trial countdown.
- Monthly and annual billing toggle.
- Dynamic pricing and plan comparison.
- Trial and paid checkout.
- Upgrade and downgrade workflows.
- Subscription cancellation.
- Automatic renewal status.
- Next billing date.
- Resource usage indicators.
- Payment and invoice history.
- Reusable upgrade dialog.

Use the existing Feature-Sliced Design architecture, TanStack Query, Shadcn UI and shared error-handling mechanisms.

Do not hardcode plan information.

Handle subscription-limit errors consistently across the workspace client.

Restrict payment and subscription management to authorized workspace owners or billing managers.

Reuse the existing NotificationModule and realtime gateway where appropriate.

## 14. API and security

Follow existing REST API conventions.

Provide workspace subscription, plans, usage, checkout, verification, cancellation, plan-change and payment-history endpoints.

Provide platform-admin endpoints for plan and subscription management.

Ensure workspace isolation, system-admin authorization, billing permissions, server-side price validation, webhook verification and idempotent payment processing.

Keep payment credentials in environment configuration.

Use Razorpay test mode during implementation and testing.

## 15. Background jobs

Reuse BullMQ for essential tasks only:

- Trial expiration reminders.
- Subscription expiration.
- Failed webhook retries.
- Basic provider-state reconciliation.
- Expired storage reservations.

Do not create scheduled jobs for recurring payment collection because Razorpay handles recurring payments.

Redis caching is optional. Prioritize correctness and simplicity.

## 16. Testing

Follow existing testing conventions.

Cover:

- Default Free subscription provisioning.
- Existing workspace migration.
- Admin plan creation and modification.
- Resource-limit enforcement.
- Unlimited quotas.
- Concurrent resource creation.
- Transaction rollback.
- Trial eligibility and activation.
- Trial cancellation and automatic conversion.
- Monthly and annual renewals.
- Duplicate and invalid webhooks.
- Failed payments.
- Subscription cancellation and expiry.
- Downgrade with excessive usage.
- Storage reservation.
- Workspace isolation and authorization.

## 17. Implementation approach

First inspect the repository and provide a concise implementation plan identifying the relevant modules, existing patterns, proposed files and migration requirements.

Then implement incrementally in this order:

1. Subscription foundation and persistence.
2. Admin plan management.
3. Resource-limit enforcement.
4. Razorpay payments and free trial.
5. Subscription lifecycle.
6. Workspace and platform-admin frontend.
7. Testing and documentation.

Keep the implementation clean, practical and maintainable.

Do not introduce unnecessary architectural complexity.

Reuse existing project functionality wherever possible.

After implementation, provide a summary of changed files, required environment variables, migration instructions, Razorpay setup instructions, tests executed and any remaining limitations.
