import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {
  const location = useLocation();
  const [isDark, setIsDark] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  const navItems = [
    { name: 'الرئيسية', path: '/', icon: '🏠' },
    { name: 'تحويل النص', path: '/generate', icon: '🎙️' },
    { name: 'السجل', path: '/history', icon: '📜' },
    { name: 'المفضلة', path: '/favorites', icon: '❤️' },
    { name: 'حسابي', path: '/profile', icon: '👤' },
  ];

  const isActive = (path: string) => location.pathname === path;

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-dark-bg text-gray-900 dark:text-dark-text overflow-hidden">
      
      {/* Sidebar (Desktop) */}
      <aside className="hidden md:flex flex-col w-64 bg-white dark:bg-dark-card border-l border-gray-200 dark:border-gray-700 shadow-sm z-10">
        <div className="p-6 flex items-center justify-between">
          <h1 className="text-2xl font-bold bg-gradient-to-r from-primary-600 to-secondary-500 bg-clip-text text-transparent">
            ناطق AI
          </h1>
        </div>

        <nav className="flex-1 px-4 space-y-2 mt-4">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                isActive(item.path)
                  ? 'bg-primary-50 dark:bg-primary-900/30 text-primary-600 dark:text-primary-500 font-semibold shadow-sm'
                  : 'hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-400'
              }`}
            >
              <span className="text-xl">{item.icon}</span>
              <span>{item.name}</span>
            </Link>
          ))}
        </nav>

        <div className="p-4 border-t border-gray-100 dark:border-gray-700">
           <button
            onClick={() => setIsDark(!isDark)}
            className="w-full flex items-center justify-center gap-2 p-2 rounded-lg bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
          >
            {isDark ? '☀️ الوضع النهاري' : '🌙 الوضع الليلي'}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full relative overflow-hidden">
        {/* Mobile Header */}
        <header className="md:hidden flex items-center justify-between p-4 bg-white dark:bg-dark-card shadow-sm z-20">
          <h1 className="text-xl font-bold text-primary-600">ناطق AI</h1>
          <button 
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-md bg-gray-100 dark:bg-gray-800"
          >
            {mobileMenuOpen ? '✖️' : '🍔'}
          </button>
        </header>

        {/* Mobile Menu Overlay */}
        {mobileMenuOpen && (
          <div className="md:hidden absolute inset-0 bg-white dark:bg-dark-bg z-30 p-6 flex flex-col gap-4">
             <div className="flex justify-end">
                <button onClick={() => setMobileMenuOpen(false)} className="text-2xl">✖️</button>
             </div>
             {navItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-lg py-3 border-b dark:border-gray-800 flex items-center gap-3"
                >
                   <span>{item.icon}</span> {item.name}
                </Link>
             ))}
             <button
                onClick={() => { setIsDark(!isDark); setMobileMenuOpen(false); }}
                className="mt-4 p-3 bg-gray-100 dark:bg-gray-800 rounded-lg text-center"
              >
                {isDark ? '☀️ الوضع النهاري' : '🌙 الوضع الليلي'}
              </button>
          </div>
        )}

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="max-w-5xl mx-auto">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
};

export default Layout;