# Before going online

Deployment is deliberately left for later.
A security review found that these must be settled before anyone but the owner can reach the application.

| What | Why |
|---|---|
| Who may register | Any Google or GitHub account gets its own allowance of paid AI calls. Use an invitation or an allow list |
| A spending cap for everyone together | Limits are per game master, so more accounts mean more spending on one key |
| Where sessions live | They are in memory for 30 days. Anonymous visits to the sign-in page fill it, and a restart signs everyone out |
| Size of requests | A very large body is read before it is refused. Limit it at the proxy and in the application |
| Forwarded headers | Behind a TLS proxy, sign-in addresses and secure cookies depend on them. Accept them only from our own proxy |
| Deleting an account | Stories, pictures, names and emails have no way out yet |
| Pictures | They are on the local disk |
| Players' own devices | The table view is the only page that should be reachable without signing in |
