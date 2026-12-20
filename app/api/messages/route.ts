interface StoredMessage {
  message: string;
  createdAt: number;
  openedAt: number | null;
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

async function redisSet(key: string, value: StoredMessage) {
  const config = redisConfig();
  if (!config) return false;

  const response = await fetch(config.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(["SET", key, JSON.stringify(value), "EX", 3600]),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Redis write failed");
  return true;
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { message?: unknown };
    if (
      typeof body.message !== "string" ||
      !body.message.trim() ||
      body.message.length > 10000
    ) {
      return Response.json(
        { error: "Enter a message between 1 and 10,000 characters." },
        { status: 400 },
      );
    }

    const id = crypto.randomUUID();
    const record: StoredMessage = {
      message: body.message,
      createdAt: Date.now(),
      openedAt: null,
    };

    const saved = await redisSet(`message:${id}`, record);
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
