# Team sprints

## Team timeline

Use the Stories team picker for both pages. The trigger fits the selected team name and the searchable popup opens below it. Show sprints in chronological order with their start date. Make the whole row a keyboard-accessible link. Use Orbit's default typography with size for hierarchy. A subtle accent and a visible Current label identify the active sprint, with its progress graph directly beneath its name. Remove column headings, sort controls, end dates and point-total columns. Retain pagination.

Show capacity as sprint scope divided by the team's mean completed work across its previous three completed sprints, or the available history if shorter. Use points when the compared scopes are estimated and work-item counts when estimates are missing. Allow percentages above 100. With no usable history, show “Capacity unavailable”. Linear uses a member-based estimate for that case, but Orbit has no established points-per-member baseline.

## Sprint identity and content

Assign each team its own immutable sequence beginning at 1. The server allocates each number atomically. Deleted numbers stay reserved. Number existing sprints in creation order with a stable ID tie-breaker before allocating new numbers. Keep internal UUID references and existing ID endpoints working. Resolve a positive sprint number within the authenticated workspace and selected team for the new detail URL, such as `/brototype/teams/ENG/sprints/1`. Redirect existing UUID page links to the numbered page after resolving the authorized sprint. An omitted name defaults to `Sprint {number}`. Preserve custom names.

Create and edit the goal and description using Tiptap JSON and the existing Orbit slash-command menu from local `main`. Empty documents remain optional. Convert existing text to paragraphs without interpreting it as markup. Preserve the existing text search behavior and validate incoming document structure. Update API and client contracts together.

## Sprint details and progress

Show assigned stories on the left, with story keys, titles, statuses and links. Show sprint dates, status, goal, description, permitted management actions and the graph on the right. Stack the panels on narrow screens. For closed sprints, show stories belonging to the sprint at closure, including work subsequently rolled over. Keep empty, loading and retry states distinct.

For open sprints, derive the graph from recorded assignment intervals and available work-item start and completion dates. Draw scope, started, completed and target series with a text equivalent. Scope changes can raise or lower the scope line. Stop actuals at the current day. A reopened story can revise earlier days on an active graph. The graph and capacity include all scoped work items. Freeze the calculated series with the outcome when closing a sprint. If only an outcome is available for an older closed sprint, show that measured result without inventing intermediate observations.

## Approaches

The selected approach uses existing dates and frozen outcomes. The alternative records immutable daily progress going forward, which would preserve what appeared on each day but would require new persistence and would not reconstruct missing history. The user selected the existing-date approach. Keep sprint metrics on the read side so the list and detail pages use the same numbers across pagination.

## Verification

Cover team-scoped allocation, concurrent creation, migration retries, name defaults and overrides, workspace and team boundaries, rich-text round trips and legacy text, capacity with and without history, and graph behavior for scope changes, reopened stories and closed outcomes. Run API tests and both apps' lint and typechecks. Exercise dropdown positioning, keyboard navigation, direct numbered links, creating and editing sprint documents, and responsive story/detail layout when a signed-in session is available.
