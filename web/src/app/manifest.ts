import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Clinic Queue', short_name: 'Clinic Queue', description: 'Book a clinic token and watch your turn live.', start_url: '/home', display: 'standalone',
    background_color: '#ffffff', theme_color: '#0b5d57',
    icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }]
  };
}
