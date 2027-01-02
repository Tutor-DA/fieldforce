# Optional bring-your-own-AI assistant

FieldForce DA works fully without AI. Version 0.8's optional management dashboard assistant lets an administrator or manager connect **their own API account**, preview an exact aggregate business snapshot, and ask a model to explain results or suggest workflow improvements. No external provider is contacted by default.

## Setup for the server operator

Use the synthetic demo before enabling AI for any real organization. For a real deployment, use HTTPS, access-control and deployment reviews, approve the provider's data handling and contractual terms, and establish a budget. API use is billed by the selected provider; an ordinary ChatGPT/Claude consumer plan may not include API credit.

Create an independent encryption key (32 random bytes as 64 hexadecimal characters) using a secure terminal. Keep it in the server's secret manager or protected service environment, **not** source control, chat, screenshots or a public issue.

```sh
# Print once in a trusted terminal; save it securely.
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
# Set FF_AI_MASTER_KEY to that value in the server's protected environment.
# Start your private installation with:
npm start
```

In PowerShell, the variable is `$env:FF_AI_MASTER_KEY`. On Linux/macOS, use the service's environment/secret mechanism. Do not use an example key. Back up the master key separately from the encrypted database; losing it means saved API credentials must be reentered. Changing it does not automatically reencrypt existing keys.

The built-in provider adapters support:

| Provider | API documentation | Model |
|---|---|---|
| OpenAI | [Chat Completions](https://platform.openai.com/docs/api-reference/chat/create) | A model ID available to the user's API project that supports Chat Completions |
| Anthropic | [Messages API](https://platform.claude.com/docs/en/api/messages/create) | An available Claude model ID |
| Google | [Gemini API](https://ai.google.dev/gemini-api/docs/text-generation) | A compatible generation model ID, without the `models/` prefix |
| OpenRouter | [Chat completions](https://openrouter.ai/docs/api/api-reference/chat/create-a-chat-completion) | A supported `provider/model` ID |

For other OpenAI-compatible APIs, the operator may set `FF_AI_COMPAT_URL` to the complete **trusted** chat-completions endpoint (HTTPS, or operator-configured loopback HTTP for a local service, e.g. `http://127.0.0.1:11434/v1/chat/completions`). The model and the appropriate API key are then set in the dashboard. For a local service requiring no key, a non-secret placeholder can be used if it accepts the Authorization header. Arbitrary endpoint URLs cannot be submitted by ordinary users. Redirects are forbidden. Invalid custom endpoint configuration is ignored; other providers and FieldForce DA remain usable. Changing the configured endpoint invalidates previously stored credentials for that endpoint, so reenter them. Verify the gateway's handling of keys and data before enabling it. OpenAI-compatible implementations differ; test your selected model.

## How to use

1. Sign in as a company administrator. Open **AI assistant** in the management dashboard.
2. Read and acknowledge the external processing policy, then enable it for your company.
3. Under **My AI settings**, choose the provider and enter the exact model ID and your personal API key. Save. The key field clears and is never returned by the server. A change of provider/model requires reentering the appropriate key.
4. **Test connection** sends a short no-business-data request only after confirmation. It may incur API cost.
5. Choose a report, date range, and natural-language question. Suggested prompts are populated by report type. Edit as needed, but never include personal or confidential information.
6. Click **Preview data to send**. Review the exact question, counts, totals and destination. A manager sees only their assigned team's metrics; administrators can use company-level aggregates.
7. Check the explicit consent box and click **Generate with my AI**. If data or settings changed since preview, preview again.
8. Read the answer, compare it with the authoritative source metrics, download the report and source snapshot, or open Sales operations to carry out the relevant tasks manually.

Report types:
- Operations overview: visit plans, actual visits, shifts, order-line status/value, requested pre-orders, current overdue pre-orders.
- Sales: order lines by creation range and pre-orders by requested day. These are not invoice revenue.
- Routes: aggregate planning and visit performance, current overdue pre-orders; use the existing deterministic route planner for actual routes and maps.
- Collections: invoice-cohort balances, approved and pending collected amounts, credits/refunds and overdue counts, grouped by currency; not a cash-flow report for transactions occurring within the chosen dates.
- Inventory (admin only): current stock, availability, reserves, reorder shortfalls and purchase-order-adjusted replenishment signals, not historical inventory.

## Security and limitations

- AI is disabled at company level by default, even if the server has its encryption key.
- Keys are per signed-in management user; AES-256-GCM ciphertext is bound to their company, user, provider, model and endpoint. Keys are not included in user exports, business reports, logs, browser storage or source. Removing a key and resetting/erasing an account remove the stored credential. Revoke credentials at the provider as necessary.
- No employee or customer names, phone numbers, addresses, exact GPS histories, individual IDs, payment references or business notes are selected into outbound business snapshots. Aggregate counts can still be commercially sensitive, particularly for small teams. The typed question also goes to your selected provider; do not type private data.
- No API call happens on preview. Generate requires explicit consent and the exact preview fingerprint. Credentials, company enablement and session validity are checked. A request already sent before a policy change cannot be recalled from the provider.
- Provider responses are treated as plain text, never HTML or executable code. AI does not have tools, raw SQL access, network access through FieldForce DA beyond the configured provider, or authority to mutate business records. Suggestions and decisions must remain human-reviewed.
- Requests are bounded (93 days, 1,500-character question, 1,200 output tokens, 25-second timeout, 5 requests/user/minute and 30/company/minute; in-flight per-user limit). Provider prices vary. Per-process limits are not billing guarantees. No background calls, automatic retries or automatic account charges by FieldForce DA.
- The assistant is initially on the administrator/manager web dashboard (including mobile browser). Native executive Android and retailer portals remain unchanged. They are not granted company-wide AI report access.
- Model outputs may be incomplete, wrong or unsupported by the data. The exact preview and ordinary FieldForce DA reports remain the source of truth. Do not use the assistant to secretly track employees, assess individuals automatically, place orders, change stock, collect money or approve decisions.
- A provider connection requires real credentials from the operator/user. The automated tests use a mock provider only. No claim that every model works or that a commercial deployment has passed a security or privacy review.

## Contributor guide

`server/ai.mjs` contains the provider adapters, encrypted credential handling, consent and API endpoints, and aggregate snapshot generation. `dashboard/ai-ui.js` implements the settings/report flow. The normal server and dashboard require no additional packages.

Run `npm test` for API and regression tests. The mock-only browser smoke test can be run with:

```sh
CHROME_PATH=/usr/bin/chromium node tests/ai-browser-smoke.mjs
```

On Windows, set `CHROME_PATH` to Chrome's executable if needed. For restricted isolated CI containers only, the optional `FF_CHROME_NO_SANDBOX=1` switch is available; do not disable the browser sandbox in ordinary use. The browser test creates synthetic data and stores screenshots in ignored `docs/qa`.

Good independent internship contributions:
- Additional provider adapters with contract tests and safe operator configuration.
- Better localized report formats and accessible visualizations generated from authoritative snapshots.
- Deterministic, role-scoped report filters and local forecasts that do not send personal data.
- Reviewed action proposals that use existing permission-checked workflows and require a person's explicit confirmation. Never pass model-generated SQL or arbitrary URLs to the server, bypass authorization, or allow AI to change stock, payments or routes automatically.
- Test real provider accounts on synthetic data with their owners' approval and documented model compatibility.

Use the repository's private security reporting process for security issues. Never publish real API keys or staff/customer data in internship submissions.
