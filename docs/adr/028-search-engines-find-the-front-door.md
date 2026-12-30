# 028 - Search engines find the front door and nothing else

**Status**: Accepted, 2026-12-30

## Context
Every address answered with the same page, the same title and the status 200, also addresses that do not exist, such as `/sitemap.xml`.
Signed-out visitors of `/` were sent on to `/sign-in`, so the front door had nothing to show to a search engine.

## Decision
- `frontend/src/app/addresses.ts` lists every page, and which of them are public. The build, the application and the Worker read the same list, and a test compares it with the router.
- The build writes one file for each public page, with its own title, description and canonical address, and `sitemap.xml` and `robots.txt` from the same list.
- All other pages are served from `app.html`, which asks search engines to leave it out.
- The Worker answers 404 to an address that is no page. People still get the application, which leads them to the front door.
- Signed-out visitors are welcomed at `/` itself. From any other page they are still sent to `/sign-in` and back again.

## Consequences
- A new page is added to the router and to `addresses.ts`. When it is forgotten, the test fails. Without the test the Worker would answer 404 to it.
- `robots.txt` must not forbid private pages, because a page that may not be read cannot say that it wants to be left out.
- `robots.txt` must not forbid `/api` either, because the front door asks it for the ways to sign in while a search engine draws it.
- "Noindex" keeps a page out of search results. It protects nothing, that is still the task of the backend.
