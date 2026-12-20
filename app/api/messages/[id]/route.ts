interface StoredMessage {
  encryptedMessage: string;
  createdAt: number;
  openedAt: number | null;
  lifetimeSeconds: number;
}

const memoryMessages =
  (
    globalThis as typeof globalThis & {
      __vanishingMemoryMessages?: Map<string, StoredMessage>;
    }
  ).__vanishingMemoryMessages ||
  (
    (
      globalThis as typeof globalThis & {
        __vanishingMemoryMessages?: Map<string, StoredMessage>;
      }
    ).__vanishingMemoryMessages = new Map<string, StoredMessage>()
  );

function redisConfig() {
  const url =
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    "";
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    "";
  return url && token ? { url: url.replace(/\/$/, ""), token } : null;
}

async function redisGet(key: string): Promise<StoredMessage | null> {
  const config = redisConfig();
  if (!config) return null;
  const response = await fetch(`${config.url}/get/${encodeURIComponent(key)}`, {
    headers: { Authorization: `Bearer ${config.token}` },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Redis read failed");
  const data = (await response.json()) as { result?: string };
  return data.result ? (JSON.parse(data.result) as StoredMessage) : null;
}

async function redisSet(key: string, value: StoredMessage, ttl: number) {
  const config = redisConfig();
  if (!config) return;
  await fetch(config.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(["SET", key, JSON.stringify(value), "EX", ttl]),
    cache: "no-store",
  });
}

async function redisDelete(key: string) {
  const config = redisConfig();
  if (!config) return;
  await fetch(config.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(["DEL", key]),
    cache: "no-store",
  });
}

export async function GET(
  _request: Request,
  context: RouteContext<"/api/messages/[id]">,
) {
  const { id } = await context.params;
  const key = `message:${id}`;
  const now = Date.now();

  try {
    const record = (await redisGet(key)) || memoryMessages.get(id);
    if (!record) {
      return Response.json(
        { error: "This link has expired or does not exist." },
        { status: 404 },
      );
    }

    if (
      now - record.createdAt >=
      (record.lifetimeSeconds || 3600) * 1000
    ) {
      await redisDelete(key);
      memoryMessages.delete(id);
      return Response.json(
        { error: "This link has expired." },
        { status: 410 },
      );
    }

    if (!record.openedAt) {
      record.openedAt = now;
      memoryMessages.set(id, record);
      await redisSet(key, record, 60);
    }

    const expiresAt = Math.min(
      record.createdAt + (record.lifetimeSeconds || 3600) * 1000,
      record.openedAt + 60 * 1000,
    );

    if (now >= expiresAt) {
      await redisDelete(key);
      memoryMessages.delete(id);
      return Response.json(
        { error: "This link has expired." },
        { status: 410 },
      );
    }

    return Response.json({
      encryptedMessage: record.encryptedMessage,
      expiresAt,
    });
  } catch (error) {
    console.error("Could not read message", error);
    return Response.json(
      { error: "Could not open this link." },
      { status: 500 },
    );
  }
}
