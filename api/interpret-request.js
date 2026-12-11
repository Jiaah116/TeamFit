// Vercel serverless entry point for the existing optional AI interpretation.
const { interpret } = require('../server');

module.exports = (request, response) => {
  if (request.method !== 'POST') {
    response.statusCode = 405;
    response.setHeader('Allow', 'POST');
    response.end('Method not allowed');
    return;
  }
  return interpret(request, response, fetch);
};
