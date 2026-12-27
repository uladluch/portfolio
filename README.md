# luch.dev and design.luch.dev

Both sites are Cloudflare Workers. Nothing publishes on a push.

| Site | Source | Publish |
| --- | --- | --- |
| luch.dev | the files at the repository root and `assets/` | `npm run deploy` here (`npm run build:site`, then `npx wrangler deploy`) |
| www.luch.dev | `www/`, a redirect to luch.dev | `npx wrangler deploy` in `www/` |
| design.luch.dev | `design/concept/` | see its README |

`npx wrangler rollback` in the same folder returns to the previous deployment.

`tools/assetlinks.json` is served as `/.well-known/assetlinks.json`: the Android
app dev.luch.antigravity verifies its links by it, and the build fails if it changes.
