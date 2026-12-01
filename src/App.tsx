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

        <div className="mt-12 sm:mt-16 flex flex-col items-center text-text-muted animate-fade-up" style={{ animationDelay: '500ms', opacity: 0 }} aria-hidden="true">
          <span className="text-xs mb-2">Scroll for details</span>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="animate-bounce" style={{ animationDuration: '2s' }}>
            <path d="M5 8L10 13L15 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </section>

      <section className="w-full max-w-[720px] mx-auto px-5 sm:px-6 pb-4 sm:pb-6" aria-labelledby="service-explainer-heading">
        <div className="glass-card px-5 py-5 sm:px-6 sm:py-6">
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-text-muted mb-2">About the data</p>
          <h2 id="service-explainer-heading" className="text-base sm:text-lg font-medium text-text-primary tracking-tight mb-2">
            Honeypot-observed IP addresses
          </h2>
          <p className="text-sm sm:text-[15px] leading-6 text-text-secondary">
            Lookups run entirely in your browser against the public dataset in{' '}
            <a className="underline decoration-border-subtle underline-offset-2 hover:text-text-primary" href="https://github.com/StasonJatham/home-threat-intel" target="_blank" rel="noopener noreferrer">
              StasonJatham/home-threat-intel
            </a>
            . There is no API and no tracking. Download the raw JSON, CSV, or blocklist directly from that repository.
          </p>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default App;
