import logo from './assets/easel.png';
import './App.css';
import { RECENTLY_VIEWED_STORAGE_KEY, RECENTLY_VIEWED_LIMIT } from './utils/constants.ts';
import { getRandomFeaturedArtworkId } from './utils/helpers.ts';
import { useEffect, useMemo, useState } from 'react';
import { Counter } from './features/counter/Counter.tsx';
import { useForm } from 'react-hook-form';

const ALL_TIME_VIEWED_STORAGE_KEY = 'allTimeViewedArtworkIds';

function App() {
  const { register, handleSubmit, getValues, setValue } = useForm({
    defaultValues: {
      artworkId: String(getRandomFeaturedArtworkId() ?? '129884'),
      search: '',
      notViewedMuch: false,
    },
  });
  const [artworkId, setArtworkId] = useState(() => {
    const next = getRandomFeaturedArtworkId();
    return next ?? '129884';
  });
  const [artwork, setArtwork] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [recentlyViewed, setRecentlyViewed] = useState(() => {
    try {
      const raw = localStorage.getItem(RECENTLY_VIEWED_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [allTimeViewedArtworkIds, setAllTimeViewedArtworkIds] = useState(() => {
    try {
      const raw = localStorage.getItem(ALL_TIME_VIEWED_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState(null);

  useEffect(() => {
    setValue('artworkId', String(artworkId));
  }, [artworkId, setValue]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadArtwork() {
      try {
        setLoading(true);
        setError(null);
        setArtwork(null);

        const res = await fetch(`https://api.artic.edu/api/v1/artworks/${artworkId}`, {
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
          },
        });

        if (!res.ok) {
          throw new Error(`Request failed: ${res.status} ${res.statusText}`);
        }

        const json = await res.json();
        const data = json?.data ?? null;
        setArtwork(data);
        if (data?.id) {
          setAllTimeViewedArtworkIds((prev) => {
            const next = [data.id, ...(Array.isArray(prev) ? prev : [])];
            return next.filter((id, idx) => next.indexOf(id) === idx);
          });
          setRecentlyViewed((prev) => {
            const next = [
              {
                id: data.id,
                title: data.title ?? null,
                artist_title: data.artist_title ?? null,
                date_display: data.date_display ?? null,
                image_id: data.image_id ?? null,
                thumbnail_lqip: data.thumbnail?.lqip ?? null,
                thumbnail_alt_text: data.thumbnail?.alt_text ?? null,
              },
              ...(Array.isArray(prev) ? prev : []),
            ];

            const deduped = next.filter((item, idx) => next.findIndex((x) => x.id === item.id) === idx);
            return deduped.slice(0, RECENTLY_VIEWED_LIMIT);
          });
        }
      } catch (e) {
        if (e?.name === 'AbortError') return;
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    }

    loadArtwork();
    return () => controller.abort();
  }, [artworkId]);

  useEffect(() => {
    try {
      localStorage.setItem(RECENTLY_VIEWED_STORAGE_KEY, JSON.stringify(recentlyViewed));
    } catch {
      return;
    }
  }, [recentlyViewed]);

  useEffect(() => {
    try {
      localStorage.setItem(ALL_TIME_VIEWED_STORAGE_KEY, JSON.stringify(allTimeViewedArtworkIds));
    } catch {
      return;
    }
  }, [allTimeViewedArtworkIds]);

  useEffect(() => {
    if (!searchTerm) {
      setSearchResults([]);
      setSearchError(null);
      setSearchLoading(false);
      return;
    }

    const controller = new AbortController();

    async function searchArtworks() {
      try {
        setSearchLoading(true);
        setSearchError(null);

        const q = encodeURIComponent(searchTerm);
        const notViewedMuchQuery = getValues('notViewedMuch')
          ? '&query[term][has_not_been_viewed_much]=true'
          : '';
        const res = await fetch(
          `https://api.artic.edu/api/v1/artworks/search?q=${q}${notViewedMuchQuery}&fields=id,title,image_id,thumbnail,artist_title,date_display&limit=20`,
          {
            signal: controller.signal,
            headers: {
              Accept: 'application/json',
            },
          }
        );

        if (!res.ok) {
          throw new Error(`Search failed: ${res.status} ${res.statusText}`);
        }

        const json = await res.json();
        setSearchResults(Array.isArray(json?.data) ? json.data : []);
      } catch (e) {
        if (e?.name === 'AbortError') return;
        setSearchError(e instanceof Error ? e.message : String(e));
      } finally {
        setSearchLoading(false);
      }
    }

    searchArtworks();
    return () => controller.abort();
  }, [searchTerm, getValues]);

  const imageUrl = useMemo(() => {
    if (!artwork?.image_id) return null;
    return `https://www.artic.edu/iiif/2/${artwork.image_id}/full/843,/0/default.jpg`;
  }, [artwork]);

  let searchStatusContent;
  if (searchLoading) {
    searchStatusContent = <p style={{ marginTop: 0 }}>Searching…</p>;
  } else if (searchError) {
    searchStatusContent = <p style={{ marginTop: 0, color: 'salmon' }}>{searchError}</p>;
  } else if (searchTerm && searchResults.length === 0) {
    searchStatusContent = <p style={{ marginTop: 0 }}>No results.</p>;
  } else if (searchResults.length > 0) {
    searchStatusContent = (
      <div>
        <div style={{ marginBottom: 8, opacity: 0.9, fontSize: 14 }}>
          Results for: <strong>{searchTerm}</strong>
        </div>
        <div style={{ display: 'grid', gap: 8 }}>
          {searchResults.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                setArtworkId(String(r.id));
                setValue('artworkId', String(r.id));
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                textAlign: 'left',
                padding: 10,
                borderRadius: 8,
                border: '1px solid rgba(255,255,255,0.2)',
                background: 'rgba(255,255,255,0.06)',
                color: 'inherit',
                cursor: 'pointer',
              }}
            >
              {r.image_id ? (
                <img
                  src={`https://www.artic.edu/iiif/2/${r.image_id}/full/80,/0/default.jpg`}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  style={{ width: 50, height: 50, objectFit: 'cover', borderRadius: 4, flex: '0 0 auto' }}
                  referrerPolicy="no-referrer"
                />
              ) : null}
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{r.title ?? 'Untitled'}</div>
                <div style={{ fontSize: 13, opacity: 0.9 }}>
                  {r.artist_title ?? 'Unknown artist'}
                  {r.date_display ? ` — ${r.date_display}` : ''}
                  {r.id ? ` (ID: ${r.id})` : ''}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  } else {
    searchStatusContent = (
      <p style={{ marginTop: 0, opacity: 0.9, fontSize: 14 }}>
        Enter a search term to see results.
      </p>
    );
  }

  let artworkContent;
  if (loading) {
    artworkContent = <p>Loading artwork…</p>;
  } else if (error) {
    artworkContent = <p style={{ color: 'salmon' }}>{error}</p>;
  } else if (!artwork) {
    artworkContent = <p>No artwork data returned.</p>;
  } else {
    artworkContent = (
      <div>
        <h2 style={{ marginBottom: 8 }}>{artwork.title ?? "Untitled"}</h2>
        <p style={{ marginTop: 0, opacity: 0.9 }}>
          {artwork.artist_title ?? "Unknown artist"}
          {artwork.date_display ? ` — ${artwork.date_display}` : ""}
        </p>

        {imageUrl ? (
          <img
            src={imageUrl}
            alt={artwork.thumbnail?.alt_text ?? artwork.title ?? "Artwork"}
            style={{ width: "100%", maxWidth: 700, borderRadius: 8 }}
            referrerPolicy="no-referrer"
          />
        ) : null}

        <div style={{ marginTop: 16, fontSize: 14, lineHeight: 1.5 }}>
          {artwork.place_of_origin ? (
            <div>
              <strong>Origin:</strong> {artwork.place_of_origin}
            </div>
          ) : null}
          {artwork.medium_display ? (
            <div>
              <strong>Medium:</strong> {artwork.medium_display}
            </div>
          ) : null}
          {artwork.dimensions ? (
            <div>
              <strong>Dimensions:</strong> {artwork.dimensions}
            </div>
          ) : null}
          {artwork.is_on_view ? (
            <div>
              <strong>On View:</strong> {artwork.gallery_title}
            </div>
          ) : (
            <>
              <div>Currently Off View</div>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="App">
      <header className="App-header">
        <div className="App-shell">
          <div className="App-sidebar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
              <img
                src={logo}
                alt="Artist's easel"
                style={{ width: 56, height: 56, objectFit: 'contain' }}
              />
              <div style={{ textAlign: 'left' }}>
                <div style={{ fontWeight: 700 }}>Art Institute Explorer</div>
                <div style={{ fontSize: 14, fontWeight: 400, opacity: 0.7 }}>Explore the collection at the Art Institute of Chicago</div>
              </div>
            </div>

            <form
              onSubmit={handleSubmit((values) => {
                const next = String(values.artworkId ?? '').trim();
                if (!next) return;
                setArtworkId(next);
                setValue('artworkId', next);
              })}
              style={{ width: '100%', marginBottom: 16 }}
            >
              <label htmlFor="artwork-id" style={{ display: 'block', marginBottom: 8 }}>
                Artwork ID
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="artwork-id"
                  {...register('artworkId')}
                  inputMode="numeric"
                  placeholder="e.g. 129884"
                  style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #333' }}
                />
                <button type="submit" style={{ padding: '10px 14px', borderRadius: 8 }}>
                  Load
                </button>
              </div>
            </form>

            <form
              onSubmit={handleSubmit((values) => {
                const next = String(values.search ?? '').trim();
                setSearchTerm(next);
              })}
              style={{ width: '100%', marginBottom: 16 }}
            >
              <label htmlFor="artwork-search" style={{ display: 'block', marginBottom: 8 }}>
                Search Artworks
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="artwork-search"
                  {...register('search')}
                  placeholder="e.g. monet, landscape, japanese"
                  style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #333' }}
                />
                <button type="submit" style={{ padding: '10px 14px', borderRadius: 8 }}>
                  Search
                </button>
              </div>

              <label
                htmlFor="search-not-viewed-much"
                style={{ display: 'flex', gap: 8, marginTop: 10, fontSize: 14, opacity: 0.95 }}
              >
                <input
                  id="search-not-viewed-much"
                  {...register('notViewedMuch')}
                  type="checkbox"
                />
                Show artworks that don't get viewed much
              </label>
            </form>

            <div className="App-searchResults" style={{ textAlign: 'left' }}> 
              {searchStatusContent}
            </div>
          </div>

          <div className="App-main" style={{ textAlign: 'left' }}>
            <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
              <div style={{ flex: 1, minWidth: 0 }}>{artworkContent}</div>

              <div
                style={{
                  width: 280,
                  flex: '0 0 280px',
                  borderLeft: '1px solid rgba(255,255,255,0.15)',
                  paddingLeft: 16,
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: 10 }}>Recently viewed</div>
                {recentlyViewed.length === 0 ? (
                  <p style={{ marginTop: 0, opacity: 0.9, fontSize: 14 }}>No recently viewed artworks yet.</p>
                ) : (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {recentlyViewed.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setArtworkId(String(item.id));
                          setValue('artworkId', String(item.id));
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          textAlign: 'left',
                          padding: 10,
                          borderRadius: 8,
                          border: '1px solid rgba(255,255,255,0.2)',
                          background: 'rgba(255,255,255,0.06)',
                          color: 'inherit',
                          cursor: 'pointer',
                        }}
                      >
                        {item.image_id ? (
                          <img
                            src={`https://www.artic.edu/iiif/2/${item.image_id}/full/80,/0/default.jpg`}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 4, flex: '0 0 auto' }}
                            referrerPolicy="no-referrer"
                          />
                        ) : null}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>
                            {item.title ?? `Artwork ${item.id}`}
                          </div>
                          <div style={{ fontSize: 12, opacity: 0.9 }}>
                            {item.artist_title ?? 'Unknown artist'}
                            {item.date_display ? ` — ${item.date_display}` : ''}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                <Counter count={allTimeViewedArtworkIds.length} />
              </div>
            </div>
          </div>
        </div>
      </header>
    </div>
  );
}

export default App;
