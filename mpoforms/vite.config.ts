import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiUrl = env.VITE_API_URL || '';

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'inject-api-meta',
        transformIndexHtml(html) {
          if (!apiUrl) return html;
          return html.replace(
            '</head>',
            `    <meta name="mpo-api-url" content="${apiUrl.replace(/"/g, '&quot;')}" />\n  </head>`
          );
        }
      }
    ],
    server: {
      port: 5174
    }
  };
});
