# Vanishing Messages

A Next.js private-message app. Messages are encrypted in the browser before
they are sent to storage. Each link expires after the selected lifetime or one
minute after it is first opened, whichever happens first.

## Vercel deployment

Connect an Upstash Redis database or Vercel Marketplace Redis integration,
then set one of these environment variable pairs:

- `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`
- `KV_REST_API_URL` and `KV_REST_API_TOKEN`

Redeploy after adding the variables. Redis is required for reliable links across
Vercel serverless instances. Without Redis, the app uses temporary in-process
storage for local development only.

## Local development

```bash
npm install
npm run dev
```
