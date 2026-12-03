# AI Wrapped

AI Wrapped for coders turns an AI-generated summary of your coding conversations into a personal, animated recap of your projects, programming languages, tools, and debugging. It also works with general AI conversation histories.

## How it works

1. Copy the universal prompt from the app and use it with an AI assistant that can access your history.
2. Review the assistant's JSON response and paste it into AI Wrapped.
3. Explore your recap slides.

The pasted summary is processed in your browser. Your conversations are only shared with an AI service if you choose to provide the prompt there. A separate Cloudflare Worker stores one aggregate count of successfully created Wrapped stories; it receives no summary or user ID.

## Run locally

```sh
npm install
npm run dev
```

Create a production build with:

```sh
npm run build
```

## Shared usage counter

The counter counts successfully created recaps, not unique people. It starts at zero when first deployed; prior usage cannot be counted retroactively. The Worker uses a SQLite-backed Cloudflare Durable Object for atomic increments. The free plan has usage limits, and Cloudflare may process standard network metadata when serving requests.

1. Sign in to Cloudflare and authenticate Wrangler:

   ```sh
   npx wrangler login
   ```

2. Deploy the counter:

   ```sh
   npm run counter:deploy
   ```

3. Copy the Worker URL from Wrangler's output into `.env.local`:

   ```sh
   VITE_USAGE_COUNTER_URL=https://ai-wrapped-counter.<your-account>.workers.dev
   ```

4. Set the same `VITE_USAGE_COUNTER_URL` in your production host's build environment and rebuild the frontend.

To run the counter locally, start `npm run counter:dev` and set `VITE_USAGE_COUNTER_URL=http://127.0.0.1:8787` before starting Vite.
