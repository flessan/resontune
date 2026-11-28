import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildProviderSearchLinks,
  normalizeLastFmTrack,
  normalizeMusicBrainzRecording,
  resetMusicDiscoveryForTests,
  searchMusicDiscovery,
  searchYouTube,
} from './music-discovery.ts';

afterEach(() => {
  resetMusicDiscoveryForTests();
  vi.restoreAllMocks();
});

describe('multi-source music discovery', () => {
  it('builds encoded search URLs for provider sites', () => {
    const links = buildProviderSearchLinks('a & b');
    expect(links.map((link) => link.id)).toEqual([
      'youtube-music', 'soundcloud', 'bandcamp', 'youtube', 'lastfm', 'discogs', 'genius',
    ]);
    expect(links.find((link) => link.id === 'youtube-music')?.url).toContain('q=a%20%26%20b');
    expect(links.find((link) => link.id === 'discogs')?.url).toContain('q=a+%26+b');
  });

  it('normalizes MusicBrainz recording metadata', () => {
    expect(normalizeMusicBrainzRecording({
      id: 'recording-1',
      title: ' Example Song ',
      length: 184000,
      'artist-credit': [{ name: 'Example Artist', joinphrase: ' feat. ' }, { artist: { name: 'Guest' } }],
      releases: [{ title: 'Example Album', date: '2024-03-02' }],
    })).toEqual({
      id: 'recording-1', title: 'Example Song', artist: 'Example Artist feat. Guest',
      release: 'Example Album', releaseDate: '2024-03-02', durationSeconds: 184,
      url: 'https://musicbrainz.org/recording/recording-1', provider: 'musicbrainz',
    });
    expect(normalizeMusicBrainzRecording({ title: 'missing id' })).toBeNull();
  });

  it('normalizes Last.fm results and rejects non-HTTPS artwork and URLs', () => {
    expect(normalizeLastFmTrack({
      name: 'Example Song',
      artist: { name: 'Example Artist' },
      duration: '184000',
      listeners: '1200',
      url: 'https://www.last.fm/music/Example/+tracks/Example',
      image: [{ '#text': 'http://images.example/cover.jpg' }, { '#text': 'https://images.example/cover.jpg' }],
      album: { title: 'Example Album' },
    })).toMatchObject({
      title: 'Example Song', artist: 'Example Artist', album: 'Example Album',
      durationSeconds: 184, listeners: 1200, artworkUrl: 'https://images.example/cover.jpg', provider: 'lastfm',
    });
    expect(normalizeLastFmTrack({ name: 'Example', url: 'javascript:alert(1)' })?.url).toBe('https://www.last.fm/');
  });

  it('does not request providers for one-character queries', async () => {
    const fetcher = vi.fn() as unknown as typeof fetch;
    const response = await searchMusicDiscovery('x', { fetcher });
    expect(fetcher).not.toHaveBeenCalled();
    expect(response.musicBrainz.status).toBe('ok');
    expect(response.lastFm.status).toBe('not-configured');
  });

  it('keeps partial results when one provider is unavailable', async () => {
    const fetcher = vi.fn(async (input: string | URL) => {
      if (String(input).includes('musicbrainz.org')) {
        return Response.json({ recordings: [{ id: 'recording-1', title: 'Song', 'artist-credit': [{ name: 'Artist' }] }] });
      }
      return new Response('{}', { status: 503 });
    }) as unknown as typeof fetch;

    const response = await searchMusicDiscovery('Song', { lastFmApiKey: 'test-key', fetcher });
    expect(response.musicBrainz).toMatchObject({ status: 'ok', recordings: [{ title: 'Song' }] });
    expect(response.lastFm).toEqual({ status: 'unavailable', tracks: [] });
    expect(response.sources).toHaveLength(7);
  });
});


describe('official YouTube discovery', () => {
  it('returns a setup state without a network request when no API key exists', async () => {
    const fetcher = vi.fn() as unknown as typeof fetch;
    const result = await searchYouTube('night drive', { fetcher });
    expect(result).toEqual({ query: 'night drive', status: 'not-configured', videos: [] });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('requests embeddable videos and normalizes only valid video IDs', async () => {
    const fetcher = vi.fn(async (input: string | URL) => {
      const url = new URL(String(input));
      expect(url.origin + url.pathname).toBe('https://www.googleapis.com/youtube/v3/search');
      expect(url.searchParams.get('type')).toBe('video');
      expect(url.searchParams.get('videoEmbeddable')).toBe('true');
      expect(url.searchParams.get('safeSearch')).toBe('strict');
      expect(url.searchParams.get('regionCode')).toBe('ID');
      expect(url.searchParams.get('key')).toBe('server-secret');
      return Response.json({ items: [
        { id: { videoId: 'Abcdef_1234' }, snippet: {
          title: ' Example song ', channelTitle: ' Example artist ', description: 'official audio',
          publishedAt: '2025-04-03T12:00:00Z',
          thumbnails: { high: { url: 'https://i.ytimg.com/vi/Abcdef_1234/hqdefault.jpg' } },
        } },
        { id: { videoId: 'not-a-valid-id' }, snippet: { title: 'Not a video result' } },
      ] });
    }) as unknown as typeof fetch;

    const result = await searchYouTube('night drive', { youtubeApiKey: 'server-secret', fetcher });
    expect(result.status).toBe('ok');
    expect(result.videos).toEqual([{
      id: 'Abcdef_1234', title: 'Example song', channelTitle: 'Example artist',
      description: 'official audio', publishedAt: '2025-04-03T12:00:00.000Z',
      thumbnailUrl: 'https://i.ytimg.com/vi/Abcdef_1234/hqdefault.jpg',
      url: 'https://www.youtube.com/watch?v=Abcdef_1234',
    }]);
  });

  it('uses a trusted thumbnail fallback and caches successful searches', async () => {
    const fetcher = vi.fn(async () => Response.json({
      items: [{ id: { videoId: 'Abcdef_1234' }, snippet: {
        title: 'Song', channelTitle: 'Artist',
        thumbnails: { high: { url: 'http://example.invalid/bad.jpg' } },
      } }],
    })) as unknown as typeof fetch;
    const first = await searchYouTube('cached query', { youtubeApiKey: 'key', fetcher });
    const second = await searchYouTube('cached query', { youtubeApiKey: 'key', fetcher });
    expect(first.videos[0].thumbnailUrl).toBe('https://i.ytimg.com/vi/Abcdef_1234/mqdefault.jpg');
    expect(second.videos).toEqual(first.videos);
    expect(fetcher).toHaveBeenCalledOnce();
  });
});
