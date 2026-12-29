import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Organica AIsle',
    short_name: 'Organica AIsle',
    description: 'Organic vegetables and fruit from one verified store near you.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffe3b8',
    theme_color: '#ffe3b8',
    icons: [
      { src: '/brand/app-icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/brand/app-icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/brand/app-icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
