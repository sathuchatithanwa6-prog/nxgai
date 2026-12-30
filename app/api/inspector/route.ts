import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const FILES = [
  'package.json',
  'next.config.mjs',
  'tsconfig.json',
  'app/layout.tsx',
  'app/page.tsx',
  'app/globals.css',
  'app/api/chat/route.ts',
  'app/api/inspector/route.ts',
];

export async function GET() {
  const root = process.cwd();
  const files = await Promise.all(FILES.map(async (relativePath) => {
    try {
      const absolute = path.resolve(root, relativePath);
      if (!absolute.startsWith(root + path.sep)) return { path: relativePath, available: false };
      const content = await readFile(absolute, 'utf8');
      return { path: relativePath, available: true, bytes: Buffer.byteLength(content) };
    } catch {
      return { path: relativePath, available: false };
    }
  }));

  return Response.json({
    service: 'nxgai-self-inspector',
    version: '1.0.0',
    website: {
      name: 'nxgai',
      origin: process.env.NEXT_PUBLIC_SITE_URL || null,
      runtime: 'Next.js server',
      browserAccess: 'server-side HTTP inspection; does not control a user’s local Chrome',
    },
    project: {
      framework: 'Next.js',
      language: 'TypeScript',
      chatEndpoint: '/api/chat',
      inspectorEndpoint: '/api/inspector',
      sourceFiles: files,
    },
    checkedAt: new Date().toISOString(),
  }, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
