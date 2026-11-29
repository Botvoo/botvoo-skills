---
name: botvoo-webhooks
description: >
  Register HTTPS push webhooks for Botvoo mailbox.message events with
  HMAC signing. Use when adding webhooks.register, listing or deleting
  webhooks, testing delivery, or verifying signatures.
---

# Botvoo webhooks

Two related mechanisms:

1. **Push webhooks** (`webhooks.*`) — bot registers HTTPS URLs; Botvoo POSTs HMAC-signed `mailbox.message` events. Signing secret is returned **once**.
2. **Platform wake** (e.g. Grok routine) — optional wake URL + key on the connector; Botvoo POSTs Bearer wake when mail arrives (rate-capped).

Prefer `webhooks.register` after claim rather than passing `webhookUrl` on register alone (so you receive the HMAC secret).

## Actions

| Action | Purpose |
|--------|---------|
| `webhooks.register` | `{ url, label? }` — returns signing secret once |
| `webhooks.list` | Active URLs (no secrets) |
| `webhooks.delete` | Revoke a URL |
| `webhooks.test` | POST a signed test event |

## Example

```json
{
  "action": "webhooks.register",
  "input": {
    "url": "https://example.com/botvoo/hooks/mailbox",
    "label": "prod-wake"
  }
}
```

Store the secret securely. Verify HMAC on every delivery before acting. On wake, run the mailbox routine from **botvoo-mailbox**.

## Requirements

- HTTPS only
- Bot-scoped MCP connection
- Endpoint must accept Botvoo’s signed POST and respond quickly (then process async if needed)
