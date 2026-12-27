# Connecting your own assistant

**Status**: Approved, 2026-12-26

## Intent

Gemumasuta should not have to provide AI itself.
Each GM brings their own, if they want any.
A Claude subscription cannot be used from inside another application, because Anthropic does not allow it.
So the connection goes the other way: Claude reaches into Gemumasuta, reads the GM's stories and suggests additions, paid for by the GM's own subscription.

"Claude" below stands for any assistant that a GM may connect: Claude in all its forms, and assistants that run on the GM's own computer, such as OpenCode.
They all use the same open protocol, MCP, and the same tools.

This is an extra next to the help inside the app, and neither needs the other.
It is the first of two projects.
The second gives each account its own Gemini or OpenAI key for the help inside the app, and removes the key and the shared limits of the platform.

## Goals

- A GM connects Claude by pasting one address, signing in as usual, and pressing "Allow".
- Claude can read everything in that GM's own stories, and nothing of anybody else.
- Claude can suggest a new story, session, scene or person.
- A suggestion waits in Gemumasuta until the GM keeps it, changes it first, or discards it.
- A GM sees which connections exist and can remove each one, with immediate effect.
- Whoever is not invited any more loses their connections as well as their sessions.
- Gemumasuta works exactly as before for a GM who connects nothing.

## Not goals

- Changing or removing something that already exists. Claude suggests additions only.
- Portraits, pictures of places, and quick help during play.
- Other assistants that run on somebody else's servers, such as ChatGPT. Each needs its address allowed and a test of its own, so they can follow later.
- A listing in Claude's public directory.
- Own AI keys per account, which is the next project.
- Opening sign-in to everybody. That still needs a way to delete an account.

## What would make it a failure

- Anything Claude wrote is part of a story before the GM kept it in Gemumasuta.
- A connection reaches another GM's stories, or the rest of the API.
- The GM has to copy a secret from one place to another.

## Approaches

| Approach | Trade-off |
|---|---|
| **An "Allow Claude" screen, with access issued by our backend** (chosen by Gabriel) | Nothing secret to copy, and each connection can be removed. Issuing access is the most security-sensitive part |
| A personal access code pasted into Claude | Much less to build, but a long-lived secret that can leak |
| An outside sign-in service | Less security code of our own, but another company and accounts in two places |

Gabriel also decided that a suggestion is accepted in Gemumasuta and not in the Claude chat.

## How it works for the GM

### Connecting

1. "My AI" in the menu opens a page whose section "In your own assistant" shows the address `https://www.gemumasuta.com/mcp`, a button to copy it, and three short steps.
2. The GM adds that address to Claude as a custom connector and presses Connect.
3. The browser opens Gemumasuta. Whoever is signed out signs in first and comes back to the same question.
4. The GM reads what they allow, and presses "Allow" or "Not now".

```
Allow Claude into your stories?

Signed in as Gabriel

Claude can     read all your stories, with their secrets and what happened in play
               suggest new stories, sessions, scenes and people
Claude can't   change or remove anything
               add anything until you keep it here

What Claude reads is sent to Anthropic, under your own agreement with them.

Access goes to claude.ai

[ Allow ]   Not now
```

The question names the assistant that asks, and the last line the host that access is sent to.
Only for `claude.ai` does it say that Anthropic receives what is read. Otherwise it says that whoever runs the assistant's AI does.
When access goes to the GM's own computer, as with Claude Code and OpenCode, any program there can call itself anything, so the screen warns to go on only if they have just started this themselves.

The question is asked every time a connection is made, also when an earlier one exists.
The same page lists the connections, each with the name of the assistant, when it was made, when it was last used, and "Remove".
Signing out of Gemumasuta does not remove a connection.

### Deciding

```
Waiting for you

From Claude, today      Mira Voss, smuggler           The Long Night     [ Read it ]
                        brings 1 secret
From Claude, yesterday  A story: Cold Harbour         new story          [ Read it ]
```

- "Waiting for you" is on the page with all stories, only when something waits. Inside a story, a note leads to what waits for that story.
- "Read it" shows the whole suggestion, with everything it brings along.
- Before keeping it, the GM can change titles, names, roles and everything that is read aloud, and can take out scenes, people or secrets it brings along. The rest, such as sheets, notes and the map of a fight, is shown and can be changed in the story once it is kept.
- Changes made before keeping stay in the browser tab, like those to a new story today. Claude does not see them.
- "Keep it" makes it part of the story and opens it there. "Not this" discards it, with a chance to undo.
- A suggestion looks like what the app already shows for a new story, a next session, a new scene and a new person. Those previews leave parts out today. They are extended to show everything and shared, so the app's own drafts gain from it too.

## What Claude can do

| Reading | Answers |
|---|---|
| Stories | Title, game and premise of each, and its sessions |
| One story | Its people, secrets, established facts, and which secrets the players know |
| One session | Its scenes in full, and what happened when it was played |
| How to write for a game | The sheet, the vocabulary, and how text should be written, so that Claude's text fits the app |
| What waits | The GM's own waiting suggestions, so that Claude does not repeat itself |

| Suggesting | May bring along |
|---|---|
| A story | People, secrets and the first session with its scenes, fights included |
| A session for a story | Its scenes, fights included, and new people and secrets |
| A scene for a session | New people and secrets, and a fight |
| A person for a story | New secrets |

A story or a session is too much to send at once.
Claude suggests it first, and then adds scenes and people to it one by one while it waits.
That is the only way a suggestion changes after it was made.

Claude answers each suggestion with a link to it in Gemumasuta.

## Rules

### Suggestions

- A suggestion belongs to one GM. Somebody else's is "not found".
- What does not fit is refused, and Claude is told in plain words what to correct. Nothing is quietly dropped or repaired, because Claude, unlike a one-time draft, can try again.
- A suggestion refers to existing people and secrets by their ids, and to what it brings along by a name that is unique within the suggestion.
- Keeping is one step: everything the suggestion brings is added and the suggestion is gone, or nothing happened. Keeping it twice adds it once.
- When Claude added something after the GM opened the suggestion, keeping it first shows what is new.
- When something it refers to was removed while it waited, the GM is told, and it can be kept without that part.
- When its story is removed, or the session a scene is meant for, the suggestion goes too.
- The same suggestion sent again while the first still waits is answered with the first.
- At most 50 wait per GM. Then Claude is told that the GM has to decide first.
- A suggestion waits until the GM decides. It does not expire.
- Text from Claude is shown as plain text, never as markup.

### Access

- Access is issued with the OAuth authorization code flow and PKCE (S256), as [Claude requires](https://claude.com/docs/connectors/building/authentication.md).
- Every assistant registers itself, which all of them support, so that our server never has to fetch an address somebody else chose. Access is only ever sent to `https://claude.ai/api/mcp/auth_callback`, or to `localhost` and `127.0.0.1` on any port for assistants on the GM's own computer.
- Access lasts one hour and is renewed with a refresh token that changes on every use. A connection that is not used for 30 days ends.
- A refresh token that is used a second time ends its connection.
- The database holds only hashes of tokens. Tokens and story text never appear in a log.
- Access is only good for `/mcp`. It does not open `/api`, and a session cookie does not open `/mcp`.
- Removing a connection counts from the next request on, so access is looked up and not only verified by its signature.
- An invitation is checked again whenever access is renewed. When the application starts, whoever is not invited any more loses their connections.
- Registrations that never became a connection are cleaned up.
- Each connection has a limit on requests per minute.

## Where it lives

- `identity` issues access, asks the question and keeps the connections.
- A new context, `suggestion`, owns what waits and what Claude can do. It may use `shared`, `ruleset`, `world`, `script` and `play`. It does not use `assistant`, which calls an AI and is a different thing.
- `Worlds` and `Scripts` gain what `suggestion` needs to add a person, a secret and a scene. Other contexts only add through them, so all their rules hold. Both also publish the lists of stories and sessions.
- `Scripts` and `Rulesets` silently drop unknown people, secrets and blank sheet values today. So `suggestion` checks these itself, when a suggestion arrives and again when it is kept.
- Signing in always ends on the page with all stories today. It must be able to end on the question instead, and only ever on an address of our own.
- `ruleset` gives the guidance on writing. What today is only inside the prompts of `assistant` and also applies to Claude moves there, so both write alike.
- The server for Claude is Spring AI's MCP server over streamable HTTP, without state between requests, so a deployment interrupts nothing for long.
- Access is issued by Spring's own authorization server, in the same application.
- The Worker passes on `/mcp` and the discovery addresses under `/.well-known/`, in addition to what it passes on today.

## Testing

- The whole path is tested against the running application with a real MCP client: discovery, sign-in, "Allow", reading, suggesting, renewing, removing.
- Every reading and suggesting tool has a test that another GM's story is "not found".
- The rules on access each have a test, above all the ones that refuse.
- The screens have end-to-end tests, including signing in halfway through connecting.
- Before it counts as done, Gabriel connects the real Claude to production and keeps one suggestion of each kind, and connects OpenCode once. Claude reaches only public addresses, so this cannot be automated.

## Documentation

- A decision record for connecting Claude, and one line in 005 and 010 that points to it.
- `docs/architecture/overview.md` gets the new context, `frontend/src/api/contract.ts` the new addresses.
- `docs/going-live.md` says how to try the connector after a deployment.

## Left to the builder

- Names and shapes of the tools and of the HTTP addresses, within the contract's conventions.
- How suggestions are stored.
- Exact wording and layout, in the style of the existing screens and without internal words.
- The limit on requests per minute.
