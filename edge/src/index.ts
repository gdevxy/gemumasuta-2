import { isPage } from "../../frontend/src/app/addresses";

// Mirrored by run_worker_first in wrangler.toml, which gets these requests past Cloudflare's asset
// router and into this Worker. index.test.ts locks the two together.
export const BACKEND_PATHS = [
  "/api",
  "/oauth2",
  "/gemumasuta",
  "/mcp",
  "/.well-known/oauth-protected-resource",
  "/.well-known/oauth-authorization-server",
];

interface Env {
  BACKEND_ORIGIN: string;
  ASSETS: { fetch: (request: Request) => Promise<Response> };
}

const isBackendPath = (pathname: string): boolean =>
  BACKEND_PATHS.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

const backendRequest = (request: Request, url: URL, backendOrigin: string): Request =>
  new Request(new URL(url.pathname + url.search, backendOrigin), request);

// A redirect the backend builds against its own host would walk the browser off the public site,
// where it has neither the frontend nor its session cookie. Hosts are compared instead of origins:
// behind Railway's TLS proxy the backend believes it is served over http.
function browserResponse(response: Response, url: URL, backendOrigin: string): Response {
  const location = response.headers.get("Location");

  if (location === null) {
    return response;
  }

  const target = new URL(location, backendOrigin);

  if (target.host !== new URL(backendOrigin).host) {
    return response;
  }

  const rewritten = new Response(response.body, response);
  rewritten.headers.set("Location", `${url.origin}${target.pathname}${target.search}${target.hash}`);

  return rewritten;
}

const APP = "/app";

const serveApp = (request: Request, url: URL, env: Env): Promise<Response> =>
  env.ASSETS.fetch(new Request(new URL(APP, url), request));

// People still get the app to go on from, and search engines learn that there is nothing here. Asked for
// without the browser's conditions, because a 304 has no page in it.
async function nothingHere(url: URL, env: Env): Promise<Response> {
  const app = await env.ASSETS.fetch(new Request(new URL(APP, url)));

  return new Response(app.body, { status: 404, headers: app.headers });
}

// An open tab still asks for the files of the version it was loaded from.
const fileIsGone = (): Response =>
  new Response(null, { status: 404, headers: { "cache-control": "no-store" } });

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (!isBackendPath(url.pathname)) {
      if (url.pathname.startsWith("/assets/")) {
        return fileIsGone();
      }

      return isPage(url.pathname) ? serveApp(request, url, env) : nothingHere(url, env);
    }

    try {
      // manual: the OAuth2 login dance redirects the browser to Google/GitHub and back; the Worker
      // must hand those 302s to the browser instead of following them itself.
      const response = await fetch(backendRequest(request, url, env.BACKEND_ORIGIN), {
        redirect: "manual",
      });

      return browserResponse(response, url, env.BACKEND_ORIGIN);
    } catch {
      return new Response(
        JSON.stringify({
          type: "about:blank",
          title: "Bad Gateway",
          status: 502,
          detail: "The backend is unreachable.",
        }),
        {
          status: 502,
          headers: { "content-type": "application/problem+json" },
        },
      );
    }
  },
};
