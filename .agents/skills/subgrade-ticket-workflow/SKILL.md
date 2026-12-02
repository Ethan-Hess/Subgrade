---
name: subgrade-ticket-workflow
description: >-
  Use when starting, resuming, or completing a Subgrade milestone ticket (e.g., M1-01 through M1-09)
  or preparing a session handoff.
---

# Subgrade Ticket Execution & Handoff

Keep context lean by scoping reads strictly to the active ticket.

## Start or Resume a Ticket
1. Read `docs/milestones/<milestone>/README.md` (status table only) to verify dependencies are `DONE`.
2. Read the target ticket file `docs/milestones/<milestone>/<TICKET-ID>-*.md` in full.
3. Do NOT re-read `docs/PRD.md`, `docs/ARCHITECTURE.md`, or `docs/REQUIREMENTS.md` unless the ticket flags an unresolved requirement ambiguity.
4. Update the ticket's `Status` to `IN_PROGRESS` (and mirror in `README.md`).

## Close or Hand Off a Ticket
1. Verify every item in **Acceptance Criteria** using the ticket's **Verification** commands.
2. Update the ticket's `Status` (`DONE` or `IN_PROGRESS`) and fill in **Session Handoff Notes** (files touched, verification results, and exact next step if paused) so the next session cold-starts with zero re-discovery.
3. Update `docs/milestones/<milestone>/README.md` status table.
