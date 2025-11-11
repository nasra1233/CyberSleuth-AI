import React, { useState, useCallback, useMemo } from 'react';
import { findOriginIP } from '../services/geminiService';
import { OriginIPResult, Feedback } from '../types';
import { Card } from './common/Card';
import { Spinner } from './common/Spinner';
import { CodeBlock } from './common/CodeBlock';
import { GlobeIcon } from './icons/GlobeIcon';
import { DownloadIcon } from './icons/DownloadIcon';
import { ThumbsUpIcon } from './icons/ThumbsUpIcon';
import { ThumbsDownIcon } from './icons/ThumbsDownIcon';

type Status = 'idle' | 'loading' | 'success' | 'error';

const DOMAIN_REGEX = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/;

const ConfidenceBadge: React.FC<{ confidence: 'High' | 'Medium' | 'Low' }> = ({ confidence }) => {
    const confidenceStyles = {
        High: 'bg-red-500 text-red-100',
        Medium: 'bg-yellow-500 text-yellow-100',
        Low: 'bg-green-500 text-green-100',
    };
    return (
        <span className={`px-2 py-1 text-xs font-bold rounded-full ${confidenceStyles[confidence]}`}>
            {confidence} Confidence
        </span>
    );
};

const OriginIPFinder: React.FC = () => {
  const [domain, setDomain] = useState<string>('');
  const [status, setStatus] = useState<Status>('idle');
  const [loadingStage, setLoadingStage] = useState('');
  const [result, setResult] = useState<OriginIPResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | undefined>();

  const isDomainValid = useMemo(() => DOMAIN_REGEX.test(domain), [domain]);

  const handleFindIP = useCallback(async () => {
    if (!isDomainValid) return;
    
    setStatus('loading');
    setResult(null);
    setError(null);
    setLoadingStage('Initializing search...');

    const feedbackPayload = feedback === 'bad' ? { good: [], bad: result ? [result] : [] } : undefined;

    try {
      const data = await findOriginIP(domain, setLoadingStage, feedbackPayload);
      setResult(data);
      setStatus('success');
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred.');
      setStatus('error');
    } finally {
        setLoadingStage('');
    }
  }, [domain, isDomainValid, result, feedback]);
  
  const downloadResults = () => {
    if (!result) return;
    const dataStr = JSON.stringify({ domain, result }, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const link = document.createElement('a');
    link.setAttribute('href', dataUri);
    link.setAttribute('download', `origin-ip-${domain.replace(/[^a-z0-9]/gi, '_')}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };
  
  const handleFeedback = (newFeedback: Feedback) => {
      setFeedback(prev => prev === newFeedback ? undefined : newFeedback);
  };

  const renderContent = () => {
    switch (status) {
      case 'loading':
        return (
          <div className="text-center py-8">
            <div className="inline-block w-10 h-10 border-4 border-t-cyan-400 border-slate-600 rounded-full animate-spin"></div>
            <p className="mt-4 text-slate-400">{loadingStage || 'Searching...'}</p>
          </div>
        );
      case 'error':
        return (
          <div aria-live="polite" className="bg-red-900/50 border border-red-700 text-red-300 px-4 py-3 rounded-md">
            <p><span className="font-bold">Error:</span> {error}</p>
          </div>
        );
      case 'success':
        if (!result) return null;
        return (
          <div>
            <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-semibold text-slate-200">Search Results for <span className="text-cyan-400 font-mono">{domain}</span></h3>
                <button onClick={downloadResults} className="flex items-center gap-2 px-3 py-2 text-sm bg-slate-700 hover:bg-slate-600 rounded-md font-medium">
                    <DownloadIcon className="w-4 h-4" /> Download Result
                </button>
            </div>
            <Card title="Most Likely Origin IP Address">
              <div className="flex justify-end mb-4">
                <ConfidenceBadge confidence={result.confidence} />
              </div>
              <CodeBlock content={result.ipAddress} language="text" />
              
              <h4 className="font-semibold text-slate-300 mt-4 mb-2">Discovery Notes:</h4>
              <p className="text-slate-400 bg-slate-700/50 p-3 rounded-md mb-4 text-sm">{result.notes}</p>

              <h4 className="font-semibold text-slate-300 mt-4 mb-2">Corroborating Evidence:</h4>
              <p className="text-slate-400 bg-slate-700/50 p-3 rounded-md mb-4 text-sm">{result.evidence}</p>
              
              <h4 className="font-semibold text-slate-300 mt-4 mb-2">Final Verification Summary:</h4>
              <p className="text-slate-300 bg-slate-900/50 p-3 rounded-md font-medium text-sm">{result.verificationSummary}</p>

              <div className="flex items-center justify-end gap-2 mt-4 pt-4 border-t border-slate-700">
                <span className="text-xs text-slate-400">Was this result correct?</span>
                <button onClick={() => handleFeedback('good')} className={`p-1.5 rounded-full ${feedback === 'good' ? 'bg-green-500/20 text-green-400' : 'hover:bg-slate-700'}`}><ThumbsUpIcon className="w-4 h-4" /></button>
                <button onClick={() => handleFeedback('bad')} className={`p-1.5 rounded-full ${feedback === 'bad' ? 'bg-red-500/20 text-red-400' : 'hover:bg-slate-700'}`}><ThumbsDownIcon className="w-4 h-4" /></button>
              </div>
            </Card>
          </div>
        );
      case 'idle':
      default:
        return (
            <div className="text-center py-16 text-slate-500">
                <GlobeIcon className="w-16 h-16 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-slate-300">Ready to Search</h3>
                <p className="mt-2">Enter a domain name to begin a multi-layer IP analysis.</p>
            </div>
        );
    }
  };

  return (
    <div>
      <h2 className="text-2xl font-bold text-slate-100 mb-4">Origin IP Finder</h2>
      <p className="text-slate-400 mb-6">Uses a multi-layer AI pipeline, starting with live reconnaissance, to find and verify the origin server IP behind a CDN or proxy.</p>

      <div className="flex flex-col sm:flex-row gap-4 mb-8">
        <input
          type="text"
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          placeholder="e.g., example.com"
          className={`flex-grow bg-slate-900 border border-slate-600 rounded-md px-4 py-2 text-slate-200 focus:outline-none focus:ring-2 transition-colors ${isDomainValid ? 'focus:ring-cyan-500' : 'focus:ring-red-500'}`}
        />
        <button
          onClick={handleFindIP}
          disabled={status === 'loading' || !isDomainValid}
          className="bg-cyan-500 text-slate-900 font-bold px-6 py-2 rounded-md hover:bg-cyan-400 transition-all duration-300 disabled:bg-slate-600 disabled:cursor-not-allowed disabled:text-slate-400 flex items-center justify-center"
        >
          {status === 'loading' ? <Spinner /> : 'Find IP'}
        </button>
      </div>

      {renderContent()}
    </div>
  );
};

export default OriginIPFinder;