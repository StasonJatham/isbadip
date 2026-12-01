import React, { useState, useCallback, useEffect } from 'react';
import SearchCard from '@/components/SearchCard';
import ThemeToggle from '@/components/ThemeToggle';
import Footer from '@/sections/Footer';

const App: React.FC = () => {
  const [currentHost, setCurrentHost] = useState<string>(
    () => new URLSearchParams(window.location.search).get('host') ?? ''
  );

  useEffect(() => {
    document.title = currentHost ? `${currentHost} – isbadip.com` : 'isbadip.com';
  }, [currentHost]);

  const handleHostChange = useCallback((host: string) => {
    setCurrentHost(host);
    const params = new URLSearchParams(window.location.search);
    if (host) params.set('host', host);
    else params.delete('host');
    const newUrl = `${window.location.pathname}${params.toString() ? '?' + params.toString() : ''}`;
    window.history.replaceState(null, '', newUrl);
  }, []);

  return (
    <div className="min-h-screen gradient-bg animate-gradient-shift" role="main">
      <div className="fixed top-4 right-4 z-50 flex items-center gap-2 animate-fade-up" style={{ animationDelay: '600ms', opacity: 0 }}>
        <ThemeToggle />
      </div>

      <section className="min-h-[100dvh] flex flex-col items-center justify-center px-5 sm:px-6 py-12" aria-label="IP reputation checker">
        <SearchCard onHostChange={handleHostChange} initialHost={currentHost} />

      </section>

      <Footer />
    </div>
  );
};

export default App;
