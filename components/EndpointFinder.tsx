import React, { useState, useCallback } from 'react';
// FIX: Module '"../services/geminiService"' has no exported member 'findEndpoints'. Using 'performComprehensiveScan' instead.
import { performComprehensiveScan } from '../services/geminiService';
// FIX: Module '"../types"' has no exported member 'EndpointAnalysis'. Using 'ScanResult' instead.
import { ScanResult } from '../types';
import { Card } from './common/Card';
import { Spinner } from './common/Spinner';
// FIX: Import CodeBlock for consistent UI and added functionality.
import { CodeBlock } from './common/CodeBlock';

const EndpointFinder: React.FC = () => {
  const [url, setUrl] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  // FIX: Add loadingStage state to provide progress feedback to the user.
  const [loadingStage, setLoadingStage] = useState('');
  // FIX: Changed state type to ScanResult[] to match the new function's return type.
  const [results, setResults] = useState<ScanResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFind = useCallback(async () => {
    if (!url) {
      setError('Please enter a URL to scan.');
      return;
    }
    setLoading(true);
    setResults(null);
    setError(null);
    setLoadingStage('Initializing scan...');
    try {
      // FIX: Changed function call to the existing 'performComprehensiveScan'.
      // FIX: Pass setLoadingStage as the onProgress callback, which is a required argument.
      const data = await performComprehensiveScan(url, setLoadingStage);
      setResults(data);
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred.');
    } finally {
      setLoading(false);
      setLoadingStage('');
    }
  }, [url]);

  return (
    <div>
      <h2 className="text-2xl font-bold text-slate-100 mb-4">API Endpoint Finder</h2>
      <p className="text-slate-400 mb-6">Discover hidden API endpoints, potential payloads, and POCs for a given URL.</p>

      <div className="flex flex-col sm:flex-row gap-4 mb-8">
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="e.g., https://example.com"
          className="flex-grow bg-slate-900 border border-slate-600 rounded-md px-4 py-2 text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-500 transition-colors"
        />
        <button
          onClick={handleFind}
          disabled={loading}
          className="bg-cyan-500 text-slate-900 font-bold px-6 py-2 rounded-md hover:bg-cyan-400 transition-all duration-300 disabled:bg-slate-600 disabled:cursor-not-allowed flex items-center justify-center"
        >
          {loading ? <Spinner /> : 'Find Endpoints'}
        </button>
      </div>

      {error && (
        <div className="bg-red-900/50 border border-red-700 text-red-300 px-4 py-3 rounded-md mb-6">
          <p><span className="font-bold">Error:</span> {error}</p>
        </div>
      )}

      {loading && (
        <div className="text-center py-8">
          <div className="inline-block w-10 h-10 border-4 border-t-cyan-400 border-slate-600 rounded-full animate-spin"></div>
          {/* FIX: Display dynamic loading stage message. */}
          <p className="mt-4 text-slate-400">{loadingStage || 'Searching for endpoints... The AI is on the hunt.'}</p>
        </div>
      )}

      {results && (
        <div>
          <h3 className="text-xl font-semibold text-slate-200 mb-4">Discovered Endpoints for <span className="text-cyan-400 font-mono">{url}</span></h3>
          <div className="space-y-4">
            {/* FIX: Use endpoint.id for a stable key instead of index. */}
            {results.map((endpoint) => (
              // FIX: Display HTTP method in card title for better context.
              <Card key={endpoint.id} title={`${endpoint.method} ${endpoint.path}`}>
                <p className="text-slate-400 mb-4">{endpoint.description}</p>
                
                <h4 className="font-semibold text-slate-300 mb-2">Identified Vulnerability:</h4>
                <p className="text-amber-400 bg-slate-900/50 p-3 rounded-md font-medium mb-4">{endpoint.vulnerability}</p>

                <h4 className="font-semibold text-slate-300 mb-2">Sample Payload:</h4>
                {/* FIX: Replace pre/code with CodeBlock component for better UX. */}
                <CodeBlock content={endpoint.payload} language="json" />

                {/* FIX: Updated rendering to correctly display the 'poc' object which contains curl and steps. */}
                <div className="mt-4 pt-4 border-t border-slate-700">
                    <h4 className="font-semibold text-slate-300 mb-2">Proof of Concept</h4>
                    {/* FIX: Property 'description' does not exist on type 'poc'. This line was removed. */}
                    
                    <h5 className="font-medium text-slate-300 mt-4 mb-2">Curl Command:</h5>
                    {/* FIX: Replace pre/code with CodeBlock component for better UX. */}
                    <CodeBlock content={endpoint.poc.curl} language="bash" />

                    <h5 className="font-medium text-slate-300 mt-4 mb-2">Manual Steps:</h5>
                    <ul className="list-decimal list-inside space-y-2 text-slate-400">
                        {endpoint.poc.steps.map((step, i) => (
                        <li key={i}>{step}</li>
                        ))}
                    </ul>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default EndpointFinder;
