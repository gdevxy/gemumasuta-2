import { describe, expect, it, vi } from "vitest";
import wranglerConfig from "../wrangler.toml?raw";
import worker, { BACKEND_PATHS } from "./index";

function runWorkerFirstPatterns(): string[] {
  const declaration = /^run_worker_first = \[(?<patterns>.*)\]$/m.exec(wranglerConfig)?.groups
    ?.patterns;

  return [...(declaration ?? "").matchAll(/"([^"]*)"/g)].flatMap((match) => match[1] ?? []);
}

const env = {
  BACKEND_ORIGIN: "https://backend.internal",
  ASSETS: { fetch: vi.fn(async (_request: Request) => new Response("spa", { status: 200 })) },
};

function assetRequest(): Request {
  const call = env.ASSETS.fetch.mock.calls[0];
  if (!call) {
    throw new Error("expected an asset to have been asked for");
  }
  return call[0];
}

const askedForAsset = () => new URL(assetRequest().url).pathname;

function forwardedRequest(fetchSpy: { mock: { calls: unknown[][] } }): Request {
  const call = fetchSpy.mock.calls[0];
  if (!call) {
    throw new Error("expected fetch to have been called");
  }
  return call[0] as Request;
}

describe("edge worker", () => {
  it.each([
    "/api/campaigns",
    "/api/table/abc/stream",
    "/oauth2/authorization/google",
    "/gemumasuta/login/oauth2/code/github",
    "/mcp",
    "/.well-known/oauth-protected-resource/mcp",
    "/.well-known/oauth-authorization-server",
    "/oauth2/token",
    "/oauth2/continue",
  ])("proxies %s to the backend, preserving path and query", async (path) => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("api"));

    const response = await worker.fetch(new Request(`https://www.gemumasuta.com${path}?p=1`), env);

    const forwarded = forwardedRequest(fetchSpy);
    expect(new URL(forwarded.url).origin).toBe("https://backend.internal");
    expect(new URL(forwarded.url).pathname).toBe(path);
    expect(new URL(forwarded.url).search).toBe("?p=1");
    expect(await response.text()).toBe("api");
    fetchSpy.mockRestore();
  });

  it("forwards method, body, cookies and the CSRF header on a non-GET request", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("created"));

    const request = new Request("https://www.gemumasuta.com/api/campaigns", {
      method: "POST",
      headers: { Cookie: "SESSION=abc", "X-XSRF-TOKEN": "a-csrf-token" },
      body: JSON.stringify({ name: "new story" }),
    });

    await worker.fetch(request, env);

    const forwarded = forwardedRequest(fetchSpy);
    expect(forwarded.method).toBe("POST");
    expect(forwarded.headers.get("Cookie")).toBe("SESSION=abc");
    expect(forwarded.headers.get("X-XSRF-TOKEN")).toBe("a-csrf-token");
    expect(await forwarded.text()).toBe(JSON.stringify({ name: "new story" }));
    fetchSpy.mockRestore();
  });

  it("asks for a part of a book and hands it on untouched", async () => {
    const headers = {
      "Content-Range": "bytes 10-13/9000",
      "Content-Type": "application/pdf",
      "Cache-Control": "private, no-cache, no-transform",
      ETag: '"a-fingerprint"',
      "X-Content-Type-Options": "nosniff",
    };
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("part", { status: 206, headers }));

    const response = await worker.fetch(
      new Request("https://www.gemumasuta.com/api/books/1/file", {
        headers: { Range: "bytes=10-13", "If-Range": '"a-fingerprint"' },
      }),
      env,
    );

    const forwarded = forwardedRequest(fetchSpy);
    expect(forwarded.headers.get("Range")).toBe("bytes=10-13");
    expect(forwarded.headers.get("If-Range")).toBe('"a-fingerprint"');
    expect(response.status).toBe(206);
    for (const [name, value] of Object.entries(headers)) {
      expect(response.headers.get(name)).toBe(value);
    }
    expect(await response.text()).toBe("part");
    fetchSpy.mockRestore();
  });

  it("says that a part does not exist, as the backend does", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(null, { status: 416, headers: { "Content-Range": "bytes */9000" } }),
      );

    const response = await worker.fetch(
      new Request("https://www.gemumasuta.com/api/books/1/file", { headers: { Range: "bytes=9000-" } }),
      env,
    );

    expect(response.status).toBe(416);
    expect(response.headers.get("Content-Range")).toBe("bytes */9000");
    fetchSpy.mockRestore();
  });

  it.each([
    ["https://backend.internal/", "https://www.gemumasuta.com/"],
    ["http://backend.internal/", "https://www.gemumasuta.com/"],
    ["https://backend.internal/login?error", "https://www.gemumasuta.com/login?error"],
    ["/login?error", "https://www.gemumasuta.com/login?error"],
  ])("rewrites the backend redirect %s so the browser stays on the public origin", async (
    location,
    expected,
  ) => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 302, headers: { Location: location } }));

    const response = await worker.fetch(
      new Request("https://www.gemumasuta.com/gemumasuta/login/oauth2/code/google?code=c"),
      env,
    );

    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe(expected);
    fetchSpy.mockRestore();
  });

  it("leaves a redirect to a third party untouched", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(null, { status: 302, headers: { Location: "https://accounts.google.com/o" } }),
      );

    const response = await worker.fetch(
      new Request("https://www.gemumasuta.com/oauth2/authorization/google"),
      env,
    );

    expect(response.headers.get("Location")).toBe("https://accounts.google.com/o");
    fetchSpy.mockRestore();
  });

  it("keeps_the_challenge", async () => {
    const challenge = 'Bearer resource_metadata="https://www.gemumasuta.com/.well-known/oauth-protected-resource/mcp"';
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 401, headers: { "WWW-Authenticate": challenge } }));

    const response = await worker.fetch(new Request("https://www.gemumasuta.com/mcp", { method: "POST" }), env);

    expect(response.status).toBe(401);
    expect(response.headers.get("WWW-Authenticate")).toBe(challenge);
    fetchSpy.mockRestore();
  });

  it("leaves a redirect to the GM's own computer untouched", async () => {
    const callback = "http://localhost:3118/callback?code=c";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 302, headers: { Location: callback } }));

    const response = await worker.fetch(
      new Request("https://www.gemumasuta.com/oauth2/authorize", { method: "POST" }),
      env,
    );

    expect(response.headers.get("Location")).toBe(callback);
    fetchSpy.mockRestore();
  });

  it("hands backend redirects to the browser instead of following them", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(null, { status: 302, headers: { Location: "https://accounts.google.com/o" } }),
      );

    const response = await worker.fetch(
      new Request("https://www.gemumasuta.com/oauth2/authorization/google"),
      env,
    );

    expect(fetchSpy.mock.calls[0]?.[1]).toMatchObject({ redirect: "manual" });
    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("https://accounts.google.com/o");
    fetchSpy.mockRestore();
  });

  it.each(["/campaigns/1", "/sessions/1/play", "/table/abc", "/sign-in?failed"])("serves the app for %s", async (path) => {
    env.ASSETS.fetch.mockClear();

    const response = await worker.fetch(new Request(`https://www.gemumasuta.com${path}`), env);

    expect(askedForAsset()).toBe("/app");
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("spa");
  });

  it.each(["/nothing", "/campaigns", "/apiary", "/actuator/health", "/.well-known/security.txt"])("answers 404 for %s, with the app to go on from", async (path) => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    env.ASSETS.fetch.mockClear();

    const response = await worker.fetch(
      new Request(`https://www.gemumasuta.com${path}`, { headers: { "If-None-Match": '"the-app"' } }),
      env,
    );

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(askedForAsset()).toBe("/app");
    expect(assetRequest().headers.get("If-None-Match")).toBeNull();
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("spa");
    fetchSpy.mockRestore();
  });

  it("answers 404 for a file of an older version, and never lets that be kept", async () => {
    env.ASSETS.fetch.mockClear();

    const response = await worker.fetch(new Request("https://www.gemumasuta.com/assets/old.js"), env);

    expect(env.ASSETS.fetch).not.toHaveBeenCalled();
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.text()).toBe("");
  });

  it("returns a 502 problem response instead of throwing when the backend is unreachable", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("connect ECONNREFUSED"));

    const response = await worker.fetch(
      new Request("https://www.gemumasuta.com/api/campaigns"),
      env,
    );

    expect(response.status).toBe(502);
    expect(response.headers.get("content-type")).toBe("application/problem+json");
    expect(await response.json()).toMatchObject({ status: 502, title: "Bad Gateway" });
    fetchSpy.mockRestore();
  });
});

// Every test above calls the Worker directly, so none of them can see the layer in front of it:
// Cloudflare's asset router answers first. With not_found_handling="single-page-application" it hands
// index.html to any browser navigation that matches no asset, so nothing would ever be a 404.
describe("asset router", () => {
  it("leaves whatever is not a file to the Worker", () => {
    expect(wranglerConfig).toMatch(/^not_found_handling = "none"$/m);
  });

  it.each(BACKEND_PATHS)("reaches the Worker for %s and everything under it", (prefix) => {
    expect(runWorkerFirstPatterns()).toEqual(expect.arrayContaining([prefix, `${prefix}/*`]));
  });
});
