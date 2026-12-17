// Chat proxy for Vercel. The key is the XAI_API_KEY environment variable.
// Set it in the Vercel project: Settings → Environment Variables. Do not put it in the app.

export const config = { runtime: 'edge' };

const MODEL = () => process.env.MODEL || 'grok-4.7';

function json(obj, status) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}

export default async function handler(req) {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (req.method !== 'POST') return json({ error: { message: 'Use POST' } }, 405);

  const key = process.env.XAI_API_KEY;
  if (!key) return json({ error: { message: 'The server is missing its XAI_API_KEY environment variable.' } }, 500);

  let body;
  try { body = await req.json(); } catch { return json({ error: { message: 'Bad JSON' } }, 400); }
  if (!Array.isArray(body.messages) || JSON.stringify(body.messages).length > 30000) {
    return json({ error: { message: 'Bad request' } }, 400);
  }

  const r = await fetch('https://api.x.ai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
    body: JSON.stringify({
      model: MODEL(),
      messages: body.messages.map(m => ({ role: String(m.role), content: String(m.content) })),
      stream: !!body.stream,
      temperature: 0.7,
      max_tokens: 1500
    })
  });

  return new Response(r.body, {
    status: r.status,
    headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/json' }
  });
}
