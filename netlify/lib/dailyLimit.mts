// Per-user daily cap on AI lookups, so a signed-in account can't run up the
// Claude bill. Counts live in Netlify Blobs under "<UTC date>/<uid>"; writes
// are conditional (etag / only-if-new) so concurrent requests can't both
// claim the last lookup.

export interface CounterStore {
  getWithMetadata(key: string, options: { type: 'json' }): Promise<{ data: any; etag?: string } | null>;
  setJSON(key: string, data: unknown, options: { onlyIfMatch: string } | { onlyIfNew: boolean }): Promise<{ modified: boolean }>;
}

export async function takeLookup(store: CounterStore, uid: string, limit: number, now = new Date()) {
  const key = `${now.toISOString().slice(0, 10)}/${uid}`;
  for (let attempt = 0; attempt < 5; attempt++) {
    const current = await store.getWithMetadata(key, { type: 'json' });
    const count = typeof current?.data?.count === 'number' ? current.data.count : 0;
    if (count >= limit) return { allowed: false, used: count };
    const result = current?.etag
      ? await store.setJSON(key, { count: count + 1 }, { onlyIfMatch: current.etag })
      : await store.setJSON(key, { count: 1 }, { onlyIfNew: true });
    if (result.modified) return { allowed: true, used: count + 1 };
    // Another request updated the counter first; read it again.
  }
  return { allowed: false, used: limit };
}
