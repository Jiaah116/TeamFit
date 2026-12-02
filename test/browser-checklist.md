# Browser regression checklist

Run this manually against `http://localhost:3000` after starting the local server. These checks are local browser checks, not automated tests and do not call OpenAI.

1. At a laptop width, confirm the request title, status, unresolved request-detail rows, and **Next step** panel are visible together. Use keyboard navigation to reach the guide, demo menu, and decision controls.
2. Load **Missing information / hold**. Confirm its title, blockers, **Prepare hold note**, decision note, hold checkbox, and record action are visible together. Prepare the hold note, add it to a non-empty decision note, and confirm the existing note remains above the appended draft. Select the hold checkbox and record the session-only hold.
3. Load **Potential candidate**, review the populated manual fields, then run the capacity check. Confirm the result says “Potential candidates,” not an assignment or client commitment.
4. Load **Insufficient capacity**, run the check, and confirm it does not present a candidate.
5. Load **Ambiguous Friday**. Confirm the source preserves “Friday”; do not infer a calendar date.
6. At a narrow width, confirm the request details precede the **Next step** panel, the synthetic-data label stays visible, and no controls are clipped or cause page-level horizontal scrolling.
