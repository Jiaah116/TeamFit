const assert = require('node:assert/strict');
const test = require('node:test');
const http = require('node:http');
const { createServer } = require('../server.js');

async function callSlackRoute(fetchImpl) {
  const server = createServer(fetchImpl);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  try {
    return await new Promise((resolve, reject) => {
      const request = http.get({ host: '127.0.0.1', port: server.address().port, path: '/api/slack/messages' }, (response) => {
        let body = '';
        response.on('data', (chunk) => { body += chunk; });
        response.on('end', () => resolve({ status: response.statusCode, body: JSON.parse(body) }));
      });
      request.on('error', reject);
    });
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

async function withSlackConfig(token, channel, callback) {
  const previousToken = process.env.SLACK_BOT_TOKEN;
  const previousChannel = process.env.SLACK_REQUEST_CHANNEL;
  if (token === null) delete process.env.SLACK_BOT_TOKEN;
  else process.env.SLACK_BOT_TOKEN = token;
  if (channel === null) delete process.env.SLACK_REQUEST_CHANNEL;
  else process.env.SLACK_REQUEST_CHANNEL = channel;
  try {
    await callback();
  } finally {
    if (previousToken === undefined) delete process.env.SLACK_BOT_TOKEN;
    else process.env.SLACK_BOT_TOKEN = previousToken;
    if (previousChannel === undefined) delete process.env.SLACK_REQUEST_CHANNEL;
    else process.env.SLACK_REQUEST_CHANNEL = previousChannel;
  }
}

function slackResponse(data, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => data };
}

test('Slack route reports missing configuration without making an upstream call', async () => {
  await withSlackConfig(null, null, async () => {
    let calls = 0;
    const result = await callSlackRoute(async () => { calls += 1; throw new Error('Unexpected Slack request'); });
    assert.equal(result.status, 503);
    assert.match(result.body.error, /Set SLACK_BOT_TOKEN and SLACK_REQUEST_CHANNEL/);
    assert.equal(calls, 0);
  });
});

test('Slack route returns only tagged human requests from the configured public channel and never returns its token', async () => {
  const token = 'xoxb-test-token';
  await withSlackConfig(token, '#spring-launch', async () => {
    const calls = [];
    const fetchImpl = async (input, options) => {
      const url = new URL(input);
      calls.push({ url, options });
      if (url.pathname.endsWith('/conversations.list')) {
        return slackResponse({ ok: true, channels: [{ id: 'C123', name: 'spring-launch' }] });
      }
      if (url.pathname.endsWith('/conversations.history')) {
        return slackResponse({ ok: true, messages: [
          { ts: '1796158800.000100', user: 'U123', text: 'Please review the spring launch request. #TeamFit', edited: { user: 'U123', ts: '1796158801.000100' } },
          { ts: '1796158790.000100', user: 'U124', text: 'Untagged chat should not appear.' },
          { ts: '1796158780.000100', user: 'U125', text: '#TeamFitTest should not appear.' },
          { ts: '1796158770.000100', user: 'U126', text: '#teamfit-test should not appear.' },
          { ts: '1796158760.000100', user: 'U127', text: '#teamfit should appear.' },
          { ts: '1796158750.000100', user: 'USYSTEM', subtype: 'channel_join', text: 'joined #TeamFit' },
          { ts: '1796158740.000100', user: 'UBOT', subtype: 'bot_message', bot_id: 'B123', text: '#TeamFit automated update' }
        ] });
      }
      throw new Error(`Unexpected Slack endpoint: ${url.pathname}`);
    };
    const result = await callSlackRoute(fetchImpl);
    assert.equal(result.status, 200);
    assert.equal(result.body.channel, '#spring-launch');
    assert.equal(result.body.messages.length, 2);
    assert.equal(result.body.messages[0].text, 'Please review the spring launch request. #TeamFit');
    assert.equal(result.body.messages[0].requestText, 'Please review the spring launch request.');
    assert.equal(result.body.messages[0].routingTag, '#TeamFit');
    assert.equal(result.body.messages[0].userId, 'U123');
    assert.equal(calls.length, 2);
    assert.equal(calls[0].options.headers.Authorization, `Bearer ${token}`);
    assert.equal(calls[1].url.searchParams.get('channel'), 'C123');
    assert.equal(calls[1].url.searchParams.get('limit'), '100');
    assert.equal(JSON.stringify(result.body).includes(token), false);
  });
});

test('Slack route applies its display limit after tag filtering', async () => {
  const token = 'xoxb-test-token';
  await withSlackConfig(token, 'spring-launch', async () => {
    const tagged = Array.from({ length: 11 }, (_, index) => ({
      ts: `1796158${String(90 - index).padStart(2, '0')}.000100`,
      user: `U${index}`,
      text: `Tagged request ${index + 1} #TeamFit`
    }));
    const result = await callSlackRoute(async (input) => {
      const url = new URL(input);
      if (url.pathname.endsWith('/conversations.list')) return slackResponse({ ok: true, channels: [{ id: 'C123', name: 'spring-launch' }] });
      if (url.pathname.endsWith('/conversations.history')) return slackResponse({ ok: true, messages: [
        { ts: '179615899.000100', user: 'UCHAT', text: 'Newest untagged chat.' },
        ...tagged
      ] });
      throw new Error(`Unexpected Slack endpoint: ${url.pathname}`);
    });
    assert.equal(result.status, 200);
    assert.equal(result.body.messages.length, 10);
    assert.equal(result.body.messages[0].text, 'Tagged request 1 #TeamFit');
    assert.equal(result.body.messages.at(-1).text, 'Tagged request 10 #TeamFit');
  });
});

test('Slack endpoint returns only a tagged human request, never an untagged chat or join event', async () => {
  await withSlackConfig('xoxb-test-token', 'teamfit-test', async () => {
    const result = await callSlackRoute(async (input) => {
      const url = new URL(input);
      if (url.pathname.endsWith('/conversations.list')) return slackResponse({ ok: true, channels: [{ id: 'C123', name: 'teamfit-test' }] });
      if (url.pathname.endsWith('/conversations.history')) return slackResponse({ ok: true, messages: [
        { ts: '1796158800.000100', user: 'U123', text: 'Spring launch graphics request #TeamFit' },
        { ts: '1796158700.000100', user: 'U124', text: 'Are you available now?' },
        { ts: '1796158600.000100', user: 'U125', subtype: 'channel_join', text: '<@U125> has joined the channel #TeamFit' },
        { ts: '1796158500.000100', user: 'U126', subtype: 'channel_name', text: 'renamed the channel to #teamfit-test' },
        { ts: '1796158400.000100', user: 'U127', text: 'Please ask @TeamFit for help.' }
      ] });
      throw new Error(`Unexpected Slack endpoint: ${url.pathname}`);
    });
    assert.equal(result.status, 200);
    assert.equal(result.body.messages.length, 1);
    assert.equal(result.body.messages[0].text, 'Spring launch graphics request #TeamFit');
    assert.equal(result.body.messages[0].requestText, 'Spring launch graphics request');
  });
});

test('Slack permission failures are explicit and sanitized', async () => {
  const token = 'xoxb-test-token';
  await withSlackConfig(token, 'spring-launch', async () => {
    const result = await callSlackRoute(async () => slackResponse({ ok: false, error: 'missing_scope' }));
    assert.equal(result.status, 403);
    assert.match(result.body.error, /missing channel read permissions/);
    assert.equal(JSON.stringify(result.body).includes(token), false);
  });
});
