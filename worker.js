// My Buddy: Cloudflare Worker
// Chat proxy + Image Studio + Free / Pro / Advanced plans, all enforced on the server.
// Your Groq key lives only here, as the secret GROQ_API_KEY.

const memo = new Map();                       // license -> plan (cached 5 minutes)
const num = (v, d) => (v === undefined || v === '' || isNaN(+v)) ? d : +v;
const today = () => new Date().toISOString().slice(0, 10);
const STYLES = {
  'Cartoon': 'colorful cartoon illustration',
  'Watercolor': 'soft watercolor painting',
  'Pixel art': 'retro pixel art',
  'Realistic': 'realistic photo',
  'Sticker': 'cute die-cut sticker design with a white border',
  'Logo': 'clean modern vector logo, simple shapes'
};

function limits(plan, env) {
  const t = {
    free: [num(env.FREE_DAILY, 30), num(env.FREE_IMAGES, 0)],
    pro: [num(env.PRO_DAILY, 150), num(env.PRO_IMAGES, 10)],
    advanced: [num(env.ADV_DAILY, 2000), num(env.ADV_IMAGES, 50)]   // "unlimited" with a fair-use cap
  }[plan];
  return { chat: t[0], img: t[1] };
}

async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
}
async function used(env, id, k) {
  if (!env.COUNTERS) return 0;
  return +(await env.COUNTERS.get(`${id}:${k}:${today()}`)) || 0;
}
async function bump(env, id, k) {
  if (!env.COUNTERS) return;
  const key = `${id}:${k}:${today()}`;
  await env.COUNTERS.put(key, String((+(await env.COUNTERS.get(key)) || 0) + 1), { expirationTtl: 172800 });
}

// ---- license checks (the payment provider emails the buyer a license key) ----
async function lemon(key, env) {
  const r = await fetch('https://api.lemonsqueezy.com/v1/licenses/validate', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ license_key: key })
  });
  const j = await r.json();
  if (!j.valid) return null;
  const v = String(j.meta && j.meta.variant_id);
  return v === String(env.LS_ADV_VARIANT_ID) ? 'advanced' : v === String(env.LS_PRO_VARIANT_ID) ? 'pro' : null;
}
async function gumroad(key, env) {
  for (const [plan, pid] of [['advanced', env.GUMROAD_ADV_PRODUCT_ID], ['pro', env.GUMROAD_PRO_PRODUCT_ID]]) {
    if (!pid) continue;
    const r = await fetch('https://api.gumroad.com/v2/licenses/verify', {
      method: 'POST',
      body: new URLSearchParams({ product_id: pid, license_key: key, increment_uses_count: 'false' })
    });
    const j = await r.json(), p = j.purchase;
    if (j.success && p && !p.refunded && !p.chargebacked && !p.subscription_ended_at &&
        !p.subscription_cancelled_at && !p.subscription_failed_at) return plan;
  }
  return null;
}
async function planOf(key, env) {
  const m = memo.get(key);
  if (m && m.t > Date.now()) return m.p;
  let p;
  try { p = env.LICENSE_PROVIDER === 'gumroad' ? await gumroad(key, env) : await lemon(key, env); }
  catch { return 'free'; }                        // provider unreachable: do not cache
  memo.set(key, { p: p || 'free', t: Date.now() + 3e5 });
  return p || 'free';
}

async function isSafe(prompt, env) {
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.GROQ_API_KEY },
    body: JSON.stringify({
      model: env.MODEL || 'llama-3.3-70b-versatile', temperature: 0, max_tokens: 5,
      messages: [
        { role: 'system', content: 'You are a strict safety filter for an app used by children and teens. Reply with exactly one word: SAFE or UNSAFE. Reply UNSAFE if the image request involves nudity, sexual content, gore, graphic violence, weapons, hate, self-harm, drugs or alcohol, or a real, named person.' },
        { role: 'user', content: prompt }
      ]
    })
  });
  if (!r.ok) return false;                        // fail closed
  const j = await r.json();
  return /^\s*SAFE/i.test((j.choices && j.choices[0] && j.choices[0].message.content) || '');
}

export default {
  async fetch(req, env) {
    const cors = {
      'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-License',
      'Access-Control-Expose-Headers': 'X-Plan, X-Remaining',
      'Vary': 'Origin'
    };
    const send = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { ...cors, 'Content-Type': 'application/json', ...h } });
    const err = (m, s, x = {}, h = {}) => send({ error: { message: m, ...x } }, s, h);

    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const path = new URL(req.url).pathname.replace(/\/+$/, '') || '/';
    const lic = (req.headers.get('X-License') || '').trim().slice(0, 200);
    const plan = lic ? await planOf(lic, env) : 'free';
    const lim = limits(plan, env);
    const id = plan !== 'free' ? 'l' + await sha(lic) : 'ip' + (req.headers.get('CF-Connecting-IP') || 'unknown');

    if (path === '/plan' && req.method === 'GET')
      return send({ plan, chat: { used: await used(env, id, 'c'), limit: lim.chat }, image: { used: await used(env, id, 'i'), limit: lim.img } });
    if (req.method !== 'POST') return err('Use POST', 405);
    if (!env.GROQ_API_KEY) return err('The server is missing its GROQ_API_KEY secret.', 500);
    let body;
    try { body = await req.json(); } catch { return err('Bad JSON', 400); }

    // ---------- Image Studio ----------
    if (path === '/image') {
      if (lim.img <= 0)
        return err('Image creation is part of the Pro and Advanced plans.', 403, { upgrade: true }, { 'X-Plan': plan });
      if (await used(env, id, 'i') >= lim.img)
        return err(`You have used today's ${lim.img} images. They reset tomorrow.`, 429, {}, { 'X-Plan': plan });
      const prompt = String(body.prompt || '').trim();
      if (prompt.length < 3 || prompt.length > 400) return err('Describe your picture in 3 to 400 characters.', 400);
      if (!(await isSafe(prompt, env))) return err('That idea is not allowed here. Try something friendly for all ages.', 400);
      if (!env.AI) return err('The image service is not set up on the server yet.', 500);
      const style = STYLES[body.style] || STYLES.Cartoon;
      let out;
      try {
        out = await env.AI.run('@cf/black-forest-labs/flux-1-schnell', { prompt: `${style}. ${prompt}. Family-friendly, suitable for all ages.`, steps: 4 });
      } catch { return err('The image service is busy. Please try again.', 502); }
      if (!out || !out.image) return err('No image came back. Please try again.', 502);
      await bump(env, id, 'i');
      return send({ image: 'data:image/jpeg;base64,' + out.image }, 200, { 'X-Plan': plan });
    }

    // ---------- Chat ----------
    if (!Array.isArray(body.messages) || JSON.stringify(body.messages).length > 30000) return err('Bad request', 400);
    const u = await used(env, id, 'c');
    if (u >= lim.chat)
      return err(`You have used today's ${lim.chat} ${plan} messages. Upgrade on the Plans page, or come back tomorrow.`, 429, { limit: true }, { 'X-Plan': plan, 'X-Remaining': '0' });
    await bump(env, id, 'c');
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.GROQ_API_KEY },
      body: JSON.stringify({
        model: env.MODEL || 'llama-3.3-70b-versatile',
        messages: body.messages.map(m => ({ role: String(m.role), content: String(m.content) })),
        stream: !!body.stream, temperature: 0.7, max_tokens: 1500
      })
    });
    return new Response(r.body, {
      status: r.status,
      headers: { ...cors, 'Content-Type': r.headers.get('Content-Type') || 'application/json', 'X-Plan': plan, 'X-Remaining': String(Math.max(0, lim.chat - u - 1)) }
    });
  }
};
