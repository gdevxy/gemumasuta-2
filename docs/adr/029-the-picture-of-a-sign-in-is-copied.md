# 029 - The picture of a sign-in is copied, and kept in the database

**Status**: Accepted, 2027-01-01

## Context
A game master was shown only as their initials in front of a painted place, so that no picture came from anywhere else.
Some want the picture they already have at Google, GitHub or Discord.
Showing it from there would tell the provider about every visit, and its address can stop working.
Files of other pictures live in a bucket, see [011](011-pictures-in-a-private-bucket.md), and a file can be left over when its row is gone.

## Decision
- The picture is copied at every sign-in, and when a way to sign in is connected. The browser never asks the provider.
- It is a choice in the profile, beside the painted places. The initials stay until it is chosen.
- It is asked for only at the addresses of the three providers, without following them elsewhere, with a limit of size and three seconds of patience. Then it is cut to a square of at most 384 pixels and written anew as JPEG.
- Signing in never fails because of it. When the provider does not deliver, the copy from before stays. When it says that there is no picture any more, the copy goes.
- It is stored in the database and not in the bucket. It is small, there is at most one for each way to sign in, and foreign keys remove it together with its way or its account. Nothing can be left over, so nothing has to clean up.
- Only the game master it belongs to can open it. Players never see it.

## Consequences
- Whoever was signed in before this has to sign in once more before their picture is offered.
- A new picture at the provider arrives with the next sign-in and not before.
- These pictures are part of the backups of the database.
- A provider that moves its pictures to another host needs a change in `HttpProviderPictures`. Until then the copies from before stay.
