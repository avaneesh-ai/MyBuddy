// Image Studio for Vercel. Uses the same XAI_API_KEY environment variable as chat.

export const config = { runtime: 'edge' };

const STYLES = {
  'Cartoon': 'colorful cartoon illustration',
  'Watercolor': 'soft watercolor painting',
  'Pixel art': 'retro pixel art',
  'Realistic': 'realistic photo',
  'Sticker': 'cute die-cut sticker design with a white border',
  'Logo': 'clean modern vector logo, simple shapes'
};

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
  const prompt = String(body.prompt || '').trim();
  if (prompt.length < 3 || prompt.length > 400) return json({ error: { message: 'Describe your picture in 3 to 400 characters.' } }, 400);

  const style = STYLES[body.style] || STYLES.Cartoon;
  const r = await fetch('https://api.x.ai/v1/images/generations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
    body: JSON.stringify({
      model: process.env.IMAGE_MODEL || 'grok-imagine-image-2.0',
      prompt: `${style}. ${prompt}. Family-friendly, suitable for all ages.`,
      n: 1,
      response_format: 'b64_json'
    })
  });

  let j = {};
  try { j = await r.json(); } catch { /* ignore */ }
  if (!r.ok) return json({ error: { message: (j.error && j.error.message) || 'The image service is busy. Please try again.' } }, r.status || 502);
  const pic = j.data && j.data[0];
  if (!pic || !pic.b64_json) return json({ error: { message: 'No image came back. Please try again.' } }, 502);
  const mime = pic.mime_type || 'image/jpeg';
  return json({ image: `data:${mime};base64,${pic.b64_json}` });
}
