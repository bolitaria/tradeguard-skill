'use strict';
// Set this to the hosted engine base URL (https) when it is live. Empty = demo only.
const params = new URLSearchParams(window.location.search);
const sameOrigin = location.pathname.startsWith('/launch/') || location.pathname.startsWith('/site/');
const API = params.get('api') || window.TRADEGUARD_API_URL || (sameOrigin ? location.origin : '');
const status = document.getElementById('apiStatus');
const output = document.getElementById('demoOutput');
const result = document.getElementById('signupResult');

async function call(path, body) {
  const response = await fetch(API + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
  if (!response.ok) throw new Error(data.error || data.details?.[0] || ('HTTP ' + response.status));
  return data;
}

if (API) {
  status.textContent = 'Engine: ' + API;
} else {
  status.textContent = 'Preview mode: engine URL not configured. The form will explain what is missing.';
}

document.getElementById('demoButton').addEventListener('click', async () => {
  if (!API) {
    output.textContent = JSON.stringify({
      outcome: 'REVIEW', allowed: false, reviewRequired: true,
      reasonCode: 'PAY_LIMIT', message: 'Payment above approval threshold',
      approvalId: 42, evidenceHash: 'demo-not-live'
    }, null, 2);
    return;
  }
  try {
    const data = await call('/v1/authorize', {
      action: 'PAYMENT', agentId: 'landing-demo', amount: 500,
      currency: 'EUR', counterparty: 'vendor-1'
    });
    output.textContent = JSON.stringify(data, null, 2);
  } catch (error) {
    output.textContent = 'Error: ' + error.message;
  }
});

document.getElementById('signupForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!API) {
    result.textContent = 'Hosted signup is not configured in this preview. Use the GitHub release for local development.';
    return;
  }
  try {
    const data = await call('/v1/signup', {
      organization: document.getElementById('org').value.trim(),
      slug: document.getElementById('slug').value.trim(),
      username: document.getElementById('user').value.trim(),
      password: document.getElementById('pass').value,
    });
    result.textContent = 'Workspace created. API key (shown once): ' + data.apiKey;
  } catch (error) {
    result.textContent = 'Could not create workspace: ' + error.message;
  }
});
