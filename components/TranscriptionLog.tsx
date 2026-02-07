
import React, { useEffect, useRef } from 'react';
import { TranscriptionEntry } from '../types';

interface TranscriptionLogProps {
  entries: TranscriptionEntry[];
}

const TranscriptionLog: React.FC<TranscriptionLogProps> = ({ entries }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [entries]);

  if (entries.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center border border-slate-200 rounded-xl bg-slate-50/50">
        <p className="text-slate-400 italic">No conversation yet. Start the session to see the transcript.</p>
      </div>
    );
  }

  return (
    <div 
      ref={scrollRef}
      className="h-96 overflow-y-auto space-y-4 p-4 border border-slate-200 rounded-xl bg-white scroll-smooth"
    >
      {entries.map((entry, idx) => (
        <div 
          key={idx} 
          className={`flex ${entry.role === 'user' ? 'justify-end' : 'justify-start'}`}
        >
          <div className={`max-w-[80%] rounded-2xl px-4 py-2 ${
            entry.role === 'user' 
              ? 'bg-indigo-600 text-white rounded-tr-none' 
              : 'bg-slate-100 text-slate-800 rounded-tl-none'
          }`}>
            <div className="text-[10px] uppercase tracking-wider font-bold opacity-70 mb-1">
              {entry.role === 'user' ? 'You' : 'AI Tutor'}
            </div>
            <p className="text-sm leading-relaxed">{entry.text}</p>
          </div>
        </div>
      ))}
    </div>
  );
};

export default TranscriptionLog;
