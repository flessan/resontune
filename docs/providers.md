# Providers & playback resolution

Playback is resolved **server-side**. The client (`src/providers/index.ts`)
calls `GET /api/play/:trackId` and receives:

```ts
type Resolution =
  | { type: 'stream'; url: string; mimeType?: string | null }   // load into <audio>
  | { type: 'external'; url: string; label: string }            // official external playback
  | { type: 'unavailable'; reason: string };                    // said honestly, no dead buttons
```

The server (`server/routes/play.ts`) walks the track's `sources[]` in
priority order, enforces content state (takedowns → 410) and
`streaming_permission` (→ 403), maps hosted object keys onto
`AUDIO_CDN_BASE`, and returns the first playable resolution. Catalog
endpoints never expose raw source URLs - the resolver is the only door.

## Built-in source handling

| Source | Behavior |
| --- | --- |
| `original_hosted` / `community_hosted` (`direct_url`) | Object key → `AUDIO_CDN_BASE` (dev: `/media/audio`, prod: object storage/CDN, later signable) |
| `remote` (`direct_url`) | Rights-holder-managed URL played as-is |
| `external` (`external_link` / `embed`) | Resolves to official external playback with a labeled link |
| Local device files | Client-only: object URLs from IndexedDB blobs, cached and revoked in a bounded LRU - never touch the server |

## Rules for new providers

A provider PR must document which mechanism it uses and why it's permitted
(official API, oEmbed, public metadata API, embed SDK…). The following are
rejected outright:

- DRM or authentication bypass
- premium-account circumvention
- hidden/private API abuse, scraping prohibited endpoints
- rate-limit evasion
- proxying or capturing protected streams
- unauthorized downloading

If a service only permits embedded playback, the adapter should return an
`embed`/`external` resolution - **do not** force it into the `stream` shape.
Fundamentally incompatible services should not be crammed into the common
abstraction; extend the `Resolution` union instead.


## Cross-source discovery

The web Search page can query `/api/discovery/search?q=...`. The API returns
normalized metadata from the public MusicBrainz recording API and, when
configured, Last.fm track search. Results link to the original metadata record;
they are not converted into playable stream URLs.

YouTube is a separate, opt-in integration at `/api/discovery/youtube?q=...`.
It uses the official YouTube Data API v3 `search.list` endpoint and asks only
for embeddable video results. Set the server-side `YOUTUBE_API_KEY`; never
prefix it with `VITE_`. Searches are user-triggered and cached for five
minutes because the Search endpoint has a separate daily quota. Choosing a
result opens YouTube's official privacy-enhanced embed, not an audio stream.
The persistent ResonTune player does not pretend an embedded video is an
HTMLAudioElement source.

The page continues to provide official search links for YouTube Music,
SoundCloud, Bandcamp, Last.fm, Discogs and Genius. Providers without an
approved public search API remain links until a supported integration exists.

Last.fm is optional and uses the server-side `LASTFM_API_KEY` variable. Do
not put this key in a `VITE_*` variable. Without it, ordinary ResonTune
features and the other provider search links continue to work.

Metadata requests are best-effort and independent. If one service is down or
misconfigured, the other results and search links remain available. MusicBrainz
requests are serialized and paced to avoid request bursts.
