'use client';

import { useState } from 'react';
import DonationForm from './components/DonationForm';
import DonationStream from './components/DonationStream';
import ShinyText from './components/ShinyText';
import MagicRings from './components/MagicRings';

export default function Home() {
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-white py-12 px-4">
      <main className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">
            <ShinyText 
              text="✨ Hỗ trợ chúng tôi"
              color="#059669"
              shineColor="#ffffff"
              speed={2}
              spread={100}
              direction="left"
            />
          </h1>
          <p className="text-gray-600 text-lg">
            Chia sẻ lời cảm ơn và hỗ trợ của bạn
          </p>
        </div>

        {/* Main Container */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Form Section with Magic Rings Background */}
          <div className="flex justify-center relative">
            {/* Magic Rings Background */}
            <div className="absolute inset-0 opacity-30 rounded-lg overflow-hidden">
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
              <DonationForm 
                onSuccess={() => setRefreshKey(prev => prev + 1)}
              />
            </div>
          </div>

          {/* Stream Section */}
          <div>
            <DonationStream key={refreshKey} />
          </div>
        </div>
      </main>
    </div>
  );
}
