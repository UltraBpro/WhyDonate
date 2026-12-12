import { formatAmount, type Donation } from '@/lib/donations';

export default function DonationList({
  donations,
  error,
}: {
  donations: Donation[];
  error: string;
}) {
  return (
    <div className="w-full max-w-2xl mx-auto p-6">
      <h2 className="text-2xl font-bold mb-6 text-gray-800">Recently</h2>
      
      {error && (
        <div className="mb-4 p-4 bg-yellow-100 border border-yellow-400 text-yellow-700 rounded">
          {error}
        </div>
      )}

      {donations.length === 0 ? (
        <div className="text-center text-gray-500 py-8">
          No one yet. Be the first!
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
                    {new Date(donation.timestamp).toLocaleString('en-US')}
                  </p>
                </div>
                {donation.amount > 0 && (
                  <div className="text-right">
                    <span className="inline-block px-3 py-1 bg-green-100 text-green-800 rounded-full font-semibold">
                      {formatAmount(donation.amount)}
                    </span>
                  </div>
                )}
              </div>
              <p className="text-gray-700 leading-relaxed">
                &quot;{donation.message}&quot;
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
