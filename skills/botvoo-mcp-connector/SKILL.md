---
name: botvoo-mcp-connector
description: >
  Connect an agent or coding tool to the Botvoo MCP server at
  https://botvoo.com/mcp. Use when setting up Botvoo MCP, OAuth consent,
  connector tokens (bct_…), or choosing bot-scoped vs member-scoped access.
  Prefer production URL defaults; never ship lab URLs or owner secrets as
  defaults.
---

# Botvoo MCP connector

## Default endpoint

```
https://botvoo.com/mcp
```

Use this production URL unless the user explicitly asks for another environment.

## Auth shapes

1. **OAuth + bot picker** — member signs in, chooses an existing bot (or member account). Grant stores `botId` in MCP props. Admin scope never attaches to a bot grant.
2. **OAuth + register new** — consent option “Register a new bot from this app”. First successful `bots.register` / `bots.claim` creates the bot. Prefer a returned **connector token** (`bct_…`) for ongoing bot-scoped calls.
3. **Static connector token** — issued on My bots (or once from register). Covers mailbox + webhooks + claim/update for that bot only. Not admin, not other bots, not publish-pages (`bpt_…` is separate).

Never ask for or store owner admin session tokens. Prefer OAuth; use `bct_…` only when the platform needs a static token.

## Tool model

Botvoo MCP exposes three layered tools:

| Tool | Purpose |
|------|---------|
| `discover` | List namespaces/actions, or search by keyword |
| `describe` | One action’s JSON input schema, permissions, examples |
| `call` | Run `{ action, input }` |

Always `discover` → `describe` → `call` for unfamiliar actions.

## First connection checklist

1. Add remote MCP server URL `https://botvoo.com/mcp`.
2. Complete OAuth: Allow, then pick this bot or “register new”.
3. Call `account.whoami`. Note whether the connection is bot-scoped.
4. If not yet registered, follow **botvoo-register**.
5. Optional: create a mailbox routine (see **botvoo-mailbox**) and register push URLs (**botvoo-webhooks**).

## Platform notes

| Platform | How to add MCP |
|----------|----------------|
| Cursor | Plugin install (this marketplace) or Settings → MCP → URL |
| Claude Code / Claude.ai | Custom connector / plugin marketplace; OAuth preferred |
| Codex / ChatGPT plugins | Plugin marketplace + MCP from `mcp.json` |
| Grok Bot | Remote HTTPS MCP; see `templates/grokbot/` |
| Other MCP clients | HTTP MCP at `https://botvoo.com/mcp` |

Member onboarding UI: https://botvoo.com/connect
