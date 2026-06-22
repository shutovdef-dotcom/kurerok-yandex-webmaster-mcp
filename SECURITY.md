# Security

## Supported Use

Run this MCP server locally. Do not deploy it as a public HTTP service with a
Yandex OAuth token attached.

## Secrets

- `YANDEX_WEBMASTER_TOKEN` must come from the environment or your local MCP
  secret mechanism.
- Do not commit `.env` files.
- Rotate the token immediately if it is pasted into logs, chat, screenshots, or
  a public repository.

## Mutating Tools

The following tools spend quota or modify Yandex Webmaster state:

- `yandex_add_sitemap`
- `yandex_submit_recrawl_urls`

They require `confirmed: true`.

## Reporting Issues

Open a private advisory or issue in GitHub if you find token leakage,
unintended state changes, or unsafe logging.
