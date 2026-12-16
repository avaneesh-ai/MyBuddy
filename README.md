# My Buddy

A learning, games and life-helper app with an AI chatbot, a 112-language course, an Image Studio, and Free / Pro / Advanced plans.

```
index.html            The whole app (host it on GitHub Pages)
worker/worker.js      The server (Cloudflare Worker): holds your Groq key, enforces plans, makes images
worker/wrangler.toml  Settings and limits for the Worker
README.md             This guide
```

## Plans

| | Free | Pro ($15/mo) | Advanced ($25/mo) |
|---|---|---|---|
| Buddy chat messages per day | 30 | 150 | Unlimited (fair-use cap 2000) |
| AI images per day | none | 10 | 50 |
| Languages, games, tools, study | yes | yes | yes |

All numbers are set in `worker/wrangler.toml` (and shown in `index.html` under `plans`). Change both together.
Free users are counted per internet connection (IP address). Paid users are counted per license key, so a paid plan works on any device.

## How the pieces fit

1. The app (`index.html`) runs on GitHub Pages and talks only to your Worker.
2. The Worker keeps the secret `GROQ_API_KEY`, counts messages and images, and checks license keys.
3. A store (Lemon Squeezy or Gumroad) takes the payment and emails the buyer a license key.
4. The buyer pastes the key on the app's **Plans** page. The Worker checks it with the store, and unlocks Pro or Advanced.

## Setup, step by step

### 1. Put the files on GitHub
1. Sign in at github.com and click **New repository**. Name it, for example, `my-buddy`. Choose **Public**.
2. Click **uploading an existing file**. Drag in `index.html`, `README.md`, `.gitignore` and the `worker` folder, then click **Commit changes**.

### 2. Turn on GitHub Pages
Repository **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: main, folder: / (root) → Save**.
After a minute your app is live at `https://YOUR-USERNAME.github.io/my-buddy/`.

### 3. Create the Worker (Cloudflare, free account)
1. At dash.cloudflare.com open **Workers & Pages → Create → Create Worker**. Name it `my-buddy-ai` and **Deploy**.
2. **Edit code**, delete everything, paste in all of `worker/worker.js`, then **Deploy**.
3. Open the Worker's **Settings → Bindings → Add**:
   - **Workers AI**, variable name `AI` (this makes the images).
   - **KV namespace**, variable name `COUNTERS` (create a namespace first under Storage & Databases → KV). This counts daily usage.
4. **Settings → Variables and Secrets → Add**:
   - Type **Secret**, name `GROQ_API_KEY`, value = your Groq key. Use a **new** key from console.groq.com, never one you have shared in a chat or committed to GitHub.
   - Type **Text**: `ALLOWED_ORIGIN` = `https://YOUR-USERNAME.github.io` (no path). This stops other websites from using your Worker.
   - Optional text variables from `wrangler.toml` (limits, `LICENSE_PROVIDER`, store IDs) if you want to change the defaults.
5. Copy the Worker address, like `https://my-buddy-ai.yourname.workers.dev`.

(If you prefer the command line: `cd worker`, put the KV id in `wrangler.toml`, then `npx wrangler kv namespace create COUNTERS`, `npx wrangler secret put GROQ_API_KEY`, `npx wrangler deploy`.)

### 4. Connect the app to the Worker
On GitHub open `index.html`, click the pencil (edit), find the `OWNER` block near the top, and set:
```js
proxy:'https://my-buddy-ai.yourname.workers.dev',
```
Leave `key:''` empty. Commit. Open your Pages link, sign up, and ask Buddy a question. That is the Free plan working.

### 5. Take payments (Pro and Advanced)
Pick the store that supports sellers in your country. Both options email buyers a license key automatically.

**Lemon Squeezy**
1. Create two **subscription** products: *My Buddy Pro* at $15/month and *My Buddy Advanced* at $25/month.
2. On each product turn on **Generate license keys**.
3. Copy each product's **variant ID** into the Worker variables `LS_PRO_VARIANT_ID` and `LS_ADV_VARIANT_ID`. Set `LICENSE_PROVIDER` to `lemonsqueezy`.
4. Copy each product's checkout link into `index.html`: `plans.pro.url` and `plans.advanced.url`.

**Gumroad**
1. Create two **membership** products at $15 and $25 per month, with **Generate a unique license key per sale** switched on.
2. Put each **product ID** in `GUMROAD_PRO_PRODUCT_ID` and `GUMROAD_ADV_PRODUCT_ID`. Set `LICENSE_PROVIDER` to `gumroad`.
3. Put the product links in `index.html` as above.

When a subscription ends or is refunded, the license stops working on the next check (within about 5 minutes).

### 6. Test before you announce
- Free: send messages until the limit message appears. Image Studio shows the lock.
- Buy your own Pro product (stores offer test modes), paste the key on **Plans**, and check that the plan changes and images work.

## Good to know
- **Visitors can use their own AI key.** On the **Settings** page they can pick Groq, xAI Grok, Claude, OpenAI or Ollama and paste a key. Their key stays in their own browser, and if it fails the app falls back to your Worker. Using their own key skips your plan limits.
- **Accounts are stored in each person's browser only.** There is no shared user database, so signing up on a new device means a new account. Paid plans follow the license key, not the account.
- **Email verification** needs EmailJS values in `OWNER.email`. Without them the app shows the code on screen (test mode). Mobile numbers are format-checked only.
- **Counters are approximate.** Cloudflare KV can lag by a few seconds, so a very fast user may squeeze one extra message past a limit.
- **Shared networks** (schools, offices) share one Free allowance because they share one IP address.
- **Images** use Cloudflare Workers AI. Check Cloudflare's current free allowance and prices, because heavy use can cost money.
- **Image safety:** prompts pass a Groq safety check first, then the image model. No filter is perfect. Review how it behaves before opening it to children.
- Before charging real customers, add your own terms, privacy policy and refund policy, and check tax and legal rules where you live.
