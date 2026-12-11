// Vercel serverless entry point for the existing Slack import logic.
// Credentials remain in Vercel environment variables; the browser never sees them.
const { handleSlackMessages } = require('../../server');

module.exports = (request, response) => {
  if (request.method !== 'GET') {
    response.statusCode = 405;
    response.setHeader('Allow', 'GET');
    response.end('Method not allowed');
    return;
  }
  return handleSlackMessages(response, fetch);
};
