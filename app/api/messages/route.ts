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

async function redisSet(
  key: string,
  value: StoredMessage,
  ttlSeconds: number,
) {
  const config = redisConfig();
  if (!config) return false;

  const response = await fetch(config.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([
      "SET",
      key,
      JSON.stringify(value),
      "EX",
      ttlSeconds,
    ]),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Redis write failed");
  return true;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      encryptedMessage?: unknown;
      lifetimeSeconds?: unknown;
    };
    if (
      typeof body.encryptedMessage !== "string" ||
      !body.encryptedMessage ||
      body.encryptedMessage.length > 30000
    ) {
      return Response.json(
        { error: "The encrypted message is missing or invalid." },
        { status: 400 },
      );
    }

    const allowedLifetimeSeconds = [3600, 7200, 43200, 86400, 259200, 604800];
    if (
      typeof body.lifetimeSeconds !== "number" ||
      !allowedLifetimeSeconds.includes(body.lifetimeSeconds)
    ) {
      return Response.json(
        { error: "Choose a valid link lifetime." },
        { status: 400 },
      );
    }

    const id = crypto.randomUUID();
    const record: StoredMessage = {
      encryptedMessage: body.encryptedMessage,
      createdAt: Date.now(),
      openedAt: null,
      lifetimeSeconds: body.lifetimeSeconds,
    };

    const saved = await redisSet(
      `message:${id}`,
      record,
      body.lifetimeSeconds,
    );
    if (!saved) {
      memoryMessages.set(id, record);
    }

    return Response.json({ id }, { status: 201 });
  } catch (error) {
    console.error("Could not create message", error);
    return Response.json(
      { error: "Could not create the link. Please try again." },
      { status: 500 },
    );
  }
}
