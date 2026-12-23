import type { CoverSearchResult } from '../types/book';
import { extractPaletteFromImage, loadImageCorsSafe } from './textures';

interface GoogleVolumeItem {
  id: string;
  volumeInfo?: {
    title?: string;
    authors?: string[];
    publishedDate?: string;
    description?: string;
    imageLinks?: {
      thumbnail?: string;
      smallThumbnail?: string;
    };
    industryIdentifiers?: Array<{
      type: string;
      identifier: string;
    }>;
  };
}

interface OpenLibraryDoc {
  key: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  isbn?: string[];
  cover_i?: number;
}

function upgradeGoogleUrl(url: string): string {
  return url
    .replace(/^http:\/\//i, 'https://')
    .replace('&edge=curl', '')
    .replace('zoom=1', 'zoom=2');
}

export async function searchBookCovers(query: string): Promise<CoverSearchResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const results: CoverSearchResult[] = [];
  const seenKeys = new Set<string>();

  // Query Google Books and Open Library in parallel
  const [googleRes, openLibRes] = await Promise.allSettled([
    fetch(
      `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(
        trimmed
      )}&maxResults=8`
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(
        trimmed
      )}&limit=8&fields=key,title,author_name,first_publish_year,isbn,cover_i`
    ).then((r) => (r.ok ? r.json() : null)),
  ]);

  if (googleRes.status === 'fulfilled' && googleRes.value?.items) {
    for (const item of googleRes.value.items as GoogleVolumeItem[]) {
      const info = item.volumeInfo;
      if (!info?.title) continue;
      const rawThumb = info.imageLinks?.thumbnail || info.imageLinks?.smallThumbnail;
      const isbn =
        info.industryIdentifiers?.find((id) => id.type === 'ISBN_13')?.identifier ||
        info.industryIdentifiers?.find((id) => id.type === 'ISBN_10')?.identifier;

      let coverUrl = rawThumb ? upgradeGoogleUrl(rawThumb) : '';
      if (!coverUrl && isbn) {
        coverUrl = `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg`;
      }
      if (!coverUrl) continue;

      const dedupeKey = `${info.title.toLowerCase()}|${(info.authors?.[0] || '').toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      results.push({
        id: `google-${item.id}`,
        title: info.title,
        author: info.authors?.join(', ') || 'Unknown Author',
        coverUrl,
        thumbnailUrl: rawThumb ? upgradeGoogleUrl(rawThumb) : coverUrl,
        isbn,
        publishedYear: info.publishedDate?.slice(0, 4),
        description: info.description,
        source: 'google',
      });
    }
  }

  if (openLibRes.status === 'fulfilled' && openLibRes.value?.docs) {
    for (const doc of openLibRes.value.docs as OpenLibraryDoc[]) {
      if (!doc.title) continue;
      const isbn = doc.isbn?.[0];
      const coverUrl = isbn
        ? `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg`
        : doc.cover_i
          ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`
          : '';
      if (!coverUrl) continue;

      const author = doc.author_name?.slice(0, 2).join(', ') || 'Unknown Author';
      const dedupeKey = `${doc.title.toLowerCase()}|${author.split(',')[0].toLowerCase()}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      results.push({
        id: `ol-${doc.key}`,
        title: doc.title,
        author,
        coverUrl,
        thumbnailUrl: isbn
          ? `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg`
          : doc.cover_i
            ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
            : coverUrl,
        isbn,
        publishedYear: doc.first_publish_year ? String(doc.first_publish_year) : undefined,
        source: 'openlibrary',
      });
    }
  }

  return results.slice(0, 12);
}

/**
 * Loads cover image & automatically derives matching spine colors via hidden canvas.
 */
export async function resolveCoverPalette(
  coverUrl: string
): Promise<{ spineColor: string; textColor: string; accentColor: string; dataUrl?: string }> {
  const img = await loadImageCorsSafe(coverUrl);
  if (!img) {
    return {
      spineColor: '#40505f',
      textColor: '#f5efe3',
      accentColor: '#d4be98',
    };
  }
  const palette = extractPaletteFromImage(img, '#40505f');
  return palette;
}
