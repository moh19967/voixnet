import React, { useEffect, useState } from 'react';
import { getHistory, toggleFavorite, getFavorites } from '../services/storageService';
import { AudioRecord } from '../types';

const History: React.FC = () => {
  const [records, setRecords] = useState<AudioRecord[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    const [hist, favs] = await Promise.all([getHistory(), getFavorites()]);
    setRecords(hist);
    setFavorites(favs);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleFav = async (id: string) => {
    await toggleFavorite(id);
    await fetchData();
  };

  if (loading) return <div className="p-8 text-center text-gray-500">جاري تحميل السجل...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-bold">أرشيف التسجيلات</h2>
        <span className="text-sm bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 px-3 py-1 rounded-full">
          {records.length} تسجيل
        </span>
      </div>

      <div className="bg-white dark:bg-dark-card rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {records.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <div className="text-4xl mb-4">📂</div>
            <p>لا توجد تسجيلات سابقة.</p>
          </div>
        ) : (
          <table className="w-full text-right">
            <thead className="bg-gray-50 dark:bg-gray-800 text-gray-500 text-sm">
              <tr>
                <th className="p-4 font-medium">النص</th>
                <th className="p-4 font-medium">الصوت</th>
                <th className="p-4 font-medium">التاريخ</th>
                <th className="p-4 font-medium">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {records.map((record) => (
                <tr key={record.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition">
                  <td className="p-4 max-w-xs truncate text-gray-700 dark:text-gray-300">
                    {record.text}
                  </td>
                  <td className="p-4">
                    <span className="inline-flex items-center gap-1 text-xs font-mono bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 px-2 py-1 rounded">
                       {record.settings.voiceName}
                    </span>
                  </td>
                  <td className="p-4 text-sm text-gray-500" dir="ltr">
                    {new Date(record.date).toLocaleDateString('en-US')}
                  </td>
                  <td className="p-4 flex items-center gap-2">
                    <button 
                      onClick={() => handleFav(record.id)}
                      className={`p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 ${favorites.includes(record.id) ? 'text-red-500' : 'text-gray-400'}`}
                    >
                      {favorites.includes(record.id) ? '❤️' : '🤍'}
                    </button>
                    {/* Note: Playback from history would require re-fetching or storing blobs (limited by localstorage) */}
                    <button className="text-sm text-primary-600 hover:underline" disabled title="يتطلب تخزين سحابي">
                       تشغيل 🔒
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default History;