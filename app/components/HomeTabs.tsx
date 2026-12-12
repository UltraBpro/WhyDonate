'use client';

import { useState } from 'react';
import DonationForm from './donate/DonationForm';
import DonationList from './donate/DonationList';
import { useDonations } from './donate/useDonations';
import ShinyText from './effects/ShinyText';
import MagicRings from './effects/MagicRings';
import TomTab from './tom/TomTab';
import type { TomImage } from '@/lib/tom-images';

type ActiveTab = 'donate' | 'tom';

export default function HomeTabs({ tomImages }: { tomImages: TomImage[] }) {
  const { donations, error, refresh } = useDonations();
  const [activeTab, setActiveTab] = useState<ActiveTab>('donate');

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(59,130,246,0.14),_transparent_38%),linear-gradient(180deg,_#eff6ff_0%,_#ffffff_52%,_#f8fafc_100%)] py-8 px-4">
      <main className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-4">
            <ShinyText
              text="✨ Why donate"
              color="#059669"
              shineColor="#ffffff"
              speed={2}
              spread={100}
              direction="left"
            />
          </h1>

          <div className="inline-flex p-1 rounded-full bg-white/80 shadow-lg shadow-blue-100 border border-white/70 backdrop-blur">
            <button
              type="button"
              onClick={() => setActiveTab('donate')}
              className={`px-5 py-2.5 rounded-full text-sm font-semibold transition-all duration-200 ${
                activeTab === 'donate'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-200'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Donate
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('tom')}
              className={`px-5 py-2.5 rounded-full text-sm font-semibold transition-all duration-200 ${
                activeTab === 'tom'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-200'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              Tom
            </button>
          </div>
        </div>

        {activeTab === 'donate' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Form Section with Magic Rings Background */}
            <div className="flex justify-center relative">
              {/* Magic Rings Background */}
              <div className="absolute inset-0 opacity-30 rounded-2xl overflow-hidden">
                <MagicRings
                  color="#3b82f6"
                  colorTwo="#8b5cf6"
                  ringCount={5}
                  speed={0.8}
                  lineThickness={1.5}
                  opacity={0.4}
                  hoverScale={1.1}
                  followMouse={true}
                  mouseInfluence={0.15}
                />
              </div>

              {/* Form Content */}
              <div className="relative z-10">
                <DonationForm onSuccess={refresh} />
              </div>
            </div>

            {/* Stream Section */}
            <div className="bg-white/70 backdrop-blur rounded-2xl shadow-xl shadow-blue-100 border border-white/70">
              <DonationList donations={donations} error={error} />
            </div>
          </div>
        ) : (
          <TomTab images={tomImages} />
        )}
      </main>
    </div>
  );
}
