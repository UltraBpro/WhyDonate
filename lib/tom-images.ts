import { readdir } from 'node:fs/promises';

export type TomImage = { src: string; label: string };

export const TOM_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.gif', '.webp'];

export function filterTomImages(fileNames: string[]): TomImage[] {
  return fileNames
    .filter((name) => {
      const dot = name.lastIndexOf('.');
      return dot >= 0 && TOM_EXTENSIONS.includes(name.slice(dot).toLowerCase());
    })
    .map((name) => ({ src: `/tom/${encodeURIComponent(name)}`, label: name }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export async function listTomImages(dir: string): Promise<TomImage[]> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    return filterTomImages(entries.filter((e) => e.isFile()).map((e) => e.name));
  } catch {
    return [];
  }
}
