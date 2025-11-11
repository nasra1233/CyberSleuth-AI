
import React from 'react';

interface CardProps {
  title: string;
  children: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({ title, children }) => {
  return (
    <div className="bg-slate-800/70 border border-slate-700 rounded-lg shadow-lg overflow-hidden transition-all hover:border-cyan-500/50">
      <div className="px-6 py-4 bg-slate-700/50">
        <h3 className="text-lg font-bold text-cyan-400">{title}</h3>
      </div>
      <div className="p-6">
        {children}
      </div>
    </div>
  );
};
