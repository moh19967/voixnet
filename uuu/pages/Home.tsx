import React from 'react';
import { Link } from 'react-router-dom';

const Home: React.FC = () => {
  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <div className="bg-gradient-to-l from-primary-600 to-primary-800 rounded-3xl p-8 md:p-12 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 max-w-2xl">
          <h1 className="text-4xl md:text-5xl font-bold mb-6 leading-tight">
            حول نصوصك إلى <span className="text-secondary-500 bg-white px-2 rounded-lg">صوت واقعي</span> بالذكاء الاصطناعي
          </h1>
          <p className="text-lg text-primary-100 mb-8 opacity-90">
            منصة ناطق تمكنك من توليد تعليق صوتي احترافي باللغة العربية الفصحى واللهجات المختلفة باستخدام أحدث تقنيات Gemini 2.0.
          </p>
          <div className="flex flex-wrap gap-4">
            <Link 
              to="/generate" 
              className="px-6 py-3 bg-white text-primary-700 rounded-xl font-bold hover:bg-primary-50 transition shadow-lg"
            >
              ابدأ الآن مجاناً 🎙️
            </Link>
            <Link 
              to="/history" 
              className="px-6 py-3 bg-primary-700/50 backdrop-blur-sm border border-primary-400 text-white rounded-xl font-medium hover:bg-primary-600 transition"
            >
              أرشيف التسجيلات
            </Link>
          </div>
        </div>
        
        {/* Decorative elements */}
        <div className="absolute left-0 bottom-0 opacity-10 transform translate-y-12 -translate-x-12">
            <svg width="400" height="400" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.66 9 5v6c0 1.66 1.34 3 3 3z"/>
                <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>
            </svg>
        </div>
      </div>

      {/* Features Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-dark-card p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
          <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center text-2xl mb-4">
            🤖
          </div>
          <h3 className="text-xl font-bold mb-2">أصوات واقعية</h3>
          <p className="text-gray-500 dark:text-gray-400">
            تكنولوجيا متطورة تحاكي الصوت البشري بدقة عالية مع دعم التشكيل والنطق الصحيح.
          </p>
        </div>
        <div className="bg-white dark:bg-dark-card p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
          <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-full flex items-center justify-center text-2xl mb-4">
            🎭
          </div>
          <h3 className="text-xl font-bold mb-2">تعدد الأساليب</h3>
          <p className="text-gray-500 dark:text-gray-400">
            تحكم في نبرة الصوت، السرعة، والمشاعر لتناسب المحتوى الخاص بك سواء كان وثائقي أو إعلاني.
          </p>
        </div>
        <div className="bg-white dark:bg-dark-card p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
          <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center text-2xl mb-4">
            ⚡
          </div>
          <h3 className="text-xl font-bold mb-2">سرعة فائقة</h3>
          <p className="text-gray-500 dark:text-gray-400">
            توليد فوري للنصوص الطويلة مع إمكانية التحميل بصيغة WAV عالية الجودة.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Home;