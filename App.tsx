import React, { useState } from 'react';
import VulnerabilityScanner from './components/VulnerabilityScanner';
import OriginIPFinder from './components/OriginIPFinder';
import { ShieldIcon } from './components/icons/ShieldIcon';
import { GlobeIcon } from './components/icons/GlobeIcon';

type Tab = 'vulnerability' | 'ip-finder';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>('vulnerability');

  const renderContent = () => {
    switch (activeTab) {
      case 'vulnerability':
        return <VulnerabilityScanner />;
      case 'ip-finder':
        return <OriginIPFinder />;
      default:
        return null;
    }
  };

  const TabButton = ({ tabName, label, icon }: { tabName: Tab, label: string, icon: React.ReactNode }) => (
    <button
      onClick={() => setActiveTab(tabName)}
      className={`flex items-center justify-center w-full px-4 py-3 text-sm font-medium rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:ring-offset-2 focus:ring-offset-slate-900
        ${activeTab === tabName ? 'bg-slate-700 text-cyan-400' : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200'}`}
      aria-current={activeTab === tabName ? 'page' : undefined}
    >
      {icon}
      <span className="ml-2">{label}</span>
    </button>
  );

  return (
    <div className="font-sans">
      <div className="container mx-auto p-4 md:p-8">
        <header className="text-center mb-8">
          <h1 className="text-4xl md:text-5xl font-bold text-cyan-400 font-mono tracking-tighter">CyberSleuth AI</h1>
          <p className="text-slate-400 mt-2 max-w-2xl mx-auto">An advanced AI-powered suite for web security analysis.</p>
        </header>

        <main>
          <div className="max-w-4xl mx-auto">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8 p-1 bg-slate-800/50 rounded-lg" role="tablist">
              <TabButton tabName="vulnerability" label="Comprehensive Scanner" icon={<ShieldIcon className="w-5 h-5" />} />
              <TabButton tabName="ip-finder" label="Origin IP Finder" icon={<GlobeIcon className="w-5 h-5" />} />
            </div>

            <div className="bg-slate-800/50 rounded-lg p-6 md:p-8 shadow-2xl shadow-cyan-500/10 min-h-[400px] transition-opacity duration-300">
              {renderContent()}
            </div>
          </div>
        </main>

        <footer className="text-center mt-12 text-slate-500 text-sm">
          <p>CyberSleuth AI &copy; 2024. For educational and professional research purposes only.</p>
        </footer>
      </div>
    </div>
  );
};

export default App;