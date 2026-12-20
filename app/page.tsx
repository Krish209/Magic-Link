"use client";

import { useState } from "react";
import Image from "next/image";

const lifetimeOptions = [
  { label: "1 hour", seconds: 3600 },
  { label: "2 hours", seconds: 7200 },
  { label: "12 hours", seconds: 43200 },
  { label: "1 day", seconds: 86400 },
  { label: "3 days", seconds: 259200 },
  { label: "7 days", seconds: 604800 },
];

function bytesToBase64(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function encryptMessage(message: string) {
  const key = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(message),
  );
  const exportedKey = await crypto.subtle.exportKey("raw", key);

  return {
    encryptedMessage: `${bytesToBase64(iv)}.${bytesToBase64(
      new Uint8Array(ciphertext),
    )}`,
    key: bytesToBase64(new Uint8Array(exportedKey)),
  };
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand ${compact ? "brand--compact" : ""}`} aria-label="VanishNote">
      <Image className="brand-mark" src="/logo.svg" alt="" width={44} height={44} priority />
      {!compact && <span>VanishNote</span>}
    </div>
  );
}

export default function Home() {
  const [message, setMessage] = useState("");
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [lifetimeSeconds, setLifetimeSeconds] = useState(3600);

  async function createLink() {
    setError("");
    setLink("");
    setCopied(false);

    if (!message.trim()) {
      setError("Add a message first.");
      return;
    }

    setCreating(true);
    try {
      const encrypted = await encryptMessage(message);
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          encryptedMessage: encrypted.encryptedMessage,
          lifetimeSeconds,
        }),
      });
      const data = (await response.json()) as { id?: string; error?: string };
      if (!response.ok || !data.id) {
        throw new Error(data.error || "Could not create the link.");
      }
      setLink(`${window.location.origin}/m/${data.id}#${encrypted.key}`);
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : "Could not create the link.",
      );
    } finally {
      setCreating(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setError("Copy failed. Select the link and copy it manually.");
    }
  }

  async function shareLink() {
    if (!navigator.share) {
      await copyLink();
      return;
    }

    try {
      await navigator.share({
        title: "A private VanishNote message",
        text: "You received a private, temporary message.",
        url: link,
      });
    } catch {
      // Closing the native share sheet does not require an error state.
    }
  }

  function createAnother() {
    setMessage("");
    setLink("");
    setError("");
    setCopied(false);
  }

  return (
    <main className="app-shell">
      <nav className="topbar" aria-label="Main navigation">
        <Brand />
        <span className="privacy-pill">
          <span className="privacy-pulse" />
          Temporary links
        </span>
      </nav>

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span>Self-destructing messages</span>
            <span className="eyebrow-rule" />
          </div>
          <h1>
            Say it.
            <br />
            Send it.
            <br />
            <em>Gone.</em>
          </h1>
          <p className="intro">
            Create a private note, share one link, and let the message disappear
            when its time is up.
          </p>
          <div className="expiry-rules" aria-label="Link expiration rules">
            <div>
              <span className="rule-icon">7d</span>
              <p><strong>Link lifetime</strong><br />Choose 1 hour to 7 days</p>
            </div>
            <div>
              <span className="rule-icon">1m</span>
              <p><strong>After opening</strong><br />Expires after 1 minute</p>
            </div>
          </div>
        </div>

        <div className="composer-wrap">
          <section
            className={`composer ${link ? "composer--success" : ""}`}
            aria-label={link ? "Share your private message" : "Create a private message"}
          >
            <div className="composer-header">
              <div>
                <span className="step-label">{link ? "Link created" : "New message"}</span>
                <h2>{link ? "Ready to send." : "What should disappear?"}</h2>
              </div>
              {!link && <span className="character-count">{message.length}/10k</span>}
            </div>

            {!link ? (
              <>
                <label className="sr-only" htmlFor="message">Your message</label>
                <textarea
                  id="message"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  maxLength={10000}
                  placeholder="Write something private..."
                  autoFocus
                />

                <div className="lifetime-picker">
                  <span className="lifetime-label">Burn after</span>
                  <div className="lifetime-options" role="group" aria-label="Link lifetime">
                    {lifetimeOptions.map((option) => (
                      <button
                        key={option.seconds}
                        type="button"
                        className={lifetimeSeconds === option.seconds ? "active" : ""}
                        aria-pressed={lifetimeSeconds === option.seconds}
                        onClick={() => setLifetimeSeconds(option.seconds)}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="composer-footer">
                  {error ? (
                    <span className="error" role="alert">{error}</span>
                  ) : (
                    <span className="safe-note">
                      <svg viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M10 2.5 16 5v4.2c0 4-2.4 7-6 8.3-3.6-1.3-6-4.3-6-8.3V5l6-2.5Z" fill="none" stroke="currentColor" strokeWidth="1.4" />
                      </svg>
                      End-to-end encrypted. Only the link holder can read it.
                    </span>
                  )}
                  <button className="primary" onClick={createLink} disabled={creating}>
                    {creating ? <span className="spinner" /> : null}
                    {creating ? "Creating link" : "Create link"}
                    {!creating && (
                      <svg viewBox="0 0 20 20" aria-hidden="true">
                        <path d="M4 10h11M11 6l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </button>
                </div>
              </>
            ) : (
              <div className="share-state" aria-live="polite">
                <div className="share-visual" aria-hidden="true">
                  <span className="share-ring">
                    <svg viewBox="0 0 24 24">
                      <path d="M7.5 12.5 10 15l6.5-7M12 3.5l7 3v4.7c0 5-3 8.4-7 9.8-4-1.4-7-4.8-7-9.8v-4.7l7-3Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </div>
                <p className="share-message">
                  Your message is sealed. Share this private link with one person.
                </p>
                <div className="share-link">
                  <input
                    readOnly
                    value={link}
                    onFocus={(event) => event.target.select()}
                    aria-label="Private message link"
                  />
                  <button className="copy" onClick={copyLink}>
                    {copied ? (
                      "Copied!"
                    ) : (
                      <>
                        <svg viewBox="0 0 20 20" aria-hidden="true">
                          <rect x="7" y="7" width="9" height="9" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
                          <path d="M13 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
                        </svg>
                        Copy link
                      </>
                    )}
                  </button>
                </div>
                <div className="share-actions">
                  <button className="share-button" onClick={shareLink}>
                    <svg viewBox="0 0 20 20" aria-hidden="true">
                      <circle cx="15" cy="4" r="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
                      <circle cx="5" cy="10" r="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
                      <circle cx="15" cy="16" r="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
                      <path d="m6.8 9 6.3-3.8M6.8 11l6.3 3.8" fill="none" stroke="currentColor" strokeWidth="1.5" />
                    </svg>
                    Share
                  </button>
                  <button className="another-button" onClick={createAnother}>
                    Create another
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </section>
      <section className="trust-section" aria-labelledby="privacy-heading">
        <div className="section-heading">
          <span>Private by design</span>
          <h2 id="privacy-heading">Share briefly. Leave nothing behind.</h2>
        </div>
        <div className="feature-grid">
          <article className="feature-card">
            <span className="feature-number">01</span>
            <div className="feature-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M12 3.5 19 6v5.2c0 5-3.2 8.2-7 9.3-3.8-1.1-7-4.3-7-9.3V6l7-2.5Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                <path d="m8.5 12 2.2 2.2 4.8-5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h3>Encrypted in your browser</h3>
            <p>Your message is encrypted before it reaches storage. The decryption key stays in the link fragment and is never sent to our server.</p>
          </article>
          <article className="feature-card">
            <span className="feature-number">02</span>
            <div className="feature-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <path d="M12 7v5l3.2 2" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h3>Short-lived links</h3>
            <p>Choose when the link should burn. It expires after your chosen lifetime or one minute after a friend opens it.</p>
          </article>
          <article className="feature-card">
            <span className="feature-number">03</span>
            <div className="feature-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M5 7.5h14M8 7.5V5h8v2.5M7 7.5l1 12h8l1-12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M10 11v5m4-5v5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </div>
            <h3>No plaintext stored</h3>
            <p>VanishNote stores only encrypted message data temporarily. Once the link expires, the record is removed.</p>
          </article>
        </div>
      </section>
      <section className="how-section" aria-labelledby="how-heading">
        <div className="how-heading">
          <span>How it works</span>
          <h2 id="how-heading">Three steps. One secret.</h2>
        </div>
        <ol className="steps">
          <li>
            <span>01</span>
            <div><strong>Write</strong><p>Enter the message you want to share privately.</p></div>
          </li>
          <li>
            <span>02</span>
            <div><strong>Create</strong><p>Choose a lifetime and generate a unique link.</p></div>
          </li>
          <li>
            <span>03</span>
            <div><strong>Send</strong><p>The link burns after one hour to seven days, or one minute after opening.</p></div>
          </li>
        </ol>
      </section>
      <section className="privacy-callout">
        <div>
          <span className="privacy-callout-label">Privacy note</span>
          <h2>What matters stays out of chat history.</h2>
        </div>
        <p>Use VanishNote for temporary passwords, account details, access codes, and short handoffs. It cannot prevent a recipient from saving or screenshotting the message after it opens.</p>
      </section>
      <footer className="site-footer">
        <div className="footer-brand">
          <Brand compact />
          <p>Private messages, made temporary.</p>
        </div>
        <div className="footer-links" aria-label="Footer">
          <span>End-to-end encrypted</span>
          <span>Links expire automatically</span>
        </div>
        <p className="footer-copy">© 2026 VanishNote</p>
      </footer>
    </main>
  );
}
