import { NextResponse } from 'next/server';
import { readdir } from 'fs/promises';
import path from 'path';

const imageExtensions = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.jfif']);

export const runtime = 'nodejs';

export async function GET() {
  try {
    const tomDir = path.join(process.cwd(), 'public', 'tom');
    const entries = await readdir(tomDir, { withFileTypes: true });

    const images = entries
      .filter((entry) => entry.isFile())
      .map((entry) => {
        const extension = path.extname(entry.name).toLowerCase();
        return imageExtensions.has(extension)
          ? {
              src: `/tom/${encodeURIComponent(entry.name)}`,
              label: entry.name,
            }
          : null;
      })
      .filter((image): image is { src: string; label: string } => image !== null)
      .sort((first, second) => first.label.localeCompare(second.label));

    return NextResponse.json(images, {
      headers: {
        'Cache-Control': 'no-cache',
      },
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Could not read /public/tom' },
      { status: 500 }
    );
  }
}