'use client';

import { useState } from 'react';
import Image from 'next/image';
import type { TomImage } from '@/lib/tom-images';

function getRandomIndex(currentIndex: number, imageCount: number) {
  if (imageCount <= 1) return 0;

  let nextIndex = currentIndex;
  while (nextIndex === currentIndex) {
    nextIndex = Math.floor(Math.random() * imageCount);
  }

  return nextIndex;
}

export default function TomTab({ images }: { images: TomImage[] }) {
  const [selectedIndex, setSelectedIndex] = useState(() =>
    images.length > 0 ? Math.floor(Math.random() * images.length) : 0
  );

  const selectedImage = images[selectedIndex];

  const downloadOriginalFile = () => {
    if (!selectedImage) return;

    const link = document.createElement('a');
    link.href = selectedImage.src;
    link.download = selectedImage.label;
    link.rel = 'noopener noreferrer';
    link.click();
  };

  const handleDownload = async () => {
    if (!selectedImage) return;

    downloadOriginalFile();
  };

  return (
    <section className="max-w-3xl mx-auto bg-white/80 backdrop-blur rounded-3xl shadow-2xl shadow-blue-100 border border-white/70 overflow-hidden">
      <div className="p-8 sm:p-10">
        <div className="flex flex-col gap-3 mb-8">
          <p className="text-sm font-semibold uppercase tracking-[0.25em] text-blue-600">
            Tom
          </p>
          <h2 className="text-3xl font-bold text-gray-900">
            Randomly choose one available image
          </h2>
          <p className="text-gray-600 max-w-2xl">
            No upload. Tom randomly picks from every available image in the
            public/tom folder.
          </p>
        </div>

        <div className="grid gap-8 grid-cols-[minmax(0,1fr)] lg:grid-cols-[24rem_minmax(0,1fr)] items-center">
          <div className="flex items-center justify-center rounded-3xl bg-gradient-to-br from-blue-50 via-white to-slate-50 border border-blue-100 min-h-[320px] p-8">
            <div className="relative w-full max-w-80 aspect-square shrink-0 rounded-3xl bg-white shadow-lg shadow-blue-100 border border-slate-100">
              {selectedImage ? (
                <Image
                  src={selectedImage.src}
                  alt={selectedImage.label}
                  fill
                  sizes="320px"
                  className="object-contain p-10"
                />
              ) : (
                <p className="absolute inset-0 flex items-center justify-center p-10 text-slate-500 text-center">
                  No images found in the /tom folder.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-5">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <p className="text-sm text-slate-500 mb-1">Current image</p>
              <p
                className="text-lg font-semibold text-slate-900 truncate"
                title={selectedImage?.label}
              >
                {selectedImage?.label || 'Not selected'}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                setSelectedIndex((currentIndex) =>
                  getRandomIndex(currentIndex, images.length)
                )
              }
              disabled={images.length === 0}
              className="w-full rounded-2xl bg-blue-600 px-5 py-3.5 text-white font-semibold shadow-lg shadow-blue-200 transition-transform duration-200 hover:-translate-y-0.5 hover:bg-blue-700"
            >
              Random another image
            </button>

            <button
              type="button"
              onClick={() => {
                void handleDownload();
              }}
              disabled={images.length === 0}
              className="w-full rounded-2xl bg-emerald-600 px-5 py-3.5 text-white font-semibold shadow-lg shadow-emerald-200 transition-transform duration-200 hover:-translate-y-0.5 hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
            >
              Download image
            </button>

            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-5">
              <p className="text-sm font-semibold text-slate-700 mb-3">
                Available images ({images.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {images.map((option, index) => (
                  <button
                    key={option.src}
                    type="button"
                    onClick={() => setSelectedIndex(index)}
                    className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                      index === selectedIndex
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}