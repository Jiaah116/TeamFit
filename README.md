# TeamFit

TeamFit is a local manager tool for reviewing whether a team can take on new work. The team records and request examples are clearly labeled **synthetic**. Capacity matching remains rule-based; the optional AI feature produces a manager-reviewed request draft only.

## Requirements and local setup

- Node.js 24 or later. No package installation is required.
- An OpenAI API key is needed only for **Interpret request**. Capacity checks work without one.

Each teammate must create and configure their own local `.env` file. Never share, commit, or paste API keys into chat.

1. Copy `.env.example` to `.env`.
2. Open `.env` in an editor and enter the key after `OPENAI_API_KEY=`.
3. In PowerShell, from this project folder, run:

   ```powershell
   node --env-file=.env server.js
   ```

4. Open `http://localhost:3000`.
5. Press `Ctrl+C` in the terminal to stop the server.

The separate brand comparison preview is [available as a static page](dist/brand-directions.html) when the local app is running at `http://localhost:3000/brand-directions.html`. The **Crisp and professional** direction has been applied to the live Request review screen.

The server loads the key only into its Node.js process. The static server serves files only from `dist/`; it does not expose `.env` or files outside that directory.

## Current features

- **Request Review workspace:** TeamFit opens on one current request, with its title and status together. Confirmed facts and their unresolved follow-ups share compact rows in the main column; a separate **Next step** panel keeps hold and candidate decisions at hand. Demo scenarios and the optional review guide stay available without taking over the screen.
- **Clarify and hold workflow:** The summary identifies unconfirmed request details before staffing. **Prepare hold note** creates an editable draft with separate client questions and internal checks. Adding the draft appends it to the decision note, preserving any text already there. Preparing or adding a draft does not save anything: the manager must still explicitly select **Put this request on hold** and record the session-only decision.
- **Demonstration support:** Local synthetic scenarios cover missing information, a potential candidate, insufficient capacity, and an ambiguous Friday request. A copyable review summary helps a manager share the current status and follow-up without exposing the editable team table.
- Editable, synthetic five-person team table with skills, daily capacity, committed hours, and availability confirmation dates.
- Manual request form with manager-entered and confirmed effort estimates.
- Rule-based aggregate capacity matching and a per-person calculation breakdown:

  `daily capacity x weekdays - committed work within selected dates = estimated remaining capacity within selected dates`

- Required committed-hours review when request dates change; unfinished committed work is subtracted once. Availability information is considered current only when its last confirmation falls within the configured freshness window before the request start date.
- Human manager decision step that can record a hold before capacity is assessed, as long as the manager supplies a task description and decision note. Candidate selection requires a valid, current capacity check plus an unchecked-by-default manager confirmation that the candidate's schedule and dependencies allow completion before the deadline. It never assigns work automatically.
- Qualifying people are labelled **Potential candidates**, not confirmed availability. Clear separation between **Capacity not assessed** (no current check) and **No potential candidate meets aggregate criteria** (a completed check found no qualified person). Changing request, team, commitment, date, or selected-candidate inputs resets the schedule/dependency confirmation and invalidates an earlier capacity assessment where applicable; a hold remains available.
- Optional AI-assisted request interpretation using the OpenAI Responses API and Structured Outputs. It extracts stated deliverables, linked quantities, deadlines, materials, missing information, and questions with verbatim evidence excerpts.
- AI drafts remain editable and require manager approval before selected supported facts can be copied into the manual form. Effort estimates and required skills are never copied from AI output.
- Ambiguous dates such as `Friday` remain unchanged and require an exact-calendar-date question. No date is inferred.

## AI data flow and safety

Clicking **Interpret request** sends only the pasted client request together with fixed extraction instructions and a JSON schema to OpenAI. It does not send team members, skills, availability, committed work, or capacity results.

The configured model is `gpt-6-luna`. Requests use `store: false`, a 12,000-character input limit, a 1,200-token output limit, a 20-second timeout, and no automatic retries. Request text is not logged by the server and is kept only in page memory by the browser.

Facts are shown as supported only when their supplied excerpt is an exact, continuous substring of the original request. Unsupported facts are flagged and cannot be copied. Changing the pasted source invalidates earlier review approval.

## Limitations and costs

OpenAI requests may incur token charges. Check current OpenAI pricing and your organisation's data-handling requirements before sending real client material.

Capacity is an aggregate estimate for the selected dates. It does not check daily schedules, leave, holidays, time blocks, dependencies, or whether the estimated hours are actually usable before the deadline. Capacity alone does not establish that a client request should be accepted; a manager must manually check the selected potential candidate's schedule and dependencies before recording a candidate-selection decision.

TeamFit does not verify that an extracted statement is true beyond its excerpt, inspect attachments, infer dates, infer approvals, create effort estimates, alter staff skills or availability, allocate work, assign people, or send messages. It is a review aid, not an assignment system.

## Automated tests

Run the offline test suite:

```powershell
node --test test\logic.test.js test\ai.test.js test\decision.test.js test\review.test.js test\hold-note.test.js
```

The offline Node tests cover normal, insufficient-capacity, missing-information, and date-boundary capacity cases; committed-hours review; hold and candidate-decision validation including schedule/dependency confirmation; evidence validation; ambiguous-deadline questions; selected AI-copy behavior; source approval invalidation; and a clearly labeled mocked API failure path. They do not call OpenAI.

## Request Review workflow

1. Review the current request summary and the unresolved items.
2. Use **View original client message** to inspect the source text, or expand **Edit request details** to correct confirmed manual information.
3. When information is incomplete, use **Prepare hold note** to draft client questions and internal checks. Review or edit the draft, then add it to the decision note if useful.
4. To save a hold for the current browser session, select **Put this request on hold**, provide a non-empty decision note, and select **Record decision for this session**. Holds do not require an estimate, skill, dates, or a capacity check.
5. Only after the request inputs are confirmed should the manager review committed work and run the aggregate capacity check. Potential candidates are not assignments; a candidate decision additionally requires the manager's schedule/dependency confirmation.

## Work report and verification (2026-12-01)

### Delivered

- Redesigned Request review as a compact decision workspace: the request, blockers, and next action are easy to scan together. The optional guide and demo scenarios remain available without dominating the screen.
- Preserved the existing AI interpretation, original-request access, capacity checks, potential-candidate selection, manager schedule/dependency confirmation, hold recording, validation, and decision behavior.
- Created the separate [brand direction preview](dist/brand-directions.html) and applied the selected **Crisp and professional** identity to the live header, workspace palette, and request statuses.
- Confirmed the data boundary: team, request, capacity, and demo scenario records are synthetic. The optional AI API interprets pasted request text; TeamFit does not import real client projects, team schedules, or calendars.

### Verified

- **Automated:** `node --test test\logic.test.js test\ai.test.js test\decision.test.js test\review.test.js test\hold-note.test.js` — 32 tests passed.
- **Browser scenarios:** Missing information preserved its blockers and recorded a session-only hold; Potential candidate produced an available candidate after capacity check; Insufficient capacity produced no candidate; Ambiguous Friday remained unresolved without inferring a date.
- **Layout and keyboard:** At 1440×900, the missing-information request, blockers, and hold action were visible together. The skip link was first in keyboard order and showed focus. At 390px and 320px, request details preceded Next step, the synthetic-data label remained visible, and there was no horizontal page overflow.
- **Repository checks:** `git diff --check` passed.
- **Earlier API smoke test:** The optional interpretation endpoint returned HTTP 200 for synthetic request text after the local server was started with `.env`. Automated tests do not call OpenAI.

### Not verified

- No live AI/API request was made during the latest browser regression pass. No production client-data import or calendar integration exists to test.
- TeamFit has not been independently user-tested or validated for business outcomes, time savings, leave, holidays, or real staff schedules.
- [test/browser-checklist.md](test/browser-checklist.md) remains the repeatable manual regression walkthrough. [docs/teamfit-teammate-guide.md](docs/teamfit-teammate-guide.md) and [docs/teamfit-stakeholder-walkthrough.md](docs/teamfit-stakeholder-walkthrough.md) provide separate participant and stakeholder guides.

## Team contributions

The team’s documented contributions are available in [evidence/team-contributions.md](evidence/team-contributions.md).

## Repository safety

`.env`, `.env.*`, dependency folders, coverage output, and common local log files are ignored. `.env.example` is intentionally tracked and contains only an empty `OPENAI_API_KEY=` placeholder.
