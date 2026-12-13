const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const fetchWithTimeout = async (url, timeoutMs = 2500) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const buildDescription = (form) => {
  const parts = [];
  if (form.organizador) parts.push(`Organiza: ${form.organizador}`);
  if (form.slogan) parts.push(form.slogan);
  else if (form.descripcion) parts.push(form.descripcion);
  if (form.fechaEvento) parts.push(form.fechaEvento);
  if (form.lugarEvento) parts.push(form.lugarEvento);

  const combined = parts.join(' • ').replace(/\s+/g, ' ').trim();
  if (!combined) return `Registro para ${form.titulo}`;
  return combined.length > 200 ? `${combined.slice(0, 197)}...` : combined;
};

export default async function handler(req, res) {
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const origin = `${proto}://${host}`;

  let slug = '';
  if (req.query?.slug) {
    slug = String(req.query.slug);
  } else if (req.url) {
    const match = req.url.match(/\/f\/([^/?#]+)/i);
    if (match) slug = decodeURIComponent(match[1]);
  }

  let html = '';
  try {
    const indexRes = await fetchWithTimeout(`${origin}/index.html`, 2500);
    if (indexRes.ok) {
      html = await indexRes.text();
    }
  } catch {
    // fallback handled below
  }

  if (!html) {
    res.status(500).send('Error cargando la aplicación');
    return;
  }

  let apiUrl = process.env.VITE_API_URL || process.env.API_URL || '';
  if (!apiUrl) {
    const metaMatch = html.match(/<meta\s+name="mpo-api-url"\s+content="([^"]+)"/i);
    if (metaMatch) {
      apiUrl = metaMatch[1];
    }
  }

  if (slug && apiUrl) {
    try {
      const cleanApi = apiUrl.replace(/\/+$/, '');
      const formRes = await fetchWithTimeout(
        `${cleanApi}/forms/publico/${encodeURIComponent(slug)}`,
        2500
      );
      if (formRes.ok) {
        const form = await formRes.json();
        if (form?.titulo) {
          const titleText = form.organizador
            ? `${form.titulo} | ${form.organizador}`
            : form.titulo;
          const descText = buildDescription(form);
          const pageUrl = `${origin}/f/${encodeURIComponent(form.slug || slug)}`;
          const imageUrl =
            form.imagenPortada && /^https?:\/\//i.test(form.imagenPortada)
              ? form.imagenPortada
              : '';

          const metaBlock = [
            `<title>${escapeHtml(titleText)}</title>`,
            `<meta name="description" content="${escapeHtml(descText)}" />`,
            `<meta property="og:type" content="website" />`,
            `<meta property="og:url" content="${escapeHtml(pageUrl)}" />`,
            `<meta property="og:title" content="${escapeHtml(form.titulo)}" />`,
            `<meta property="og:description" content="${escapeHtml(descText)}" />`,
            imageUrl ? `<meta property="og:image" content="${escapeHtml(imageUrl)}" />` : '',
            `<meta name="twitter:card" content="${imageUrl ? 'summary_large_image' : 'summary'}" />`,
            `<meta name="twitter:title" content="${escapeHtml(form.titulo)}" />`,
            `<meta name="twitter:description" content="${escapeHtml(descText)}" />`,
            imageUrl ? `<meta name="twitter:image" content="${escapeHtml(imageUrl)}" />` : ''
          ]
            .filter(Boolean)
            .join('\n    ');

          html = html
            .replace(/<title>[\s\S]*?<\/title>/i, '')
            .replace(/<meta\s+name="description"[^>]*>/gi, '')
            .replace(/<meta\s+property="og:[^"]+"[^>]*>/gi, '')
            .replace(/<meta\s+name="twitter:[^"]+"[^>]*>/gi, '')
            .replace('</head>', `    ${metaBlock}\n  </head>`);
        }
      }
    } catch {
      // Fall back to default SPA HTML if API is unreachable or times out
    }
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=120');
  res.status(200).send(html);
}
