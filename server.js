// Local TeamFit server. API keys stay in this process and are never served as static files.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { MODEL, MAX_REQUEST_CHARS, createPayload, responseText, validateDraft } = require('./lib/interpretation');
const publicFolder = path.join(__dirname, 'dist');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const SLACK_HISTORY_FETCH_LIMIT = 100;
const SLACK_DISPLAY_LIMIT = 10;
const TEAMFIT_TAG = '#TeamFit';
const TEAMFIT_TAG_PATTERN = /(?<![\p{L}\p{N}_-])#teamfit(?![\p{L}\p{N}_-])/iu;
const TEAMFIT_TAG_GLOBAL_PATTERN = /(?<![\p{L}\p{N}_-])#teamfit(?![\p{L}\p{N}_-])/giu;
// Slack adds `subtype` for events such as joins and channel renames. Keep only
// message subtypes that still represent a person-authored post.
const HUMAN_MESSAGE_SUBTYPES = new Set(['', 'file_share', 'me_message', 'thread_broadcast']);

function sendJson(response, status, body) { response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); response.end(JSON.stringify(body)); }
class SlackRequestError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
async function slackApiRequest(fetchImpl, token, endpoint, params) {
  const url = new URL(endpoint, 'https://slack.com/api/');
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const apiResponse = await fetchImpl(url, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal });
    if (apiResponse.status === 429) throw new SlackRequestError(503, 'Slack rate limit reached. Try again shortly.');
    if (!apiResponse.ok) throw new SlackRequestError(502, 'Slack API request failed.');
    let data;
    try { data = await apiResponse.json(); } catch { throw new SlackRequestError(502, 'Slack returned an invalid response.'); }
    if (!data || data.ok !== true) {
      if (data?.error === 'missing_scope') throw new SlackRequestError(403, 'The Slack app is missing channel read permissions.');
      if (data?.error === 'invalid_auth' || data?.error === 'not_authed') throw new SlackRequestError(503, 'The Slack bot token was rejected. Check the server configuration.');
      if (data?.error === 'not_in_channel' || data?.error === 'channel_not_found') throw new SlackRequestError(403, 'The bot cannot read this channel. Invite it to the channel and check its history permissions.');
      throw new SlackRequestError(502, 'Slack did not return the requested data. Check the app permissions.');
    }
    return data;
  } catch (error) {
    if (error instanceof SlackRequestError) throw error;
    if (error.name === 'AbortError') throw new SlackRequestError(504, 'Slack request timed out. Try again.');
    throw new SlackRequestError(502, 'Slack is unavailable. Check the server connection and try again.');
  } finally {
    clearTimeout(timeout);
  }
}
function isEligibleSlackRequest(message) {
  if (!message || typeof message.text !== 'string' || !message.text.trim() || typeof message.ts !== 'string') return false;
  if (typeof message.user !== 'string' || !message.user.trim()) return false;
  if (message.type && message.type !== 'message') return false;
  if (message.bot_id || message.bot_profile || message.subtype === 'bot_message') return false;
  if (!HUMAN_MESSAGE_SUBTYPES.has(message.subtype || '')) return false;
  return TEAMFIT_TAG_PATTERN.test(message.text);
}
function requestTextWithoutRoutingTag(text) {
  return text.replace(TEAMFIT_TAG_GLOBAL_PATTERN, '').replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}
async function getSlackMessages(fetchImpl) {
  const token = (process.env.SLACK_BOT_TOKEN || '').trim();
  const configuredChannel = (process.env.SLACK_REQUEST_CHANNEL || '').trim();
  if (!token || !configuredChannel) throw new SlackRequestError(503, 'Slack is not configured. Set SLACK_BOT_TOKEN and SLACK_REQUEST_CHANNEL on the server.');
  const channelName = configuredChannel.replace(/^#/, '').toLowerCase();
  if (!/^[a-z0-9._-]{1,80}$/.test(channelName)) throw new SlackRequestError(500, 'SLACK_REQUEST_CHANNEL must be a public Slack channel name, such as spring-launch.');
  const channelList = await slackApiRequest(fetchImpl, token, 'conversations.list', { types: 'public_channel', limit: '1000', exclude_archived: 'true' });
  const channel = Array.isArray(channelList.channels) ? channelList.channels.find((item) => item.name === channelName) : null;
  if (!channel) throw new SlackRequestError(404, `Public Slack channel #${channelName} was not found or is not visible to the bot.`);
  const history = await slackApiRequest(fetchImpl, token, 'conversations.history', { channel: channel.id, limit: String(SLACK_HISTORY_FETCH_LIMIT) });
  const messages = (Array.isArray(history.messages) ? history.messages : [])
    .filter(isEligibleSlackRequest)
    .slice(0, SLACK_DISPLAY_LIMIT)
    .map((message) => {
      const timestamp = Number(message.ts);
      const date = Number.isFinite(timestamp) ? new Date(timestamp * 1000) : null;
      return {
        ts: message.ts,
        text: message.text,
        requestText: requestTextWithoutRoutingTag(message.text),
        routingTag: TEAMFIT_TAG,
        userId: typeof message.user === 'string' ? message.user : '',
        sentAt: date && Number.isFinite(date.getTime()) ? date.toISOString() : ''
      };
    });
  return { channel: `#${channel.name}`, messages };
}
function handleSlackMessages(response, fetchImpl) {
  getSlackMessages(fetchImpl)
    .then((body) => sendJson(response, 200, body))
    .catch((error) => {
      const knownError = error instanceof SlackRequestError;
      sendJson(response, knownError ? error.status : 500, {
        error: knownError ? error.message : 'Slack message retrieval failed on the server.'
      });
    });
}
function readJson(request) {
  return new Promise((resolve, reject) => {
    let body = '';
    request.setEncoding('utf8');
    request.on('data', (chunk) => { body += chunk; if (body.length > MAX_REQUEST_CHARS + 1000) request.destroy(); });
    request.on('end', () => { try { resolve(JSON.parse(body)); } catch { reject(new Error('invalid_json')); } });
    request.on('error', () => reject(new Error('read_error')));
  });
}
async function interpret(request, response, fetchImpl) {
  if (!process.env.OPENAI_API_KEY) return sendJson(response, 503, { error: 'AI interpretation is not configured for this deployment.' });
  let input;
  try { input = await readJson(request); } catch { return sendJson(response, 400, { error: 'Provide valid request text.' }); }
  const requestText = typeof input.requestText === 'string' ? input.requestText.trim() : '';
  if (requestText.length < 10 || requestText.length > MAX_REQUEST_CHARS) return sendJson(response, 400, { error: `Request text must be 10–${MAX_REQUEST_CHARS} characters.` });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  let apiResponse;
  try {
    apiResponse = await fetchImpl('https://api.openai.com/v1/responses', { method: 'POST', signal: controller.signal, headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(createPayload(requestText)) });
  } catch (error) {
    clearTimeout(timeout);
    return sendJson(response, error.name === 'AbortError' ? 504 : 502, { error: error.name === 'AbortError' ? 'Interpretation timed out. Try again.' : 'Interpretation service is unavailable. Try again.' });
  }
  clearTimeout(timeout);
  let apiData;
  try { apiData = await apiResponse.json(); } catch { return sendJson(response, 502, { error: 'Interpretation returned an invalid response.' }); }
  if (!apiResponse.ok) return sendJson(response, 502, { error: 'Interpretation service rejected the request. Try again later.' });
  if (apiData.status !== 'completed') return sendJson(response, 422, { error: apiData.status === 'incomplete' ? 'Interpretation was incomplete. Try again with a shorter request.' : 'Interpretation could not complete safely.' });
  const text = responseText(apiData);
  if (!text) return sendJson(response, 422, { error: 'Interpretation was refused or returned no usable draft.' });
  try { return sendJson(response, 200, { model: apiData.model || MODEL, draft: validateDraft(JSON.parse(text), requestText) }); }
  catch { return sendJson(response, 422, { error: 'Interpretation returned an invalid draft. Nothing was applied.' }); }
}
function serveStatic(request, response) {
  if (request.method !== 'GET' && request.method !== 'HEAD') { response.writeHead(405); response.end('Method not allowed'); return; }
  const requestPath = request.url === '/' ? 'index.html' : request.url.replace(/^\//, '');
  let safePath;
  try { safePath = decodeURIComponent(requestPath); } catch { response.writeHead(400); response.end('Invalid path'); return; }
  const filePath = path.resolve(publicFolder, safePath);
  const relativePath = path.relative(publicFolder, filePath);
  const outside = relativePath === '..' || relativePath.startsWith(`..${path.sep}`) || path.isAbsolute(relativePath);
  if (outside || path.basename(filePath).startsWith('.') || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) { response.writeHead(404); response.end('Not found'); return; }
  response.writeHead(200, { 'Content-Type': types[path.extname(filePath)] || 'application/octet-stream' });
  if (request.method === 'HEAD') return response.end();
  fs.createReadStream(filePath).pipe(response);
}
function createServer(fetchImpl = fetch) {
  return http.createServer((request, response) => {
    if (request.method === 'GET' && request.url === '/api/slack/messages') { handleSlackMessages(response, fetchImpl); return; }
    if (request.method === 'POST' && request.url === '/api/interpret-request') { interpret(request, response, fetchImpl); return; }
    serveStatic(request, response);
  });
}
if (require.main === module) createServer().listen(3000, () => console.log('TeamFit is running at http://localhost:3000'));
module.exports = { createServer, handleSlackMessages, interpret };
