"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function MessageClient({ id }: { id: string }) {
  const [message, setMessage] = useState("");
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [expired, setExpired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadMessage() {
      try {
        const response = await fetch(`/api/messages/${id}`, {
          cache: "no-store",
        });
        const data = (await response.json()) as {
          message?: string;
          expiresAt?: number;
          error?: string;
        };

        if (!response.ok) {
          if (!cancelled) {
            setExpired(true);
            setError(data.error || "This link has expired.");
          }
          return;
        }

        if (!cancelled) {
          setMessage(data.message || "");
          setExpiresAt(data.expiresAt || null);
        }
      } catch {
        if (!cancelled) setError("Could not load this message.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadMessage();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!expiresAt) return;

    const updateCountdown = () => {
      const remaining = Math.max(
        0,
        Math.ceil((expiresAt - Date.now()) / 1000),
      );
      setSecondsLeft(remaining);
      if (remaining === 0) setExpired(true);
    };

    updateCountdown();
    const interval = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(interval);
  }, [expiresAt]);

  return (
    <main className="shell">
      <section className="card message-card">
        <div className="eyebrow">
          <span className="status-dot" />
          Private message
        </div>

        {loading && <p className="state">Opening secure link...</p>}

        {!loading && expired && (
          <div className="expired">
            <h1>Link expired</h1>
            <p>{error || "This message is no longer available."}</p>
            <Link className="primary link-button" href="/">
              Create a new message
            </Link>
          </div>
        )}

        {!loading && !expired && error && (
          <div className="expired">
            <h1>Message unavailable</h1>
            <p>{error}</p>
          </div>
        )}

        {!loading && !expired && message && (
          <>
            <h1>One message, for you.</h1>
            <div className="message">{message}</div>
            <div className="timer" role="timer">
              This link expires in <strong>{secondsLeft}s</strong>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
