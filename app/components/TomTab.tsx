'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';

type ImageOption = {
  src: string;
  label: string;
};

function getRandomIndex(currentIndex: number, imageCount: number) {
  if (imageCount <= 1) return 0;

  let nextIndex = currentIndex;
  while (nextIndex === currentIndex) {
    nextIndex = Math.floor(Math.random() * imageCount);
  }

  return nextIndex;
}

export default function TomTab() {
  const [images, setImages] = useState<ImageOption[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;

    const loadImages = async () => {
      try {
        setLoading(true);
        setError('');

        const response = await fetch('/api/tom-images');
        if (!response.ok) {
          throw new Error('Failed to load images');
        }

        const data = (await response.json()) as ImageOption[];
        if (!isMounted) return;

        setImages(Array.isArray(data) ? data : []);
        setSelectedIndex((currentIndex) => {
          const imageCount = Array.isArray(data) ? data.length : 0;
          return imageCount > 0
            ? Math.floor(Math.random() * imageCount)
            : currentIndex;
        });
      } catch {
        if (!isMounted) return;

        setError('Could not read the /tom folder');
        setImages([]);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadImages();

    return () => {
      isMounted = false;
    };
  }, []);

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

        <div className="grid gap-8 lg:grid-cols-[1.2fr_0.8fr] items-center">
          <div className="flex items-center justify-center rounded-3xl bg-gradient-to-br from-blue-50 via-white to-slate-50 border border-blue-100 min-h-[320px] p-8">
            <div className="w-full max-w-sm aspect-square rounded-3xl bg-white shadow-lg shadow-blue-100 border border-slate-100 flex items-center justify-center p-10">
              {loading ? (
                <p className="text-slate-500">Loading image list...</p>
              ) : selectedImage ? (
                <Image
                  src={selectedImage.src}
                  alt={selectedImage.label}
                  width={320}
                  height={320}
                  className="max-h-full max-w-full object-contain"
                />
              ) : (
                <p className="text-slate-500 text-center">
                  No images found in the /tom folder.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-5">
            {error && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
                {error}
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
              <p className="text-sm text-slate-500 mb-1">Current image</p>
              <p className="text-lg font-semibold text-slate-900">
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
              disabled={loading || images.length === 0}
              className="w-full rounded-2xl bg-blue-600 px-5 py-3.5 text-white font-semibold shadow-lg shadow-blue-200 transition-transform duration-200 hover:-translate-y-0.5 hover:bg-blue-700"
            >
              Random another image
            </button>

            <button
              type="button"
              onClick={() => {
                void handleDownload();
              }}
              disabled={loading || images.length === 0}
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