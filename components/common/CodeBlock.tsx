import React from 'react';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';
import { ClipboardIcon } from '../icons/ClipboardIcon';
import { CheckIcon } from '../icons/CheckIcon';

interface CodeBlockProps {
  content: string;
  language: string;
}

export const CodeBlock: React.FC<CodeBlockProps> = ({ content, language }) => {
  const { isCopied, copy } = useCopyToClipboard();

  return (
    <div className="bg-slate-900/70 rounded-md group relative">
      <pre className="text-slate-300 p-4 rounded-md text-sm font-mono whitespace-pre-wrap break-all overflow-x-auto">
        <code className={`language-${language}`}>{content}</code>
      </pre>
      <button
        onClick={() => copy(content)}
        className="absolute top-2 right-2 p-1.5 bg-slate-700 rounded-md text-slate-400 hover:bg-slate-600 hover:text-slate-200 transition-all opacity-0 group-hover:opacity-100 focus:opacity-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
        aria-label="Copy to clipboard"
      >
        {isCopied ? (
          <CheckIcon className="w-5 h-5 text-green-400" />
        ) : (
          <ClipboardIcon className="w-5 h-5" />
        )}
      </button>
    </div>
  );
};