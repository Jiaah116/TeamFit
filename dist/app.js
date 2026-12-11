(() => {
  const { checkAvailability } = window.TeamFitLogic;
  const review = window.TeamFitReview.createReviewState();
  const { validateManagerDecision, createDecisionMessageState, createScheduleConfirmationState } = window.TeamFitDecision;
  const { deriveReviewState, buildReviewSummary, getDemoScenario, fourWeekdayRange } = window.TeamFitReviewState;
  const { createHoldDraft, formatHoldDraft } = window.TeamFitHoldNote;
  const { createWorkloadStore } = window.TeamFitWorkload;
  const today = new Date().toISOString().slice(0, 10);
  const plusDays = (days) => { const date = new Date(`${today}T00:00:00`); date.setDate(date.getDate() + days); return date.toISOString().slice(0, 10); };
  const teamDefaults = Object.freeze([
    { id: 1, name: 'Maya Chen', skills: 'Graphic design, Layout', dailyCapacity: 6, committedHours: 18, lastConfirmed: plusDays(-3) },
    { id: 2, name: 'Jordan Lee', skills: 'Copywriting, Editing', dailyCapacity: 7, committedHours: 26, lastConfirmed: plusDays(-5) },
    { id: 3, name: 'Priya Shah', skills: 'Content planning, Research', dailyCapacity: 6, committedHours: 22, lastConfirmed: plusDays(-21) },
    { id: 4, name: 'Owen Martin', skills: 'Proofreading, Quality review', dailyCapacity: 5, committedHours: 12, lastConfirmed: '' },
    { id: 5, name: 'Sofia Alvarez', skills: 'Graphic design, Illustration', dailyCapacity: 6, committedHours: 30, lastConfirmed: plusDays(-2) }
  ].map((member) => Object.freeze(member)));
  const workloadStore = createWorkloadStore(teamDefaults);
  let activeWorkloadKey = 'request:spring-launch-graphics';
  let team = workloadStore.load(activeWorkloadKey);
  const slackDemoData = window.TeamFitSlackDemoData;
  const demoRequestTitles = Object.freeze({
    missing: 'Spring launch graphics',
    candidate: 'Email campaign graphics',
    friday: 'Social campaign refresh',
    insufficient: 'Launch graphics package'
  });
  const demoRequestIds = Object.freeze({
    missing: 'spring-launch-graphics',
    candidate: 'demo:candidate',
    friday: 'demo:friday',
    insufficient: 'demo:insufficient'
  });
  const mayaDemoWorkloadReviews = new Set();
  let latestResults = [], activeDraft = null, hasCurrentCapacityCheck = false, recordedDecision = null, activeDemoScenario = null, currentRequestId = 'spring-launch-graphics', confirmedRangeKey = '', workloadReviewMessage = '';
  const $ = (selector) => document.querySelector(selector);
  const esc = (value) => String(value || '').replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
  function renderSlackRequestContext(message, isDemo = true) {
    const panel = $('#slack-request-context');
    panel.hidden = !message;
    if (!message) return;
    $('#slack-request-context-heading').textContent = isDemo ? 'Slack message · Demo' : 'Slack message';
    $('#slack-request-label').textContent = isDemo ? 'Simulated Slack data' : 'Live Slack data';
    $('#slack-request-channel').textContent = message.channel;
    $('#slack-request-text').textContent = message.text;
    $('#slack-request-sender').textContent = message.sender || (message.userId ? `Slack user ${message.userId}` : 'Sender not identified');
    const time = $('#slack-request-time'), sentAt = new Date(message.sentAt), validTimestamp = Number.isFinite(sentAt.getTime());
    time.dateTime = validTimestamp ? sentAt.toISOString() : '';
    time.textContent = validTimestamp
      ? new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(sentAt)
      : 'Time unknown';
  }
  const teamBody = $('#team-body'), staffingResults = $('#staffing-results'), commitmentConfirmation = $('#confirm-commitments');
  const decisionMessageState = createDecisionMessageState(), scheduleConfirmationState = createScheduleConfirmationState();
  const rangeKey = () => `${$('#start-date').value}|${$('#deadline').value}`;
  const isLiveSlackRequest = () => currentRequestId.startsWith('slack-');
  function loadReviewWorkload(reviewKey, committedHoursByMember = {}) {
    activeWorkloadKey = reviewKey;
    team = workloadStore.load(reviewKey, committedHoursByMember);
    renderTeam();
  }
  function daysBefore(value, days) {
    const date = new Date(`${value}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() - days);
    return date.toISOString().slice(0, 10);
  }

  function currentRequest() { return { description: $('#description').value.trim(), requiredSkill: $('#skill').value.trim(), estimatedHours: Number($('#hours').value), confirmedHours: Number($('#confirm-hours').value), startDate: $('#start-date').value, deadline: $('#deadline').value, committedHoursConfirmed: commitmentConfirmation.checked }; }
  function currentReview() { const request = currentRequest(); return { title: $('#request-title').value.trim(), description: request.description, skill: $('#confirm-skill').checked ? request.requiredSkill : '', estimatedHours: $('#confirm-effort').checked ? $('#hours').value : '', confirmedHours: $('#confirm-effort').checked ? $('#confirm-hours').value : '', startDate: $('#confirm-dates').checked ? request.startDate : '', deadline: $('#confirm-dates').checked ? request.deadline : '', materials: $('#confirm-materials').checked ? $('#materials').value.trim() : '', hasCurrentCapacityCheck, qualifiedCount: latestResults.filter((item) => item.status === 'qualified').length }; }
  function updateRangeLabels() {
    const startDate = $('#start-date').value, deadline = $('#deadline').value;
    const label = `${startDate || 'start date'} to ${deadline || 'deadline'}`;
    $('#selected-range').textContent = label;
    $('#review-range').textContent = label;
    $('#capacity-date-range').textContent = `Selected dates: ${startDate && deadline ? `${startDate} to ${deadline}` : label}`;
    renderWorkloadReviewStatus();
  }
  function renderWorkloadReviewStatus() {
    const status = $('#workload-review-status'), link = $('#workload-confirmation-link');
    const datesSelected = Boolean($('#start-date').value && $('#deadline').value);
    if (!datesSelected) {
      status.textContent = 'Set the start date and deadline to review committed work for this range.';
      link.hidden = true;
      return;
    }
    if (commitmentConfirmation.checked && confirmedRangeKey === rangeKey()) {
      status.textContent = 'Committed work reviewed for these dates.';
      link.hidden = true;
      return;
    }
    status.textContent = workloadReviewMessage || 'Review committed work for these dates before checking capacity.';
    link.hidden = false;
  }
  function setInterpretStatus(message, isError = false) { const status = $('#interpret-status'); status.textContent = message; status.classList.toggle('error-message', isError); }
  function renderDecisionMessage() { const state = decisionMessageState.snapshot(), message = $('#decision-message'); message.textContent = state.message; message.classList.toggle('error-message', state.isError); }
  function setDecisionMessage(message, isError = false) { decisionMessageState.set(message, isError); renderDecisionMessage(); }
  function clearDecisionMessage() { decisionMessageState.clear(); renderDecisionMessage(); }
  function resetScheduleConfirmation() { scheduleConfirmationState.reset(); $('#confirm-schedule').checked = false; }
  function updateScheduleConfirmation() { const confirmation = $('#confirm-schedule'); confirmation.disabled = !hasCurrentCapacityCheck || !$('#candidate').value || $('#hold').checked; if (confirmation.disabled) resetScheduleConfirmation(); }

  function refreshRequestSummary(blockers) {
    const request = currentReview();
    const matchingEffort = request.estimatedHours && request.confirmedHours && Number(request.estimatedHours) === Number(request.confirmedHours);
    $('#summary-description').textContent = request.description || 'No work description confirmed.';
    $('#summary-skill').textContent = request.skill || 'Not confirmed';
    $('#summary-effort').textContent = matchingEffort ? `${request.estimatedHours} hours confirmed` : 'Not confirmed';
    $('#summary-dates').textContent = request.startDate && request.deadline ? `${request.startDate} to ${request.deadline}` : 'Not confirmed';
    $('#summary-materials').textContent = request.materials || 'Not confirmed';
    const followups = [
      ['#title-followup', ['Add a request title.']],
      ['#description-followup', ['Confirm the work requested.']],
      ['#skill-followup', ['Confirm the required skill.']],
      ['#effort-followup', ['Confirm the effort estimate.']],
      ['#dates-followup', ['Confirm the intended start date.', 'Confirm the client deadline.']],
      ['#materials-followup', ['Confirm required materials or approvals.']]
    ];
    followups.forEach(([selector, messages]) => {
      const element = $(selector);
      element.textContent = '';
      element.hidden = true;
    });
  }

  function renderReviewEvidence(state) {
    const outcome = $('#review-outcome-heading');
    const reason = $('#review-outcome-reason');
    const evidence = $('#review-evidence-list');
    const evidenceLabel = $('#review-evidence-label');
    const excerpt = $('#review-source-excerpt');
    const details = $('#review-details-content');
    const action = $('#review-primary-action');
    const guidance = $('#review-action-guidance');
    const qualified = latestResults.filter((item) => item.status === 'qualified');
    const source = $('#client-request').value.trim();
    const displayStatus = recordedDecision?.type === 'hold' ? 'On hold' : state.status;
    outcome.textContent = displayStatus;
    evidence.replaceChildren();
    excerpt.hidden = true;
    excerpt.textContent = '';
    details.innerHTML = '';
    action.hidden = false;

    if (recordedDecision?.type === 'hold') {
      reason.textContent = 'A hold was recorded for this session while the request remains unresolved.';
      evidenceLabel.textContent = 'Decision recorded';
      evidence.innerHTML = state.blockers.map((item) => `<li>${esc(item)}</li>`).join('');
      action.textContent = 'Review hold note';
      guidance.textContent = 'This session-only decision clears after refresh.';
      return;
    }

    if (state.status === 'Needs clarification') {
      reason.textContent = 'Confirm the missing details before checking team capacity.';
      evidenceLabel.textContent = `${state.blockers.length} item${state.blockers.length === 1 ? '' : 's'} to confirm`;
      evidence.innerHTML = state.blockers.map((item) => `<li>${esc(item)}</li>`).join('');
      if (source) {
        excerpt.textContent = `Source: “${source}”`;
        excerpt.hidden = false;
      }
      details.innerHTML = '<p>Capacity checks stay unavailable until the required skill, effort, dates, and materials are confirmed.</p>';
      action.textContent = 'Record hold';
      guidance.textContent = 'Add a decision note, then record the hold below.';
      return;
    }

    if (state.status === 'Potential candidates found') {
      const candidate = qualified[0];
      reason.textContent = 'The aggregate capacity check found a potential candidate; schedule and dependencies still need manager confirmation.';
      evidenceLabel.textContent = 'Capacity check complete';
      evidence.innerHTML = qualified.map((item) => `<li><strong>${esc(item.name)} · ${esc(item.skills.split(',')[0].trim())} · ${item.confirmedCapacity} h available</strong></li>`).join('');
      details.innerHTML = qualified.map((item) => `<p><strong>${esc(item.name)}</strong> · ${$('#start-date').value} to ${$('#deadline').value}<br>${item.dailyCapacity * item.workdays} h capacity − ${item.committedTaskHours} h committed = ${item.confirmedCapacity} h available</p>`).join('');
      action.textContent = 'Confirm potential candidate';
      guidance.textContent = candidate ? 'Choose a potential candidate and confirm their schedule and dependencies before recording.' : 'Review the capacity result before recording a decision.';
      return;
    }

    if (state.status === 'Ready for capacity check') {
      reason.textContent = 'The request details are confirmed; committed work must be reviewed before the capacity check.';
      evidenceLabel.textContent = 'Inputs confirmed';
      evidence.innerHTML = ['Required skill, effort, dates, and materials are confirmed.'].map((item) => `<li>${item}</li>`).join('');
      details.innerHTML = `<p>Selected review dates: ${$('#start-date').value} to ${$('#deadline').value}.</p>`;
      action.textContent = 'Check capacity';
      guidance.textContent = 'Confirm committed work, then run the aggregate capacity check.';
      return;
    }

    reason.textContent = 'The completed aggregate check did not find a potential candidate.';
    evidenceLabel.textContent = 'Capacity check complete';
    evidence.innerHTML = ['No team member currently meets the aggregate criteria.'].map((item) => `<li>${item}</li>`).join('');
    details.innerHTML = `<p>Selected review dates: ${$('#start-date').value} to ${$('#deadline').value}.</p>`;
    action.textContent = 'Record hold';
    guidance.textContent = 'Revise the request or record a hold with a manager note.';
  }

  function refreshWorkspace() {
    const state = deriveReviewState(currentReview());
    $('#request-review').dataset.reviewState = state.status;
    $('#request-title-display').textContent = currentReview().title || 'Untitled client request';
    $('#next-action').textContent = state.nextAction;
    $('#key-requested-work').textContent = currentReview().description || 'No work description confirmed';
    $('#key-skill').textContent = currentReview().skill || 'Not confirmed';
    $('#key-effort').textContent = currentReview().confirmedHours && Number(currentReview().estimatedHours) === Number(currentReview().confirmedHours)
      ? `${currentReview().confirmedHours} hours`
      : 'Not confirmed';
    $('#key-dates').textContent = currentReview().startDate && currentReview().deadline
      ? `${currentReview().startDate} to ${currentReview().deadline}`
      : 'Not confirmed';
    const missingEditor = $('#missing-details-editor');
    const missingList = $('#missing-details-list');
    missingEditor.hidden = state.status !== 'Needs clarification';
    missingList.innerHTML = state.status === 'Needs clarification'
      ? state.blockers.map((item) => `<li>${esc(item)}</li>`).join('')
      : '';
    refreshRequestSummary(state.blockers);
    updateDecisionPanel(state);
    renderReviewEvidence(state);
    refreshHomeAttention(state);
  }

  function updateDecisionPanel(state) {
    const summary = $('#decision-state-summary');
    const recommendation = $('#decision-recommendation');
    const missingItems = $('#decision-missing-items');
    const editLink = $('#edit-missing-details');
    const primary = $('#decision-primary-action');
    const candidateControls = $('#candidate-controls');
    const candidateCompact = $('#candidate-compact');
    const holdComposer = $('#hold-composer');
    const form = $('#review-form');
    const decisionFormSlot = $('#decision-form-slot');
    const candidateDecisionSlot = $('#candidate-decision-slot');
    const holdLabel = $('#hold').closest('.hold-label');
    const noteLabel = $('#decision-note-label');
    const note = $('#decision-note');
    const isCandidateDecision = state.status === 'Potential candidates found';
    const formTarget = isCandidateDecision ? candidateDecisionSlot : decisionFormSlot;
    if (form.parentElement !== formTarget) formTarget.append(form);
    form.classList.toggle('candidate-decision-form', isCandidateDecision);
    holdLabel.hidden = isCandidateDecision;
    noteLabel.textContent = isCandidateDecision ? 'Manager follow-up note' : 'Decision note / follow-up';
    note.placeholder = isCandidateDecision
      ? 'Example: Verify Maya’s calendar and dependencies before confirming the client response.'
      : 'Example: Hold until the client confirms the deadline and supplies approved assets.';
    const submit = form.querySelector('button[type="submit"]');
    submit.textContent = state.status === 'Potential candidates found'
      ? 'Record candidate selection for this session'
      : 'Record decision for this session';
    summary.className = 'decision-state-summary';
    missingItems.hidden = true;
    missingItems.innerHTML = '';
    editLink.hidden = true;
    primary.hidden = false;
    primary.className = 'decision-primary-action';

    if (state.status === 'Needs clarification') {
      summary.classList.add('clarification');
      recommendation.textContent = 'Hold until the missing details are confirmed.';
      missingItems.hidden = false;
      missingItems.innerHTML = state.blockers.map((item) => `<li>${esc(item)}</li>`).join('');
      editLink.hidden = false;
      primary.textContent = 'Edit missing details';
      holdComposer.hidden = false;
      candidateControls.hidden = true;
      candidateCompact.hidden = false;
      candidateCompact.textContent = 'Capacity review is unavailable until the missing request details are confirmed.';
    } else if (state.status === 'Ready for capacity check') {
      summary.classList.add('ready');
      recommendation.textContent = 'Ready: review committed work, then check capacity.';
      editLink.hidden = true;
      primary.textContent = 'Check capacity';
      holdComposer.hidden = true;
      candidateControls.hidden = true;
      candidateCompact.hidden = false;
      candidateCompact.textContent = 'Candidate selection becomes available only after a current capacity check finds a potential candidate.';
    } else if (state.status === 'Potential candidates found') {
      summary.classList.add('candidate');
      recommendation.textContent = 'A potential candidate is available. Confirm schedule and dependencies.';
      primary.textContent = 'Record candidate selection';
      holdComposer.hidden = true;
      candidateControls.hidden = false;
      candidateCompact.hidden = true;
    } else {
      summary.classList.add('insufficient');
      recommendation.textContent = 'No potential candidate meets the aggregate criteria.';
      primary.textContent = 'Record hold instead';
      primary.classList.add('secondary');
      holdComposer.hidden = true;
      candidateControls.hidden = true;
      candidateCompact.hidden = false;
      candidateCompact.textContent = 'Candidate selection is unavailable after this capacity result. Revise the details and run the check again, or record a hold.';
    }
  }

  function refreshHomeAttention(state = deriveReviewState(currentReview())) {
    const status = recordedDecision?.type === 'hold' ? 'On hold' : state.status;
    $('#request-status').textContent = status;
    $('#request-status').className = `status ${status === 'Needs clarification' || status === 'On hold' ? 'status-warning' : status === 'Ready for capacity check' ? 'status-ready' : status === 'Potential candidates found' ? 'status-candidate' : 'status-muted'}`;
    window.TeamFitHome.renderAttention({
      requestId: currentRequestId,
      title: currentReview().title || 'Untitled client request',
      status,
      blockers: state.blockers,
      recordedDecision
    });
  }

  function prepareHoldNote() {
    const state = deriveReviewState(currentReview());
    const draft = createHoldDraft({ blockers: state.blockers, capacityAssessed: hasCurrentCapacityCheck });
    $('#hold-client-questions').value = draft.clientQuestions.map((question) => `- ${question}`).join('\n');
    $('#hold-internal-checks').value = draft.internalChecks.map((check) => `- ${check}`).join('\n');
    $('#hold-note-draft').hidden = false;
    $('#hold-note-draft').open = true;
    $('#hold-draft-status').textContent = 'Draft prepared. Review and edit it before adding it to the decision note.';
    $('#hold-client-questions').focus();
  }

  function addHoldDraftToNote() {
    const addition = formatHoldDraft({ clientQuestions: $('#hold-client-questions').value, internalChecks: $('#hold-internal-checks').value });
    if (!addition) { $('#hold-draft-status').textContent = 'Add a client question or internal check before copying this draft.'; return; }
    const note = $('#decision-note');
    note.value = note.value.trim() ? `${note.value.trim()}\n\n${addition}` : addition;
    clearDecisionMessage();
    $('#hold-draft-status').textContent = 'Draft added to the decision note. Select “Put this request on hold” and record the decision when ready.';
    note.focus();
  }

  function copyReviewSummary() {
    const state = deriveReviewState(currentReview());
    const capacityState = hasCurrentCapacityCheck ? `${latestResults.filter((item) => item.status === 'qualified').length} potential candidate(s) under the aggregate rules.` : 'Capacity has not been assessed.';
    const text = buildReviewSummary({ title: currentReview().title, status: state.status, nextAction: state.nextAction, blockers: state.blockers, decisionNote: $('#decision-note').value, capacityState });
    const status = $('#copy-review-status'), done = () => { status.textContent = 'Review summary copied. It contains no team-table data.'; };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(done).catch(() => { status.textContent = 'Could not copy automatically. Select and copy the manager note instead.'; });
    else status.textContent = 'Automatic copy is unavailable in this browser.';
  }

  function loadDemoScenario(scenarioOverride = '') {
    // Browser event handlers pass an Event as their first argument. Only an
    // explicit scenario name may override the selected demo scenario.
    const scenario = typeof scenarioOverride === 'string' && scenarioOverride
      ? scenarioOverride
      : $('#demo-scenario').value;
    if (!scenario) {
      setDecisionMessage('Choose a demo scenario before loading it.', true);
      return;
    }
    const dates = scenario === 'candidate' ? fourWeekdayRange(today) : { startDate: plusDays(1), deadline: plusDays(5) };
    const preset = getDemoScenario(scenario, dates.startDate, dates.deadline);
    if (!preset?.request) {
      setDecisionMessage('That demo scenario is unavailable. Choose one from the list and try again.', true);
      return;
    }
    $('#demo-scenario').value = scenario;
    activeDemoScenario = scenario;
    currentRequestId = demoRequestIds[scenario] || `demo:${scenario}`;
    confirmedRangeKey = '';
    workloadReviewMessage = '';
    renderSlackRequestContext(null);
    const values = preset.request;
    recordedDecision = null;
    loadReviewWorkload(`demo:${scenario}`, preset.committedHoursByMember || {});
    $('#maya-demo-workload-control').hidden = true; $('#maya-demo-workload-status').textContent = '';
    $('#request-title').value = demoRequestTitles[scenario] || 'Demo request';
    $('#description').value = values.description; $('#skill').value = values.skill; $('#hours').value = values.hours; $('#confirm-hours').value = values.hours; $('#start-date').value = values.startDate; $('#deadline').value = values.deadline; $('#materials').value = values.materials; $('#client-request').value = values.source; $('#decision-note').value = ''; $('#hold').checked = false; $('#confirm-skill').checked = false; $('#confirm-effort').checked = false; $('#confirm-dates').checked = false; $('#confirm-materials').checked = false; commitmentConfirmation.checked = false; updateRangeLabels(); invalidateCapacityAssessment('Synthetic scenario loaded. Review the displayed inputs before checking capacity or recording a hold.');
    $('#original-message').open = false;
    $('#hold-note-draft').hidden = true; $('#hold-note-draft').open = false;
    $('#hold-client-questions').value = ''; $('#hold-internal-checks').value = ''; $('#hold-draft-status').textContent = '';
    activeDraft = null; $('#ai-draft').hidden = true; $('#approve-ai-draft').checked = false; $('#copy-ai-draft').disabled = true; setInterpretStatus(''); $('#copy-status').textContent = '';
    if (scenario === 'candidate' || scenario === 'insufficient') { commitmentConfirmation.checked = true; confirmedRangeKey = rangeKey(); }
    renderWorkloadReviewStatus();
    $('#request-editor').open = true;
    $('#demo-scenario').closest('details').open = false;
    window.scrollTo(0, 0);
  }

  function renderDecisionState() {
    const candidate = $('#candidate'), guidance = $('#candidate-guidance'), qualified = latestResults.filter((item) => item.status === 'qualified');
    resetScheduleConfirmation();
    if (!hasCurrentCapacityCheck) { candidate.disabled = true; candidate.innerHTML = '<option value="">Capacity not assessed</option>'; guidance.textContent = 'Check capacity before choosing a candidate. You can still record a hold.'; updateScheduleConfirmation(); return; }
    candidate.disabled = !qualified.length;
    candidate.innerHTML = qualified.length ? `<option value="">Choose a potential candidate</option>${qualified.map((item) => `<option value="${item.id}">${esc(item.name)} - ${item.confirmedCapacity} estimated hours</option>`).join('')}` : '<option value="">No potential candidate meets aggregate criteria</option>';
    guidance.textContent = qualified.length ? 'Selecting a candidate records manager follow-up only. Confirm schedule and dependencies before saving.' : 'No potential candidate met the aggregate criteria. You can revise details or record a hold.';
    updateScheduleConfirmation();
  }
  function renderStaffingPending(message = 'Potential candidates appear here only after the manager confirms request inputs and runs the aggregate capacity check.') { staffingResults.innerHTML = `<h2>Capacity has not been assessed</h2><p>${esc(message)}</p>`; }
  function invalidateCapacityAssessment(message = 'Request details changed. Confirm the current inputs before checking capacity again.') { if (recordedDecision?.type === 'candidate') recordedDecision = null; hasCurrentCapacityCheck = false; latestResults = []; resetScheduleConfirmation(); clearDecisionMessage(); renderStaffingPending(message); renderDecisionState(); renderWorkloadReviewStatus(); refreshWorkspace(); }
  function requireCommitmentReview() { commitmentConfirmation.checked = false; confirmedRangeKey = ''; workloadReviewMessage = 'Dates changed. Review committed work for the updated range before checking capacity.'; updateRangeLabels(); invalidateCapacityAssessment('The selected dates changed. Review committed work again before checking capacity.'); }

  function renderTeam() { teamBody.innerHTML = team.map((member) => `<tr data-id="${member.id}"><td><input aria-label="Name" data-key="name" value="${esc(member.name)}"></td><td><input aria-label="Skills" data-key="skills" value="${esc(member.skills)}"></td><td><input aria-label="Daily capacity" type="number" min="0" data-key="dailyCapacity" value="${member.dailyCapacity}"></td><td><input aria-label="Committed work within selected dates" type="number" min="0" data-key="committedHours" value="${member.committedHours}"></td><td><input aria-label="Last availability confirmation" type="date" data-key="lastConfirmed" value="${member.lastConfirmed}"></td></tr>`).join(''); }
  teamBody.addEventListener('input', (event) => { const input = event.target, member = team.find((person) => person.id === Number(input.closest('tr').dataset.id)); member[input.dataset.key] = ['dailyCapacity', 'committedHours'].includes(input.dataset.key) ? Number(input.value) : input.value; if (input.dataset.key === 'committedHours') { commitmentConfirmation.checked = false; confirmedRangeKey = ''; workloadReviewMessage = 'Committed work changed. Review it again for these dates before checking capacity.'; } invalidateCapacityAssessment('Team capacity inputs changed. Review the request again before checking capacity.'); });

  function capacityReason(item) { return `Skill match; ${item.confirmedCapacity} estimated remaining hours within selected dates.`; }
  function formatDemoTime(value) {
    if (!value) return 'Unknown';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Unknown';
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    }).format(date);
  }
  function renderSlackWorkloadUpdate() {
    const update = slackDemoData.workloadUpdate;
    const reportedHours = (value) => value === null || value === undefined || value === '' ? 'Unknown' : `${esc(value)} hours`;
    const reportedValue = (value) => value === null || value === undefined || value === '' ? 'Unknown' : esc(value);
    return `<aside class="slack-workload-update" aria-labelledby="slack-workload-heading">
      <h3 id="slack-workload-heading">Slack workload update · Demo</h3>
      <dl class="slack-workload-facts">
        <div><dt>Reported hours already committed</dt><dd>${reportedHours(update.committedHours)}</dd></div>
        <div><dt>Reported hours available for additional work</dt><dd>${reportedHours(update.availableHours)}</dd></div>
        <div><dt>Reported dependency</dt><dd>${reportedValue(update.dependency)}</dd></div>
        <div><dt>Last update</dt><dd>${reportedValue(formatDemoTime(update.updatedAt))}</dd></div>
      </dl>
      <p class="slack-workload-disclaimer">Self-reported context for ${esc(update.memberName)}. Not included in TeamFit’s aggregate capacity calculation.</p>
    </aside>`;
  }
  function loadMayaDemoWorkload() {
    if (!isLiveSlackRequest()) return;
    const maya = team.find((member) => member.id === 1);
    if (!maya) throw new Error('Maya demo workload could not be loaded because Maya is missing from this team.');
    const inputs = slackDemoData.workloadUpdate.presentationInputs;
    const startDate = $('#start-date').value;
    maya.dailyCapacity = inputs.dailyCapacity;
    maya.committedHours = inputs.committedHours;
    maya.lastConfirmed = startDate ? daysBefore(startDate, inputs.availabilityDaysBeforeStart) : today;
    workloadStore.save(activeWorkloadKey, team);
    mayaDemoWorkloadReviews.add(activeWorkloadKey);
    renderTeam();
    commitmentConfirmation.checked = false;
    confirmedRangeKey = '';
    workloadReviewMessage = 'Maya synthetic committed work was loaded. Review it for these dates before checking capacity.';
    $('#maya-demo-workload-status').textContent = 'Synthetic values loaded for this Slack review. Review committed work for the selected dates, then rerun Check capacity.';
    invalidateCapacityAssessment('Maya demo workload loaded for this Slack review. Review committed work for the selected dates, then rerun Check capacity.');
  }
  function renderResults() {
    const qualified = latestResults.filter((item) => item.status === 'qualified');
    const notes = latestResults.filter((item) => item.status !== 'qualified');
    if (!qualified.length) {
      staffingResults.innerHTML = `<h2>No potential candidate meets aggregate criteria</h2><p>Review blockers and team workload inputs, or record a hold. This does not mean the request was declined.</p>${notes.length ? `<p class="results-note">${notes.length} team member${notes.length === 1 ? '' : 's'} need a different skill, more aggregate capacity, commitment review, or newer availability information.</p>` : ''}`;
    } else {
      const candidateTable = `<table class="candidate-table"><thead><tr><th>Person</th><th>Why they are a potential candidate</th><th>Estimated remaining capacity</th></tr></thead><tbody>${qualified.map((item) => `<tr><td><strong>${esc(item.name)}</strong><small>${esc(item.skills)}</small></td><td>${esc(capacityReason(item))}<small>Availability information and committed work were reviewed for this calculation.</small></td><td><strong>${item.confirmedCapacity} hrs</strong><small>${item.dailyCapacity} hrs/day x ${item.workdays} weekdays - ${item.committedTaskHours} committed hrs</small></td></tr>`).join('')}</tbody></table>`;
      const showSlackUpdate = (activeDemoScenario === slackDemoData.workloadUpdate.scenarioId
        || (isLiveSlackRequest() && mayaDemoWorkloadReviews.has(activeWorkloadKey)))
        && qualified.some((item) => item.name === slackDemoData.workloadUpdate.memberName);
      const candidateResults = showSlackUpdate
        ? `<div class="candidate-result-layout"><div class="candidate-result-table">${candidateTable}</div>${renderSlackWorkloadUpdate()}</div>`
        : candidateTable;
      staffingResults.innerHTML = `<h2>Potential candidates</h2><p>These people meet the rule-based aggregate check. They are not assigned and this is not a commitment to the client.</p>${candidateResults}${notes.length ? `<p class="results-note">${notes.length} other team member${notes.length === 1 ? '' : 's'} did not meet this aggregate check.</p>` : ''}`;
    }
    staffingResults.insertAdjacentHTML('beforeend', '<p class="results-note">Aggregate capacity does not check daily schedules, leave, time blocks, holidays, or dependencies. A manager must confirm these before selecting a candidate.</p>');
    renderDecisionState(); refreshWorkspace();
  }

  function checkCapacity() {
    if (deriveReviewState(currentReview()).status !== 'Ready for capacity check') return setDecisionMessage('Confirm the required request fields before checking capacity.', true);
    const request = currentRequest();
    if (request.estimatedHours !== request.confirmedHours) return setDecisionMessage('Enter the same effort estimate in both fields before checking capacity.', true);
    if (!request.requiredSkill || !request.startDate || !request.deadline || !request.estimatedHours) return setDecisionMessage('Confirm the required skill, estimate, start date, and deadline before checking capacity.', true);
    if (request.deadline < request.startDate) return setDecisionMessage('The deadline must be on or after the start date.', true);
    latestResults = checkAvailability(team, request); hasCurrentCapacityCheck = true; clearDecisionMessage(); renderResults();
  }

  $('#check-capacity').addEventListener('click', checkCapacity);
  $('#load-maya-demo-workload').addEventListener('click', loadMayaDemoWorkload);
  $('#review-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const hold = $('#hold').checked, candidate = $('#candidate').selectedOptions[0]?.textContent;
    const decision = validateManagerDecision({ hold, description: $('#description').value, note: $('#decision-note').value, candidateId: $('#candidate').value, hasCurrentCapacityCheck, scheduleConfirmed: scheduleConfirmationState.isConfirmed() });
    if (!decision.valid) return setDecisionMessage(decision.message, true);
    recordedDecision = hold ? { type: 'hold' } : { type: 'candidate' };
    setDecisionMessage(hold ? 'Hold recorded for this session. It clears after refresh; no work was assigned.' : `${decision.message} Potential candidate: ${candidate}. This is not an assignment or client commitment.`);
    refreshWorkspace();
  });

  function factSection(title, key, items, formatter, field = 'text') { return `<section class="ai-facts"><h4>${title}</h4>${items.length ? items.map((item, index) => { const invalid = item.supported === false; return `<label class="ai-fact ${invalid ? 'unsupported' : ''}"><input type="checkbox" data-kind="${key}" data-index="${index}" ${invalid ? 'disabled' : 'checked'}><span><input class="ai-fact-edit" data-kind="${key}" data-index="${index}" data-field="${field}" value="${esc(item[field])}" ${invalid ? 'disabled' : ''}>${formatter(item)}${item.excerpt ? `<small>Evidence: "${esc(item.excerpt)}"</small>` : ''}${invalid ? '<small>Unsupported: excerpt was not found in the original request.</small>' : ''}</span></label>`; }).join('') : '<p class="empty">None stated</p>'}</section>`; }
  function renderDraft(draft, source) { activeDraft = draft; review.setDraft(source); $('#original-request').textContent = source; $('#approve-ai-draft').checked = false; $('#copy-ai-draft').disabled = true; $('#copy-status').textContent = ''; $('#draft-facts').innerHTML = `${factSection('Deliverables', 'deliverables', draft.deliverables, () => '', 'text')}${factSection('Quantities', 'quantities', draft.quantities, (item) => `<small>Linked deliverable: ${esc(item.deliverable)}</small>`, 'quantity')}${factSection('Deadlines', 'deadlines', draft.deadlines, (item) => item.needs_clarification ? '<small>Clarification needed</small>' : '', 'text')}${factSection('Materials', 'materials', draft.materials, (item) => `<small>Status: ${esc(item.status)}</small>`, 'text')}<section class="ai-facts"><h4>Missing information</h4>${draft.missing_information.length ? `<ul>${draft.missing_information.map((item) => `<li>${esc(item.item)}: ${esc(item.question)}</li>`).join('')}</ul>` : '<p class="empty">None identified</p>'}</section><section class="ai-facts"><h4>Clarification questions</h4>${draft.clarification_questions.length ? `<ul>${draft.clarification_questions.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>` : '<p class="empty">None identified</p>'}</section>`; $('#ai-draft').hidden = false; }
  $('#draft-facts').addEventListener('input', (event) => { const input = event.target; if (!input.classList.contains('ai-fact-edit') || !activeDraft) return; activeDraft[input.dataset.kind][Number(input.dataset.index)][input.dataset.field] = input.value; $('#approve-ai-draft').checked = false; $('#copy-ai-draft').disabled = true; $('#copy-status').textContent = 'Draft changed. Review and approve it again before copying.'; });
  $('#interpret-button').addEventListener('click', async () => { const text = $('#client-request').value.trim(), button = $('#interpret-button'); if (text.length < 10) return setInterpretStatus('Enter at least 10 characters of request text.', true); button.disabled = true; setInterpretStatus('Interpreting request...'); $('#ai-draft').hidden = true; try { const response = await fetch('/api/interpret-request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestText: text }) }); const contentType = response.headers.get('content-type') || ''; if (!contentType.includes('application/json')) throw new Error(`The local server returned a non-JSON response (HTTP ${response.status}). Restart TeamFit and try again.`); const data = await response.json(); if (!response.ok) throw new Error(data.error || `Interpretation failed (HTTP ${response.status}).`); renderDraft(data.draft, text); setInterpretStatus(`Draft received from ${data.model}. Review before copying anything.`); } catch (error) { activeDraft = null; setInterpretStatus(error.message || 'Interpretation failed. Nothing was applied.', true); } finally { button.disabled = false; } });
  $('#client-request').addEventListener('input', () => { if (activeDraft && review.sourceChanged($('#client-request').value.trim())) { activeDraft = null; $('#ai-draft').hidden = true; $('#approve-ai-draft').checked = false; $('#copy-ai-draft').disabled = true; setInterpretStatus('Source text changed. The prior AI draft approval was invalidated.', true); } });
  $('#approve-ai-draft').addEventListener('change', (event) => { const valid = event.target.checked && activeDraft && review.approve($('#client-request').value.trim()); $('#copy-ai-draft').disabled = !valid; if (!valid) event.target.checked = false; });
  $('#copy-ai-draft').addEventListener('click', () => { const result = TeamFitReview.copySelectedFacts({ draft: activeDraft || {}, selectedFacts: [...$('#draft-facts').querySelectorAll('input[type="checkbox"][data-kind]:checked')].map((input) => ({ kind: input.dataset.kind, index: Number(input.dataset.index) })), existingDescription: $('#description').value, allowReplace: $('#replace-description').checked, approved: Boolean(activeDraft && review.isApproved($('#client-request').value.trim())) }); $('#copy-status').textContent = result.message; $('#copy-status').classList.toggle('error-message', !result.changed); if (!result.changed) return; $('#description').value = result.description; invalidateCapacityAssessment(); if (result.deadline) { $('#deadline').value = result.deadline; $('#deadline').dispatchEvent(new Event('change')); } });

  $('#prepare-hold-note').addEventListener('click', prepareHoldNote); $('#add-hold-draft').addEventListener('click', addHoldDraftToNote); $('#copy-review-summary').addEventListener('click', copyReviewSummary); $('#load-demo-scenario').addEventListener('click', () => loadDemoScenario());
  $('#edit-missing-details').addEventListener('click', (event) => {
    event.preventDefault();
    $('#request-editor').open = true;
    $('#request-editor').scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('#request-editor summary').focus({ preventScroll: true });
  });
  $('#decision-primary-action').addEventListener('click', () => {
    const state = deriveReviewState(currentReview());
    if (state.status === 'Needs clarification') {
      $('#request-editor').open = true;
      $('#request-editor').scrollIntoView({ behavior: 'smooth', block: 'start' });
      $('#request-editor summary').focus({ preventScroll: true });
      return;
    }
    if (state.status === 'No potential candidate found') {
      $('#hold').checked = true;
      $('#candidate').value = '';
      resetScheduleConfirmation();
      updateScheduleConfirmation();
      clearDecisionMessage();
      $('#decision-note').scrollIntoView({ behavior: 'smooth', block: 'center' });
      $('#decision-note').focus({ preventScroll: true });
      return;
    }
    if (state.status === 'Ready for capacity check') {
      checkCapacity();
      $('#capacity-workflow').scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (state.status === 'Potential candidates found') $('#review-form').requestSubmit();
  });
  $('#review-primary-action').addEventListener('click', () => {
    const state = deriveReviewState(currentReview());
    if (recordedDecision?.type === 'hold') {
      $('#decision-note').scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (state.status === 'Potential candidates found') {
      $('#candidate-controls').scrollIntoView({ behavior: 'smooth', block: 'center' });
      $('#candidate').focus({ preventScroll: true });
      return;
    }
    if (state.status === 'Ready for capacity check') {
      $('#capacity-workflow').scrollIntoView({ behavior: 'smooth', block: 'start' });
      commitmentConfirmation.focus({ preventScroll: true });
      return;
    }
    $('#hold').checked = true;
    updateScheduleConfirmation();
    $('#decision-note').scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('#decision-note').focus({ preventScroll: true });
  });

  function setWorkflowTab(targetId) {
    const requestTab = $('#request-workflow-tab');
    const capacityTab = $('#capacity-workflow-tab');
    const showCapacity = targetId === 'capacity-workflow';
    requestTab.classList.toggle('is-current', !showCapacity);
    capacityTab.classList.toggle('is-current', showCapacity);
    requestTab.setAttribute('aria-current', showCapacity ? 'false' : 'page');
    capacityTab.setAttribute('aria-current', showCapacity ? 'page' : 'false');
  }
  $('#request-workflow-tab').addEventListener('click', () => setWorkflowTab('request-review'));
  $('#capacity-workflow-tab').addEventListener('click', () => setWorkflowTab('capacity-workflow'));
  window.addEventListener('hashchange', () => setWorkflowTab(window.location.hash === '#capacity-workflow' ? 'capacity-workflow' : 'request-review'));
  function openSlackRequest(message) {
    if (!message || typeof message.text !== 'string' || !message.text.trim()) throw new Error('This Slack message has no text to review.');
    const text = (typeof message.requestText === 'string' && message.requestText.trim()
      ? message.requestText
      : message.text.replace(/(?<![\p{L}\p{N}_-])#teamfit(?![\p{L}\p{N}_-])/giu, '')).replace(/[ \t]{2,}/g, ' ').trim();
    const channel = typeof message.channel === 'string' ? message.channel : 'Slack';
    activeDemoScenario = null;
    currentRequestId = `slack-${message.ts || Date.now()}`;
    recordedDecision = null;
    confirmedRangeKey = '';
    workloadReviewMessage = '';
    loadReviewWorkload(`slack:${currentRequestId}`);
    $('#maya-demo-workload-control').hidden = false; $('#maya-demo-workload-status').textContent = '';
    $('#request-title').value = `Slack request from ${channel}`;
    $('#description').value = text;
    $('#skill').value = '';
    $('#hours').value = '';
    $('#confirm-hours').value = '';
    $('#start-date').value = '';
    $('#deadline').value = '';
    $('#materials').value = '';
    $('#client-request').value = text;
    $('#decision-note').value = '';
    $('#hold').checked = false;
    $('#confirm-commitments').checked = false;
    $('#demo-scenario').value = '';
    $('#request-editor').open = true;
    $('#original-message').open = false;
    $('#hold-note-draft').hidden = true;
    $('#hold-note-draft').open = false;
    $('#hold-client-questions').value = '';
    $('#hold-internal-checks').value = '';
    $('#hold-draft-status').textContent = '';
    activeDraft = null;
    $('#ai-draft').hidden = true;
    $('#approve-ai-draft').checked = false;
    $('#copy-ai-draft').disabled = true;
    setInterpretStatus('');
    $('#copy-status').textContent = '';
    renderSlackRequestContext({ ...message, channel, text }, false);
    updateRangeLabels();
    invalidateCapacityAssessment('Slack message loaded. Confirm request details before checking capacity or recording a hold.');
    window.location.hash = '#request-review';
  }
  function openDemoScenario(scenarioId) { loadDemoScenario(scenarioId); window.location.hash = '#request-review'; }
  window.TeamFitApp = { openSlackRequest, openDemoScenario };
  function openSlackDemoScenario(scenarioId) { openDemoScenario(scenarioId); if (scenarioId === slackDemoData.requestMessage.scenarioId) renderSlackRequestContext(slackDemoData.requestMessage); }
  $('#slack-demo-open-missing').addEventListener('click', () => openSlackDemoScenario(slackDemoData.requestMessage.scenarioId));
  $('#slack-demo-open-candidate').addEventListener('click', () => openSlackDemoScenario(slackDemoData.workloadUpdate.scenarioId));
  $('#guide-load-hold').addEventListener('click', () => { $('#demo-scenario').value = 'missing'; loadDemoScenario(); $('#first-review-guide').open = false; });
  $('#open-source-message').addEventListener('click', (event) => { event.preventDefault(); const source = $('#original-message'); source.open = true; source.scrollIntoView({ behavior: 'smooth', block: 'start' }); requestAnimationFrame(() => source.querySelector('summary').focus({ preventScroll: true })); });
  $('#decision-note').addEventListener('input', clearDecisionMessage); $('#hold').addEventListener('change', () => { if (!$('#hold').checked && recordedDecision?.type === 'hold') recordedDecision = null; resetScheduleConfirmation(); updateScheduleConfirmation(); clearDecisionMessage(); refreshHomeAttention(); }); $('#candidate').addEventListener('change', () => { if (recordedDecision?.type === 'candidate') recordedDecision = null; resetScheduleConfirmation(); updateScheduleConfirmation(); clearDecisionMessage(); refreshHomeAttention(); }); $('#confirm-schedule').addEventListener('change', (event) => { if (!event.target.checked && recordedDecision?.type === 'candidate') recordedDecision = null; scheduleConfirmationState.set(event.target.checked); clearDecisionMessage(); refreshHomeAttention(); });
  const fieldConfirmations = [
    ['#skill', '#confirm-skill'], ['#hours', '#confirm-effort'], ['#confirm-hours', '#confirm-effort'], ['#materials', '#confirm-materials'], ['#start-date', '#confirm-dates'], ['#deadline', '#confirm-dates']
  ];
  fieldConfirmations.forEach(([fieldSelector, confirmationSelector]) => {
    $(fieldSelector).addEventListener(fieldSelector.includes('date') ? 'change' : 'input', () => { $(confirmationSelector).checked = false; invalidateCapacityAssessment(); });
    $(confirmationSelector).addEventListener('change', () => invalidateCapacityAssessment());
  });
  $('#request-title').addEventListener('input', () => invalidateCapacityAssessment());
  $('#description').addEventListener('input', () => invalidateCapacityAssessment());
  commitmentConfirmation.addEventListener('change', () => {
    if (commitmentConfirmation.checked) {
      confirmedRangeKey = rangeKey();
      workloadReviewMessage = '';
    } else {
      confirmedRangeKey = '';
      workloadReviewMessage = 'Review committed work for these dates before checking capacity.';
    }
    renderWorkloadReviewStatus();
    invalidateCapacityAssessment('Committed-work confirmation changed. Review the request before checking capacity again.');
  });
  [$('#start-date'), $('#deadline')].forEach((field) => field.addEventListener('change', () => { if (rangeKey() !== confirmedRangeKey) requireCommitmentReview(); }));
  $('#edit-capacity-dates').addEventListener('click', (event) => {
    event.preventDefault();
    const editor = $('#request-editor'), startDate = $('#start-date');
    editor.open = true;
    startDate.scrollIntoView({ behavior: 'smooth', block: 'center' });
    startDate.focus({ preventScroll: true });
  });
  $('#workload-confirmation-link').addEventListener('click', (event) => {
    event.preventDefault();
    commitmentConfirmation.scrollIntoView({ behavior: 'smooth', block: 'center' });
    commitmentConfirmation.focus({ preventScroll: true });
  });
  updateRangeLabels(); renderTeam(); renderDecisionState(); refreshWorkspace();
})();
