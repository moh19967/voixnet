import React, { useEffect, useState } from 'react';
import { getUserProfile } from '../services/storageService';
import { UserProfile as IUserProfile } from '../types';

const Profile: React.FC = () => {
  const [profile, setProfile] = useState<IUserProfile | null>(null);

  useEffect(() => {
    getUserProfile().then(setProfile);
  }, []);

  if (!profile) return <div>تحميل...</div>;

  const usagePercent = (profile.creditsUsed / profile.creditsLimit) * 100;

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <h2 className="text-2xl font-bold">الملف الشخصي</h2>
      
      <div className="bg-white dark:bg-dark-card p-8 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex items-center gap-6">
        <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-primary-500 to-secondary-500 flex items-center justify-center text-3xl text-white font-bold">
          {profile.name[0]}
        </div>
        <div>
          <h3 className="text-xl font-bold">{profile.name}</h3>
          <p className="text-gray-500">{profile.email}</p>
          <span className="inline-block mt-2 px-3 py-1 bg-yellow-100 text-yellow-800 text-xs font-bold rounded-full uppercase">
            {profile.subscriptionPlan} Plan
          </span>
        </div>
      </div>

      <div className="bg-white dark:bg-dark-card p-8 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
        <h3 className="text-lg font-bold mb-4">استهلاك الرصيد</h3>
        <div className="flex justify-between text-sm mb-2 text-gray-600 dark:text-gray-400">
          <span>المستخدم: {profile.creditsUsed} حرف</span>
          <span>الحد: {profile.creditsLimit} حرف</span>
        </div>
        <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-4 overflow-hidden">
          <div 
            className="bg-primary-600 h-4 rounded-full transition-all duration-1000"
            style={{ width: `${usagePercent}%` }}
          ></div>
        </div>
        <p className="mt-4 text-sm text-gray-500">
          يتم تجديد الرصيد في بداية كل شهر ميلادي.
        </p>
      </div>
    </div>
  );
};

export default Profile;