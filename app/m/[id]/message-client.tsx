"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";

function Brand() {
  return (
    <Link className="brand" href="/" aria-label="VanishNote home">
      <Image className="brand-mark" src="/logo.svg" alt="" width={44} height={44} priority />
      <span>VanishNote</span>
    </Link>
  );
}

function base64ToBytes(value: string) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function decryptMessage(
  encryptedMessage: string,
  encodedKey: string,
) {
  const [encodedIv, encodedCiphertext] = encryptedMessage.split(".");
  if (!encodedIv || !encodedCiphertext) throw new Error("Invalid encrypted message");

  const key = await crypto.subtle.importKey(
    "raw",
    base64ToBytes(encodedKey),
    { name: "AES-GCM" },
    false,
    ["decrypt"],
  );
  const plaintext = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: base64ToBytes(encodedIv) },
    key,
    base64ToBytes(encodedCiphertext),
  );
  return new TextDecoder().decode(plaintext);
}

export default function MessageClient({ id }: { id: string }) {
  const [message, setMessage] = useState("");
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [expired, setExpired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadMessage() {
      try {
        const response = await fetch(`/api/messages/${id}`, {
          cache: "no-store",
        });
        const data = (await response.json()) as {
          encryptedMessage?: string;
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
          const encodedKey = window.location.hash.slice(1);
          if (!encodedKey || !data.encryptedMessage) {
            throw new Error("This link is missing its decryption key.");
          }
          setMessage(await decryptMessage(data.encryptedMessage, encodedKey));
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

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
    } catch {
      setError("Copy failed. Select the message and copy it manually.");
    }
  }

  return (
    <main className="app-shell message-shell">
      <nav className="topbar">
        <Brand />
        <span className="privacy-pill"><span className="privacy-pulse" />Temporary link</span>
      </nav>
      <section className="card message-card">
        <div className="eyebrow"><span>Private message</span><span className="eyebrow-rule" /></div>

        {loading && <p className="state">Unsealing message...</p>}

        {!loading && expired && (
          <div className="expired">
            <div className="expired-visual" aria-hidden="true">
              <span className="expired-icon">
                <svg viewBox="0 0 24 24">
                  <path d="M12 3.5 19 6v5.2c0 5-3.2 8.2-7 9.3-3.8-1.1-7-4.3-7-9.3V6l7-2.5Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                  <path d="m9.2 9.2 5.6 5.6m0-5.6-5.6 5.6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                </svg>
              </span>
            </div>
            <span className="expired-label">Message unavailable</span>
            <h1>Link expired</h1>
            <p>{error || "This message has disappeared and can no longer be opened."}</p>
            <div className="expired-actions">
              <Link className="primary link-button" href="/">
                Create a message
              </Link>
            </div>
          </div>
        )}

        {!loading && !expired && error && (
          <div className="expired">
            <div className="expired-visual" aria-hidden="true">
              <span className="expired-icon">
                <svg viewBox="0 0 24 24">
                  <path d="M12 3.5 19 6v5.2c0 5-3.2 8.2-7 9.3-3.8-1.1-7-4.3-7-9.3V6l7-2.5Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                  <path d="M12 8v5m0 3v.2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </span>
            </div>
            <span className="expired-label">Private link</span>
            <h1>Message unavailable</h1>
            <p>{error}</p>
            <div className="expired-actions">
              <Link className="primary link-button" href="/">
                Create a message
              </Link>
            </div>
          </div>
        )}

        {!loading && !expired && message && (
          <>
            <div className="receiver-heading">
              <div>
                <h1>For your eyes only.</h1>
                <p className="receiver-encryption">
                  <span>✓</span> End-to-end encrypted
                </p>
              </div>
              <button className="copy-message" onClick={copyMessage}>
                {copied ? (
                  "Copied!"
                ) : (
                  <>
                    <svg viewBox="0 0 20 20" aria-hidden="true">
                      <rect x="7" y="7" width="9" height="9" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
                      <path d="M13 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                    Copy message
                  </>
                )}
              </button>
            </div>
            <div className="message">{message}</div>
            <div className="timer" role="timer">
              This link expires in <strong>{secondsLeft}s</strong>
            </div>
          </>
        )}
      </section>
      <footer className="site-footer message-footer">
        <div className="footer-brand">
          <Brand />
          <p>Private messages, made temporary.</p>
        </div>
        <p className="footer-copy">© 2026 VanishNote</p>
      </footer>
    </main>
  );
}
