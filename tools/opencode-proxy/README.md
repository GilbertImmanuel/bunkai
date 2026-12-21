# OpenCode bridge

Bunkai supports OpenCode Go subscriptions and OpenCode Zen pay-as-you-go accounts. OpenCode
does not allow browser-origin POSTs to its chat-completions endpoints, so the app talks to
this local bridge instead. The bridge holds no API key and makes no Bunkai server call.

## Local app mode (built in)

When you run the app locally:

```bash
bun run dev
# or
bun run build
bun run preview
```

the Vite app server mounts the same bridge on the same origin:

| Local route                         | Forwards to                                                   |
| ----------------------------------- | ------------------------------------------------------------- |
| `/opencode/go/v1/chat/completions`  | `https://opencode.ai/inference/go/openai/v1/chat/completions` |
| `/opencode/zen/v1/chat/completions` | `https://opencode.ai/zen/v1/chat/completions`                 |
| `/opencode/healthz`                 | Local JSON status; never calls upstream                       |

In Settings → AI, select **OpenCode**, choose **Go (subscription)** or **Zen
(pay-as-you-go)**, paste your Console key, and leave **Proxy base URL** empty. The local
route is same-origin, so no CORS or Private Network Access preflight is needed. A blank
proxy is only valid when the page origin is loopback (`localhost`, `127.0.0.1`, or `[::1]`);
other origins must enter a standalone bridge URL. Keyless preview servers
(`bun run build:preview`, `bun run preview:local`) never mount the bridge.

## Standalone bridge (static-hosted app)

A static deployment cannot run the local app server. Start the standalone bridge instead:

```bash
bun run proxy
```

It binds only to `http://127.0.0.1:8787` and refuses any other host. In Settings → AI, set
**Proxy base URL** to `http://127.0.0.1:8787/go/v1` or
`http://127.0.0.1:8787/zen/v1`, matching the selected plan.

```bash
curl http://127.0.0.1:8787/healthz
```

```json
{
  "ok": true,
  "version": "0.2.0",
  "clientVersion": "0.2.0",
  "plans": ["go", "zen"]
}
```

### Allowed origins

Browser requests from loopback origins (`http://localhost:*`, `http://127.0.0.1:*`,
`http://[::1]:*`) are allowed by default. To allow another app origin, pass a comma-separated
list of exact origins:

```bash
BUNKAI_ALLOWED_ORIGINS=https://app.example bun run proxy
```

Disallowed `Origin` headers receive `403` without an `Access-Control-Allow-Origin` header.
Requests without an `Origin` header (for example `curl`) are allowed.

## Endpoints and methods

| Method    | Standalone path                | Local path                               |
| --------- | ------------------------------ | ---------------------------------------- |
| `POST`    | `/go/v1/chat/completions`      | `/opencode/go/v1/chat/completions`       |
| `POST`    | `/zen/v1/chat/completions`     | `/opencode/zen/v1/chat/completions`      |
| `GET`     | `/healthz`                     | `/opencode/healthz`                      |
| `OPTIONS` | Any allowed route (standalone) | Rejected; same-origin needs no preflight |

There is no `/v1/models` route and no generic URL relay. Unknown paths return `404`; other
methods return `405`. An allowed-origin `OPTIONS` preflight on the standalone bridge is
answered with `204` before route matching. Only `application/json` request bodies are
accepted.

## Conformance list

- **Fixed upstreams:** Go and Zen paths are constants; no request field, query string, or
  header can change the destination host or path.
- **Request checks:** bodies are capped at 256 KiB, must be JSON, and must include a
  non-empty `model` string and a non-empty `messages` array.
- **Headers sent upstream:** `content-type: application/json`, `user-agent:
Bunkai/<clientVersion> (opencode-bridge)`, `x-opencode-client: bunkai`, a stable
  `x-opencode-session`, and the incoming `Authorization` value verbatim. Arbitrary request
  headers are not forwarded.
- **Session routing:** `x-opencode-session` is `ses_` plus SHA-256 of the model and system
  prompt, matching the local `opencode-go-proxy` convention. It never contains the key.
- **Responses:** status and content type pass through; bodies are capped at 256 KiB and
  buffered within that limit; `cache-control: no-store` is set.
- **Upstream errors:** upstream error bodies are discarded and replaced with
  `{"error":{"code":"upstream-http-error"}}` at the upstream status. Upstream network
  failures return `502 {"error":{"code":"upstream-unreachable"}}`. Response overflow returns
  `502 {"error":{"code":"response-too-large"}}`. There is no network retry loop. The app
  maps an upstream 404/405 using the bridge marker, and maps `response-too-large` to a
  format error instead of offline copy.
- **Cancellation:** closing the client request aborts the upstream fetch.
- **Client headers:** the app sends `X-Bunkai-Client-Version` and a fresh
  `X-Bunkai-Request-Id` per attempt on OpenCode requests. OpenCode error copy prints
  `Reference: <id>` and diagnostics store the same id so a failure can be matched to one
  bridge log line. A custom proxy must allow `Authorization`, `Content-Type`,
  `X-Bunkai-Client-Version`, and `X-Bunkai-Request-Id` in its CORS preflight.
- **Bridge markers:** shared-handler and local-guard responses carry `X-Bunkai-Bridge: 1`;
  JSON errors also carry `X-Bunkai-Bridge-Error: <code>`. The app uses these to distinguish
  a missing local route from an upstream 404/405, a guard rejection, a bad bridge path
  (`not-found`), or a bridge-specific failure such as `response-too-large`.
- **Plan alignment:** blank proxy fields resolve to the built-in Go/Zen route from the
  selected plan only on loopback page origins. Custom URLs are canonicalized first; a
  `/go/v1` or `/zen/v1` lane segment in the resolved path is aligned to the selected plan
  when saved or requested. Only HTTP on `127.0.0.1`/`localhost` or same-origin proxy URLs
  are accepted; arbitrary HTTPS/IPv6-literal custom proxies are rejected by validation.
- **Standalone CORS/PNA:** `OPTIONS` from an allowed origin returns `204` with
  `Access-Control-Allow-Origin`, `Access-Control-Allow-Methods: GET, POST, OPTIONS`,
  `Access-Control-Allow-Headers` including `Authorization`, `Content-Type`,
  `X-Bunkai-Client-Version`, and `X-Bunkai-Request-Id`,
  `Access-Control-Expose-Headers: X-Bunkai-Bridge, X-Bunkai-Bridge-Error`,
  `Access-Control-Max-Age: 600`, and `Access-Control-Allow-Private-Network: true`. Actual
  responses include `Access-Control-Allow-Origin` for allowed origins and `Vary: Origin`.
- **Local route guards:** the built-in `/opencode` routes accept only loopback clients,
  loopback `Host` values, and same-origin `Origin` values when present. Guard rejections
  are marked with `X-Bunkai-Bridge` and `X-Bunkai-Bridge-Error` (`forbidden-host`,
  `forbidden-origin`, `bridge-error`).
- **Logging:** one line per handled request, including guard rejections and malformed
  request targets (`invalid-url`):
  `[bunkai-bridge] <ISO time> <method> <path> <status> model=<model> request=<id> client=<version>`.
  It never contains the API key, `Authorization`, sentence, prompt, messages, or upstream
  response body. A mismatched `X-Bunkai-Client-Version` adds `clientMismatch=1` without
  rejecting the request.
- **Liveness:** `GET /healthz` returns the proxy version, expected client version, and
  available plans. It does not call upstream.

## Security limits

- Binds to loopback only (`127.0.0.1:8787` standalone, app server port locally). There is
  no option to bind to `0.0.0.0`.
- Upstream hosts and paths are fixed in `core.ts`; the bridge is not a general proxy.
- No API keys are written to disk, and no keys or sentence text are logged.
- The bridge is optional: sample and manual modes work without it, and offline devices get
  a clear upstream error rather than a retry loop.
- Only Bun is required. There are no additional bridge dependencies.
