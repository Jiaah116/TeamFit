# TeamFit

TeamFit is a local manager tool for reviewing whether a team can take on new work. The team and capacity records are clearly labeled **synthetic**. When configured, a manager can load and select real messages from one public Slack channel; capacity matching remains rule-based, and the optional AI feature produces a manager-reviewed request draft only.

## Final capstone submission

- **[Final Capstone Demo](https://teamfit-mktg6258-demo.vercel.app/)** — the version referenced in the final report.
- **[Repository](https://github.com/Jiaah116/TeamFit)**
- **[Evidence folder](evidence/)** — stakeholder findings, [marketing-test record](evidence/marketing-test.md), test records (including failures and baseline comparisons), [economic calculations and assumptions](evidence/economic-calculations.md), system/data safeguards, AI-use record, and team contributions.

The public-demo links in the existing GitHub testing guides point to an **earlier version** of TeamFit. Reviewers should use the **Final Capstone Demo** link above for the final-report version.

## Demo Features and Limitations

Reviewers can use the public demo to navigate Home and Request Review, open the built-in missing-information and potential-candidate examples, prepare and record a session-only hold, edit synthetic request and team inputs, confirm committed work, and run the rule-based aggregate capacity check. The insufficient-capacity and ambiguous-`Friday` scenarios are also available for testing the guardrails.

All request examples, team records, capacity inputs, recent activity, and workload values in the public demo are **synthetic**. The public Slack walkthrough is explicitly simulated: its sample Slack message and Maya workload update do not connect to Slack and the workload update does not change TeamFit's calculated result. Decisions and edits are held only in the current browser session; refreshing the page clears session-only state.

The separate live Slack import is implemented but requires a Slack workspace, a bot token, a configured public channel, the `channels:read` and `channels:history` scopes, and an invitation for the app to that channel. It loads only tagged request messages after an explicit action; it does not import real team capacity, calendars, schedules, or workload reports. The optional AI interpretation likewise requires a server-side OpenAI API key and should be treated as a manager-reviewed draft, not an automated decision. No automatic assignment, client messaging, persistent history, calendar integration, attachment inspection, or daily-schedule/leave/holiday/dependency check is implemented.

## Requirements and local setup

- Node.js 24 or later. No package installation is required.
- An OpenAI API key is needed only for **Interpret request**. Capacity checks work without one. A Slack bot token is optional and is needed only for **Load Slack messages**.

Each teammate must create and configure their own local `.env` file. Never share, commit, or paste API keys into chat.

1. Copy `.env.example` to `.env`.
2. Open `.env` in an editor. Enter the key after `OPENAI_API_KEY=` only if you want AI interpretation. For live Slack reads, set `SLACK_BOT_TOKEN` and `SLACK_REQUEST_CHANNEL=spring-launch`.
3. In PowerShell, from this project folder, run:

   ```powershell
   node --env-file=.env server.js
   ```

4. Open `http://localhost:3000`.
5. Press `Ctrl+C` in the terminal to stop the server.

The separate brand comparison preview is [available as a static page](dist/brand-directions.html) when the local app is running at `http://localhost:3000/brand-directions.html`. The **Crisp and professional** direction has been applied to the live Request review screen.

The server loads the key only into its Node.js process. The static server serves files only from `dist/`; it does not expose `.env` or files outside that directory.

For read-only access to the public `#spring-launch` channel, create and install a Slack app with the `channels:read` and `channels:history` bot scopes, then invite the app to the channel. The bot token stays in `.env`; do not paste it into chat or browser code. Restart the server after changing `.env`.

## Current features

- **Per-request Maya demo workload:** **Load Maya demo workload** applies synthetic presentation inputs to a copy scoped to the current live Slack review. The original Slack source, request fields, and recorded hold are preserved. Applying the sample requires a fresh committed-work review and capacity check; another Slack request or demo scenario loads its own workload.
- **Home dashboard:** TeamFit opens with the prototype greeting **Hello, Jiah!** on first visit in a tab, then cycles through Suzy, Asla, Pengqi, and Jiah on successive reloads. The index is held in `sessionStorage`, so Home/Review navigation keeps the same name. The dashboard also shows today’s date and a prominent **Start review** action. A softly tinted welcome area leads into a distinct task surface; **Recent updates** stays quieter in a narrower column on wide screens and stacks below the task on narrow screens.
- **Slack demo:** The optional Home walkthrough uses separately stored, clearly simulated Slack records to open the existing missing-information and potential-candidate scenarios. The missing-information path also shows its Slack message in Request Review as separate demo context, while leaving unresolved request details unconfirmed. The self-reported workload update is shown apart from TeamFit’s aggregate capacity calculation; it never changes the result.
- **Live Slack requests:** Home can read the latest text messages from the configured public channel after an explicit button press. Select a message to open it in Request Review; its text is included as the source, while skill, effort, dates, and materials remain unconfirmed until a manager confirms them. Messages are not stored. Team and capacity values remain synthetic, and the Maya workload update remains demo-only until a real report source is defined.
- **Request Review workspace:** The Home attention row and **Start review** open the existing request flow. Its title and status stay together; Home mirrors supported Review states, including a recorded **On hold** decision. Confirmed facts and unresolved follow-ups share compact rows, while a separate **Next step** panel keeps hold and candidate decisions at hand. Demo scenarios and the optional review guide stay available without taking over the screen.
- **Clarify and hold workflow:** The summary identifies unconfirmed request details before staffing. **Prepare hold note** creates an editable draft with separate client questions and internal checks; its disclosure can be collapsed and reopened without losing edits. Adding the draft appends it to the decision note, preserving any text already there. Preparing or adding a draft does not save anything: the manager must still explicitly select **Put this request on hold** and record the session-only decision. The recorded decision remains visible while moving between Home and Request Review, and clears after refresh.
- **Capacity-check workflow:** The selected dates, committed-work review status and confirmation, **Check capacity** action, and result stay together. If date or committed-work edits invalidate confirmation, the reason and a direct link back to confirmation appear beside the action. In live Slack reviews, **Load Maya demo workload** sits with the workload controls and is labeled **Synthetic demo data**; its per-review scope and existing capacity rules are unchanged.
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

## Slack data flow and safety

Live Slack messages load only after a manager selects **Load Slack messages**. The server uses the bot token from its environment and returns only recent message text, sender IDs, timestamps, and the configured public channel; it never returns the token or saves messages. Selecting a message keeps it in page memory as the Review source. Slack content is not sent to OpenAI unless the manager separately selects **Interpret message**.

The current integration reads request messages only. The team table and capacity calculation are still synthetic, and the Maya workload update remains explicitly labeled demo data because no real workload-report channel or format has been specified.

## Limitations and costs

OpenAI requests may incur token charges. Check current OpenAI pricing and your organisation's data-handling requirements before sending real client material.

Capacity is an aggregate estimate for the selected dates. It does not check daily schedules, leave, holidays, time blocks, dependencies, or whether the estimated hours are actually usable before the deadline. Capacity alone does not establish that a client request should be accepted; a manager must manually check the selected potential candidate's schedule and dependencies before recording a candidate-selection decision.

TeamFit does not verify that an extracted statement is true beyond its excerpt, inspect attachments, infer dates, infer approvals, create effort estimates, alter staff skills or availability, allocate work, assign people, or send messages. It is a review aid, not an assignment system.

## Automated tests

Run the offline test suite:

```powershell
node --test test\logic.test.js test\ai.test.js test\decision.test.js test\review.test.js test\hold-note.test.js test\slack.test.js test\workload.test.js
```

The offline Node tests cover normal, insufficient-capacity, missing-information, and date-boundary capacity cases; committed-hours review; hold and candidate-decision validation including schedule/dependency confirmation; evidence validation; ambiguous-deadline questions; selected AI-copy behavior; source approval invalidation; sanitized mocked API failures; and mocked Slack read/configuration paths. They do not call OpenAI or Slack.

Workload-store tests verify per-review copies, scenario isolation, and unchanged shared defaults.

## Request Review workflow

1. From Home, select **Load Slack messages** to review a real channel message when configured, **Start review**, the request's **Review request** action, or **Try Slack demo**. The Slack missing-information path shows its message separately in Request Review; review the request summary and unresolved items without treating the demo message as confirmation.
2. Use **View original client message** to inspect the source text, or expand **Edit request details** to correct confirmed manual information.
3. When information is incomplete, use **Prepare hold note** to draft client questions and internal checks. Review or edit the draft, then add it to the decision note if useful.
4. To save a hold for the current browser session, select **Put this request on hold**, provide a non-empty decision note, and select **Record decision for this session**. Holds do not require an estimate, skill, dates, or a capacity check.
5. Only after the request inputs are confirmed should the manager review committed work in the capacity-check workflow and run the aggregate capacity check. If dates change, follow the adjacent confirmation link before rerunning the check. Potential candidates are not assignments; a candidate decision additionally requires the manager's schedule/dependency confirmation.

## Work report and verification (2026-12-02)

### Delivered

- Redesigned Request review as a compact decision workspace: the request, blockers, and next action are easy to scan together. The optional guide and demo scenarios remain available without dominating the screen.
- Added Home as the first screen, with the fixed synthetic greeting **Hello, Jiah!**, a current date, a compact task row, and two clearly labeled demo updates separate from request and scenario data.
- Preserved the existing AI interpretation, original-request access, capacity checks, potential-candidate selection, manager schedule/dependency confirmation, hold recording, validation, and decision behavior.
- Created the separate [brand direction preview](dist/brand-directions.html) and applied the selected **Crisp and professional** identity to the live header, workspace palette, and request statuses.
- Confirmed the data boundary: team, capacity, and demo scenario records are synthetic. When configured, TeamFit reads recent text messages from one public Slack channel; it does not import team schedules, calendars, or workload reports.

### Verified

- **Latest offline verification (2026-12-11):** `node --test test\logic.test.js test\ai.test.js test\decision.test.js test\review.test.js test\hold-note.test.js test\slack.test.js test\workload.test.js` — 40 tests passed.

- **Automated:** `node --test test\logic.test.js test\ai.test.js test\decision.test.js test\review.test.js test\hold-note.test.js` — 32 tests passed.
- **Browser scenarios:** Missing information preserved its blockers and recorded a session-only hold; Potential candidate produced an available candidate after capacity check; Insufficient capacity produced no candidate; Ambiguous Friday remained unresolved without inferring a date.
- **Home navigation:** Root opened Home first. **Start review** and the current request’s **Review request** action opened Spring launch graphics. The fixed greeting, current date, short deadline reason, and two demo updates were visible.
- **Hold round-trip:** The missing-information title, blockers, and **Prepare hold note** action were visible together at 1440×900. Home and Review showed **Needs clarification** before saving a hold and **On hold** after saving it. After preparing and adding a draft to an existing manager note, recording a hold, returning Home, and reopening the request, the hold state, decision message, original note, and appended questions remained available.
- **Candidate workflow:** The potential-candidate scenario showed Maya Chen with 10 estimated hours only after capacity check. The candidate control enabled schedule/dependency confirmation; recording the selection did not assign work or make a client commitment. Insufficient capacity produced no candidate. Ambiguous Friday remained unresolved with blank dates.
- **Direct link:** `/#original-message` opened Request Review and expanded the original-message disclosure.
- **Layout and keyboard:** At 390px and 320px, Home stacked **Needs your attention today** above **Sample activity**, and Review stacked request details before **Next step**; neither view had horizontal page overflow. The synthetic activity label stayed visible and wrapped at 320px. The skip link was first in keyboard order, followed by **Start review**.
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
