'use client';

import { useEffect, useState } from 'react';

interface Donation {
  id: string;
  name: string;
  message: string;
  amount: number;
  timestamp: number;
}

export default function DonationStream() {
  const [donations, setDonations] = useState<Donation[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchDonations = async () => {
      try {
        const response = await fetch('/api/donations');
        if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
          const data = await response.json();
          setDonations(Array.isArray(data) ? data : []);
          setError('');
        }
      } catch (err) {
        console.error('Error fetching donations:', err);
        setError('Lỗi kết nối');
      }
    };

    // Fetch immediately
    fetchDonations();

    // Poll for new donations every 2 seconds
    const interval = setInterval(fetchDonations, 2000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="w-full max-w-2xl mx-auto p-6">
      <h2 className="text-2xl font-bold mb-6 text-gray-800">Những lời cảm ơn gần đây</h2>
      
      {error && (
        <div className="mb-4 p-4 bg-yellow-100 border border-yellow-400 text-yellow-700 rounded">
          {error}
        </div>
      )}

      {donations.length === 0 ? (
        <div className="text-center text-gray-500 py-8">
          Chưa có lời cảm ơn nào. Hãy là người đầu tiên!
        </div>
      ) : (
        <div className="space-y-4">
          {donations.map((donation) => (
            <div
              key={donation.id}
              className="p-4 border-l-4 border-blue-500 bg-white rounded-lg shadow hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between mb-2">
                <div>
                  <h3 className="font-bold text-gray-800">{donation.name}</h3>
                  <p className="text-xs text-gray-500">
                    {new Date(donation.timestamp).toLocaleString('vi-VN')}
                  </p>
                </div>
                {donation.amount > 0 && (
                  <div className="text-right">
                    <span className="inline-block px-3 py-1 bg-green-100 text-green-800 rounded-full font-semibold">
                      ₫{donation.amount.toLocaleString('vi-VN')}
                    </span>
                  </div>
                )}
              </div>
              <p className="text-gray-700 leading-relaxed">
                "{donation.message}"
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
