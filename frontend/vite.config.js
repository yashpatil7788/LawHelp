import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
// https://vite.dev/config/
export default defineConfig({
  
  // The browser sees only availability flags. Credentials stay on the server.
  define: {
    'import.meta.env.LAWHELP_CHAT': Boolean(process.env.GOOGLE_API_KEY && process.env.PINECONE_API_KEY && process.env.PINECONE_INDEX_HOST),
    'import.meta.env.LAWHELP_PDF': Boolean(process.env.GOOGLE_API_KEY),
  },
  plugins: [react(),tailwindcss()],
  build: {
    outDir: '../public',
  },
})
