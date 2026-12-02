# Team sprint implementation plan

Implement the [approved design](../specs/2026-12-01-team-sprints-design.md) in the existing sprint module and client features on this checkout.

1. Add team-local number allocation, legacy backfill and number lookup in the sprint persistence and application layers. Include the number in list, detail and mutation read models. Check isolation, stable numbering and default names.
2. Add structured sprint documents across domain validation, persistence, request/response contracts and create/edit forms. Reuse the slash commands from local main. Verify legacy text, document validation and round trips.
3. Calculate capacity from earlier completed sprints and return recorded progress and sprint stories from the authorized sprint read path. Freeze the series at closure. Verify estimates, missing history, assignment intervals and closed records.
4. Build the linked timeline and two-panel numbered detail route, preserving existing management actions. Check rendering, routing, pagination and error states.
5. Run focused tests, API/client lint and typechecks, check formatting and review the combined changes.
