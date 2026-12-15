import type { EmbeddingCacheStore } from '@map/pipeline';
import { RedisClient } from 'bun';

/**
 * Redis-basierter Embedding-Cache für den Worker. Verbindungsfehler degradieren
 * zu einem Cache-Bypass, ohne die Ingestion zu blockieren.
 */
export function createRedisEmbeddingCache(redisUrl: string): EmbeddingCacheStore & {
  close(): Promise<void>;
} {
  let client: RedisClient | null = null;
  let connecting: Promise<RedisClient | null> | null = null;
  let disabledUntil = 0;

  async function getClient(): Promise<RedisClient | null> {
    if (Date.now() < disabledUntil) return null;
    if (client !== null) return client;
    if (connecting === null) {
      connecting = (async () => {
        const candidate = new RedisClient(redisUrl);
        await candidate.connect();
        client = candidate;
        return candidate;
      })()
        .catch(() => {
          disabledUntil = Date.now() + 30_000;
          return null;
        })
        .finally(() => {
          connecting = null;
        });
    }
    return connecting;
  }

  return {
    async getMany(keys) {
      const connection = await getClient();
      if (connection === null) return keys.map(() => null);
      return Promise.all(
        keys.map(async (key) => {
          try {
            return await connection.get(key);
          } catch {
            return null;
          }
        }),
      );
    },
    async setMany(entries) {
      const connection = await getClient();
      if (connection === null) return;
      await Promise.all(
        entries.map(async (entry) => {
          try {
            await connection.set(entry.key, entry.value, 'EX', entry.ttlSeconds);
          } catch {
            // Cache-Schreibfehler ignorieren
          }
        }),
      );
    },
    async close() {
      if (client !== null) {
        const current = client;
        client = null;
        try {
          current.close();
        } catch {
          // Verbindung bereits geschlossen
        }
      }
    },
  };
}
