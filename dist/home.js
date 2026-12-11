(() => {
  const sampleActivity = [
    { event: 'New request', request: 'Studio launch identity', detail: 'Scope and approvals need review.', when: 'Today · 9:15 AM' },
    { event: 'Deadline confirmed', request: 'Editorial campaign kit', detail: 'The delivery date was confirmed.', when: 'Yesterday · 4:32 PM' },
    { event: 'Hold recorded', request: 'Retail launch graphics', detail: 'Waiting on approved materials.', when: 'Yesterday · 11:08 AM' }
  ];
  const home = document.querySelector('#home');
  const review = document.querySelector('#request-review');
  const signIn = document.querySelector('#sign-in');
  const sidebar = document.querySelector('#app-sidebar');
  const compactNav = document.querySelector('#compact-nav');
  const demoSignIn = document.querySelector('#demo-sign-in');
  const homeLink = document.querySelector('#home-link');
  const skipLink = document.querySelector('#skip-link');
  const activityList = document.querySelector('#sample-activity-list');
  const activityEmpty = document.querySelector('#sample-activity-empty');
  const homeDate = document.querySelector('#home-date');
  const slackMessage = window.TeamFitSlackDemoData.requestMessage;
  const slackLoadButton = document.querySelector('#slack-live-load');
  const slackStatus = document.querySelector('#slack-live-status');
  const slackLabel = document.querySelector('#slack-live-label');
  const slackList = document.querySelector('#slack-live-messages');
  const greetingNames = ['Jiah', 'Suzy', 'Asla', 'Pengqi'];
  const greetingIndexKey = 'teamfit.homeGreetingIndex';
  const demoSessionKey = 'teamfit.demoManagerSignedIn';

  function homeViewFromHash() {
    if (window.location.hash === '#slack-requests') return 'slack';
    if (window.location.hash === '#recent-activity') return 'activity';
    return 'requests';
  }

  function renderHomeView() {
    const view = homeViewFromHash();
    const titles = {
      requests: ['Requests to review', 'See what needs clarification or capacity review before you commit to client work.'],
      slack: ['Slack requests', 'Review recent messages from the configured public channel.'],
      activity: ['Recent activity', 'A compact record of synthetic request activity for this demo.']
    };
    const [title, description] = titles[view];
    document.querySelector('#home').dataset.homeView = view;
    document.querySelector('#home-title').textContent = title;
    document.querySelector('.workspace-header p').textContent = description;
    document.title = `TeamFit | ${title}`;
    ['requests', 'slack', 'activity'].forEach((name) => {
      document.querySelector(`#nav-${name === 'requests' ? 'requests' : name}`)?.classList.toggle('is-current', name === view);
    });
    document.querySelector('#home').classList.remove('view-enter');
    requestAnimationFrame(() => document.querySelector('#home').classList.add('view-enter'));
  }

  function renderGreeting() {
    const storedIndex = sessionStorage.getItem(greetingIndexKey);
    let index = 0;
    if (storedIndex !== null) {
      const previousIndex = Number(storedIndex);
      index = Number.isInteger(previousIndex) && previousIndex >= 0 && previousIndex < greetingNames.length ? previousIndex : 0;
      const navigationType = performance.getEntriesByType('navigation')[0]?.type;
      if (navigationType === 'reload' && index === previousIndex) index = (index + 1) % greetingNames.length;
    }
    sessionStorage.setItem(greetingIndexKey, String(index));
    // The workspace title remains task-focused; the legacy greeting index is retained for continuity.
  }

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

  function appendText(parent, tagName, className, text) {
    const element = document.createElement(tagName);
    if (className) element.className = className;
    element.textContent = text;
    parent.append(element);
    return element;
  }

  function renderSampleActivity() {
    const items = document.createDocumentFragment();
    sampleActivity.slice(0, 2).forEach((entry) => {
      const item = document.createElement('li');
      item.className = 'sample-activity-row';
      const header = document.createElement('div');
      header.className = 'sample-activity-header';
      appendText(header, 'span', 'sample-activity-event', entry.event);
      appendText(header, 'span', 'sample-activity-time', entry.when);
      item.append(header);
      appendText(item, 'h3', 'sample-activity-request', entry.request);
      appendText(item, 'p', 'sample-activity-detail', entry.detail);
      items.append(item);
    });
    activityList.replaceChildren(items);
    activityEmpty.hidden = sampleActivity.length > 0;
  }

  function renderTodayDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    homeDate.dateTime = `${year}-${month}-${day}`;
    homeDate.textContent = new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    }).format(now);
  }

  function renderSlackDemoMessage() {
    const channel = document.querySelector('#slack-demo-channel');
    if (channel) channel.textContent = slackMessage.channel;
    document.querySelector('#slack-demo-message-text').textContent = slackMessage.text;
    document.querySelector('#slack-demo-sender').textContent = slackMessage.sender;
    const sentAt = document.querySelector('#slack-demo-message-time');
    sentAt.dateTime = slackMessage.sentAt || '';
    sentAt.textContent = formatDemoTime(slackMessage.sentAt);
  }

  function setSlackStatus(message, isError = false) {
    slackStatus.textContent = message;
    slackStatus.classList.toggle('error-message', isError);
    if (isError) {
      slackLabel.textContent = 'Needs setup';
      slackLabel.className = 'slack-live-label slack-live-label-warning';
    }
  }

  function renderSlackMessages(data) {
    if (!data || typeof data.channel !== 'string' || !Array.isArray(data.messages) || data.messages.some((message) => !message || typeof message.text !== 'string')) {
      throw new Error('Slack returned an unexpected message format. Nothing was loaded.');
    }
    const items = document.createDocumentFragment();
    data.messages.forEach((message) => {
      const item = document.createElement('li');
      item.className = 'slack-live-item';
      const meta = document.createElement('div');
      meta.className = 'slack-live-meta';
      appendText(meta, 'span', 'slack-demo-channel', `${data.channel} · ${message.userId ? `Slack user ${message.userId}` : 'Sender not identified'}`);
      const sentAt = appendText(meta, 'time', 'sample-activity-time', formatDemoTime(message.sentAt));
      sentAt.dateTime = message.sentAt || '';
      appendText(meta, 'span', 'slack-routing-tag', message.routingTag || '#TeamFit');
      item.append(meta);
      appendText(item, 'p', 'slack-live-message', message.text);
      const action = appendText(item, 'button', 'slack-demo-action', 'Review this message');
      action.type = 'button';
      action.addEventListener('click', () => {
        try {
          window.TeamFitApp.openSlackRequest({ ...message, channel: data.channel });
        } catch (error) {
          setSlackStatus(error.message || 'This Slack message could not be opened for review.', true);
        }
      });
      items.append(item);
    });
    slackList.replaceChildren(items);
    slackList.hidden = data.messages.length === 0;
  }

  async function loadSlackMessages() {
    slackLoadButton.disabled = true;
    slackList.replaceChildren();
    slackList.hidden = true;
    slackLabel.textContent = 'Loading';
    slackLabel.className = 'slack-live-label';
    setSlackStatus('Loading tagged requests from Slack...');
    try {
      const response = await fetch('/api/slack/messages', { headers: { Accept: 'application/json' } });
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) throw new Error(`The local server returned a non-JSON response (HTTP ${response.status}). Restart TeamFit and try again.`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Slack messages could not be loaded (HTTP ${response.status}).`);
      renderSlackMessages(data);
      slackLabel.textContent = 'Connected';
      slackLabel.className = 'slack-live-label slack-live-label-connected';
      setSlackStatus(data.messages.length
        ? `Showing ${data.messages.length} tagged request${data.messages.length === 1 ? '' : 's'} from ${data.channel}. Select one to review.`
        : 'No messages tagged #TeamFit found.');
    } catch (error) {
      const message = typeof error?.message === 'string' && error.message !== '[object Object]'
        ? error.message
        : 'Slack messages could not be loaded. Check the server configuration and try again.';
      setSlackStatus(message, true);
    } finally {
      slackLoadButton.disabled = false;
    }
  }

  function attentionReason(blockers, status, recordedDecision) {
    if (recordedDecision?.type === 'hold') return 'Hold recorded for this session; the request remains unresolved.';
    const labels = new Map([
      ['Add a request title.', 'request title'],
      ['Confirm the work requested.', 'work requested'],
      ['Confirm the intended start date.', 'start date'],
      ['Confirm the client deadline.', 'client deadline'],
      ['Confirm the required skill.', 'required skill'],
      ['Confirm the effort estimate.', 'effort estimate'],
      ['Confirm required materials or approvals.', 'materials or approvals']
    ]);
    const details = blockers.map((blocker) => labels.get(blocker) || blocker);
    if (details.includes('client deadline')) return 'Client deadline still unconfirmed.';
    if (details.length) return `${details[0][0].toUpperCase()}${details[0].slice(1)} still needs confirmation.`;
    if (status === 'Ready for capacity check') return 'Request details are confirmed; check capacity.';
    if (status === 'Potential candidates found') return 'Confirm a candidate’s schedule and dependencies before selecting.';
    if (status === 'No potential candidate found') return 'No candidate meets the aggregate criteria. Revise the request or record a hold.';
    return 'Review the request before committing to the work.';
  }

  const demoRequestDefinitions = [
    {
      requestId: 'demo:candidate',
      scenarioId: 'candidate',
      title: 'Email campaign graphics',
      status: 'Ready for capacity check'
    },
    {
      requestId: 'demo:friday',
      scenarioId: 'friday',
      title: 'Social campaign refresh',
      status: 'Needs clarification'
    }
  ];

  function demoRequestSummary(definition) {
    const reviewState = window.TeamFitReviewState;
    const today = new Date().toISOString().slice(0, 10);
    const dates = definition.scenarioId === 'candidate'
      ? reviewState.fourWeekdayRange(today)
      : { startDate: '', deadline: '' };
    const request = reviewState.getDemoScenario(definition.scenarioId, dates.startDate, dates.deadline).request;
    if (definition.scenarioId === 'friday') return '“Friday” needs an exact date.';
    return request.description;
  }

  function appendAttentionItem(list, item) {
    const row = document.createElement('li');
    row.className = `attention-row${item.status === 'Needs clarification' || item.status === 'On hold' ? ' attention-needed' : ''}`;
    const copy = document.createElement('div');
    copy.className = 'attention-copy';
    const titleRow = document.createElement('div');
    titleRow.className = 'attention-title';
    appendText(titleRow, 'h3', '', item.title || 'Untitled client request');
    const statusClass = item.status === 'Needs clarification' || item.status === 'On hold'
      ? 'status-warning'
      : item.status === 'Ready for capacity check' ? 'status-ready' : '';
    appendText(titleRow, 'span', `status ${statusClass || 'status-muted'}`, item.status);
    copy.append(titleRow);
    if (item.demo) appendText(copy, 'span', 'demo-request-label', 'Demo request.');
    appendText(copy, 'p', 'attention-reason', item.reason);
    row.append(copy);
    const action = appendText(row, 'a', 'home-review-link', 'Review request');
    action.href = '#request-review';
    action.dataset.requestId = item.requestId;
    action.setAttribute('aria-label', `Review request: ${item.title || 'Untitled client request'}`);
    action.addEventListener('click', (event) => {
      event.preventDefault();
      if (item.scenarioId) window.TeamFitApp.openDemoScenario(item.scenarioId);
      else window.location.hash = '#request-review';
    });
    list.append(row);
  }

  function renderAttention({ requestId, title, status, blockers, recordedDecision }) {
    const list = document.querySelector('#attention-list');
    const count = document.querySelector('#attention-count');
    const empty = document.querySelector('#attention-empty');
    const primary = {
      requestId: 'spring-launch-graphics',
      scenarioId: 'missing',
      title: 'Spring launch graphics',
      status: 'Needs clarification',
      reason: 'Client deadline still unconfirmed.'
    };
    const queue = [primary, ...demoRequestDefinitions.map((definition) => ({
      ...definition,
      demo: true,
      reason: demoRequestSummary(definition)
    }))];
    const currentIndex = queue.findIndex((item) => item.requestId === requestId);
    if (currentIndex >= 0) {
      const current = queue[currentIndex];
      if (current.requestId === 'spring-launch-graphics' || recordedDecision) {
        current.title = title || current.title;
        current.status = recordedDecision?.type === 'hold' ? 'On hold' : status;
        current.reason = attentionReason(blockers, status, recordedDecision);
      }
      if (recordedDecision?.type === 'candidate') queue.splice(currentIndex, 1);
    }
    list.replaceChildren();
    if (!queue.length) {
      list.hidden = true;
      count.textContent = 'No open requests';
      const sidebarCount = document.querySelector('#sidebar-attention-count');
      if (sidebarCount) { sidebarCount.textContent = '0'; sidebarCount.setAttribute('aria-label', 'No requests needing attention'); }
      empty.textContent = 'No other requests need your attention. This candidate selection is not an assignment or client commitment.';
      empty.hidden = false;
      return;
    }

    list.hidden = false;
    empty.hidden = true;
    count.textContent = `${queue.length} requests`;
    const sidebarCount = document.querySelector('#sidebar-attention-count');
    if (sidebarCount) { sidebarCount.textContent = String(queue.length); sidebarCount.setAttribute('aria-label', `${queue.length} requests needing attention`); }
    queue.forEach((item) => appendAttentionItem(list, item));
  }

  function reviewTargetFromHash() {
    const hash = window.location.hash;
    if (hash === '#request-review') return review;
    if (!hash || hash === '#home') return null;
    const target = document.getElementById(hash.slice(1));
    return target && review.contains(target) ? target : null;
  }

  function setView(moveFocus = false) {
    const target = reviewTargetFromHash();
    const showingReview = Boolean(target);
    const showSignIn = !window.location.hash && sessionStorage.getItem(demoSessionKey) !== 'true';
    const disclosure = target?.closest('details');
    if (disclosure) disclosure.open = true;
    document.body.classList.toggle('home-view', !showingReview && !showSignIn);
    document.body.classList.toggle('sign-in-active', showSignIn);
    signIn.hidden = !showSignIn;
    sidebar.hidden = showSignIn;
    compactNav.hidden = showSignIn;
    home.hidden = showingReview || showSignIn;
    review.hidden = !showingReview || showSignIn;
    homeLink.hidden = !showingReview;
    skipLink.href = showingReview ? '#request-review' : '#home';
    skipLink.textContent = showingReview ? 'Skip to request review' : 'Skip to Home';
    document.title = `TeamFit | ${showSignIn ? 'Welcome' : showingReview ? 'Request review' : 'Requests to review'}`;
    if (!showingReview && !showSignIn) renderHomeView();
    if (showingReview || showSignIn) {
      document.querySelectorAll('.sidebar-link').forEach((link) => link.classList.remove('is-current'));
    }

    if (showingReview && target && target !== review) {
      requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
      return;
    }
    if (moveFocus) {
      const focusTarget = showingReview ? review : home;
      requestAnimationFrame(() => {
        focusTarget.focus({ preventScroll: true });
        window.scrollTo(0, 0);
      });
    }
  }

  window.TeamFitHome = { renderAttention };
  window.addEventListener('hashchange', () => setView(true));
  renderGreeting();
  renderTodayDate();
  renderSampleActivity();
  renderSlackDemoMessage();
  slackLoadButton.addEventListener('click', loadSlackMessages);
  demoSignIn.addEventListener('click', () => {
    sessionStorage.setItem(demoSessionKey, 'true');
    window.location.hash = '#home';
  });
  setView(Boolean(window.location.hash));
})();
