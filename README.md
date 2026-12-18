# My Buddy

A learning, games and life-helper app with an AI chatbot, a 112-language course, an Image Studio, and Free / Pro / Advanced plans.

```
index.html            The whole app
api/chat.js           Chat server for Vercel. Reads XAI_API_KEY from the environment. No key in the app.
api/image.js          Image Studio for Vercel. Uses the same XAI_API_KEY.
README.md             This guide
.gitignore            Files Vercel should not upload
```

## Plans

| | Free | Pro (100 coins) | Advanced (200 coins) |
|---|---|---|---|
| Buddy chat messages per day | 30 | 150 | Unlimited (fair-use cap 2000) |
| AI images per day | none | 10 | 50 |
| Languages, games, tools, study | yes | yes | yes |

The numbers visitors see are in `index.html` under `plans`. Pro turns on when someone gives 100 coins. Advanced turns on when someone gives 200 coins. Coins are the points earned in the app, shown as the logo in a coin. There is no price and no license key. The choice is saved in that browser.

## How the pieces fit

1. The app (`index.html`) is deployed on Vercel. Chat goes to `/api/chat` and images go to `/api/image`.
2. Vercel keeps the secret `XAI_API_KEY`. Do not paste that key into Settings or into `index.html`.
3. On the Plans page, giving 100 coins turns on Pro and giving 200 coins turns on Advanced. The coins come off that person's balance.

## Setup, step by step

### 1. Put the files on Vercel
Upload this folder: `index.html`, `README.md`, `.gitignore`, and the `api` folder (`api/chat.js` and `api/image.js`). Those are the only files the site needs.

### 2. Put the xAI key on Vercel
1. Import this folder as a Vercel project.
2. Open the project **Settings → Environment Variables** and add `XAI_API_KEY` (your key from console.x.ai). Optional: `MODEL` (default `grok-4.7`) and `IMAGE_MODEL` (default `grok-imagine-image-2.0`).
3. Deploy. Do not add the key in the app's Settings page, and do not write it into `index.html`.
4. Open the site, sign up, and ask Buddy a question. Chat is served by `/api/chat`. Image Studio is served by `/api/image`.

### 3. Plans
On the Plans page, **Give 100 · Pro** or **Give 200 · Advanced** takes that many coins from the balance and turns that plan on in the browser. There is no price to pay and no license key to paste. Free stays at 30 messages and no images. Pro is 150 messages and 10 images a day. Advanced is unlimited chat (fair use) and 50 images a day.

### 4. Test before you announce
- Free: Image Studio explains that pictures are part of Pro and Advanced.
- With at least 100 coins, tap **Give 100 · Pro**. The card should show “Your plan”, the balance should drop by 100, and Image Studio should accept a description.

## Good to know
- **Visitors do not paste an AI key.** Settings has no API key field. Chat and images use the `XAI_API_KEY` environment variable on Vercel.
- **Accounts and the chosen plan are stored in each person's browser only.** There is no shared user database, so signing up on a new device means a new account and the Free plan again.
- **Email verification** needs EmailJS values in `OWNER.email`. Without them the app shows the code on screen (test mode). Mobile numbers are format-checked only.
- **Daily counts stay in the browser.** A new browser, or a cleared site storage, starts the day again.
- **Images** use the xAI image model through `/api/image`. Check xAI's current prices, because each picture can cost money.
- **Background:** from 1 December through 25 December the page uses a Christmas background. On 26 December it returns to the original background by itself.
- Before charging real customers, add your own terms, privacy policy and refund policy, and check tax and legal rules where you live.
