"use client";

import { useState } from "react";

export default function Home() {
  const [message, setMessage] = useState("");
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(false);

  async function createLink() {
    setError("");
    setLink("");
    setCopied(false);

    if (!message.trim()) {
      setError("Write a message before creating a link.");
      return;
    }

    setCreating(true);
    try {
      const response = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      const data = (await response.json()) as { id?: string; error?: string };
      if (!response.ok || !data.id) {
        throw new Error(data.error || "Could not create the link.");
      }

      setLink(`${window.location.origin}/m/${data.id}`);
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
    await navigator.clipboard.writeText(link);
    setCopied(true);
  }

  return (
    <main className="shell">
      <section className="card">
        <div className="eyebrow">
          <span className="status-dot" />
          Private one-time delivery
        </div>
        <h1>Send a message that disappears.</h1>
        <p className="intro">
          The link expires one hour after creation or one minute after someone
          first opens it.
        </p>

        <label htmlFor="message">Your message</label>
        <textarea
          id="message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          maxLength={10000}
          placeholder="Type something only they should see..."
        />

        <div className="field-footer">
          <span>{message.length.toLocaleString()} / 10,000</span>
          {error && <span className="error">{error}</span>}
        </div>

        <button className="primary" onClick={createLink} disabled={creating}>
          {creating ? "Creating..." : "Create private link"}
        </button>

        {link && (
          <div className="result" aria-live="polite">
            <div>
              <strong>Link ready</strong>
              <p>Send this once. It will expire automatically.</p>
            </div>
            <div className="link-row">
              <input
                readOnly
                value={link}
                onFocus={(event) => event.target.select()}
              />
              <button className="copy" onClick={copyLink}>
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
