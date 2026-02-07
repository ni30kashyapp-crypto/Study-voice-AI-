
import React, { useState, useCallback } from 'react';
import Header from './components/Header';
import FileUpload from './components/FileUpload';
import VoiceSession from './components/VoiceSession';
import TranscriptionLog from './components/TranscriptionLog';
import { FileData, TranscriptionEntry, StudyMode } from './types';

const App: React.FC = () => {
  const [fileData, setFileData] = useState<FileData | null>(null);
  const [transcriptions, setTranscriptions] = useState<TranscriptionEntry[]>([]);
  const [studyMode, setStudyMode] = useState<StudyMode>(StudyMode.STANDARD);

  const handleFileProcessed = (data: FileData) => {
    setFileData(data);
    setTranscriptions([]);
  };

  const handleTranscriptionUpdate = useCallback((entry: TranscriptionEntry) => {
    setTranscriptions(prev => [...prev, entry]);
  }, []);

  return (
    <div className="min-h-screen pb-20 bg-slate-50/50">
      <Header />
      
      <main className="max-w-4xl mx-auto px-6 grid grid-cols-1 gap-8">
        {/* Mode Selector */}
        <section className="flex justify-center -mb-4">
          <div className="bg-white p-1.5 rounded-[2rem] shadow-xl border border-indigo-50 flex space-x-1">
            {[
              { id: StudyMode.STANDARD, label: 'Standard', icon: '🎓', color: 'indigo' },
              { id: StudyMode.EXAM, label: 'Exam Mode', icon: '🔥', color: 'rose' },
              { id: StudyMode.DEEP, label: 'Deep Mode', icon: '🧠', color: 'emerald' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setStudyMode(m.id)}
                className={`flex items-center space-x-2 px-6 py-3 rounded-[1.5rem] font-black text-sm transition-all duration-300 ${
                  studyMode === m.id 
                    ? `bg-${m.color}-600 text-white shadow-lg scale-105` 
                    : 'text-slate-400 hover:bg-slate-50'
                }`}
              >
                <span>{m.icon}</span>
                <span>{m.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* Step 1: Document Upload */}
        <section className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-200/60">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-black text-slate-800 flex items-center">
              <span className="bg-indigo-600 text-white w-8 h-8 rounded-full flex items-center justify-center text-sm mr-3">1</span>
              Upload Study Material
            </h2>
            {fileData && (
              <span className="px-3 py-1 bg-green-100 text-green-700 text-xs font-bold rounded-full border border-green-200 animate-pulse">
                MATERIAL READY
              </span>
            )}
          </div>
          
          <FileUpload onFileProcessed={handleFileProcessed} />
          
          {fileData && (
            <div className="mt-6 p-4 bg-slate-50 border border-slate-100 rounded-2xl flex items-center">
              <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center shadow-sm border border-slate-200 mr-4">
                <svg className="w-5 h-5 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-slate-800 truncate">{fileData.name}</p>
                <p className="text-xs text-slate-500">
                  {studyMode === StudyMode.EXAM ? 'Exam Intelligence Cross-Analyzing...' : 'Merged knowledge base ready.'}
                </p>
              </div>
              <button 
                onClick={() => setFileData(null)}
                className="ml-4 text-slate-400 hover:text-red-500 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
              </button>
            </div>
          )}
        </section>

        {/* Step 2: Voice Classroom */}
        <section className="relative">
          <div className="flex items-center mb-6">
            <h2 className="text-xl font-black text-slate-800 flex items-center">
              <span className="bg-indigo-600 text-white w-8 h-8 rounded-full flex items-center justify-center text-sm mr-3">2</span>
              Interactive Teaching Session
            </h2>
          </div>
          <VoiceSession 
            fileData={fileData} 
            studyMode={studyMode}
            onTranscriptionUpdate={handleTranscriptionUpdate} 
          />
          {!fileData && (
            <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px] rounded-[2rem] z-20 flex items-center justify-center">
               <div className="bg-white px-6 py-3 rounded-2xl shadow-xl border border-slate-100 flex items-center text-slate-600 font-bold animate-bounce">
                  <svg className="w-5 h-5 mr-3 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 10l7-7m0 0l7 7m-7-7v18"></path></svg>
                  Select one or more files to start
               </div>
            </div>
          )}
        </section>

        {/* Conversation Logs */}
        <section className="bg-white p-8 rounded-[2rem] shadow-sm border border-slate-200/60">
          <h2 className="text-xl font-black text-slate-800 mb-6 flex items-center">
             <svg className="w-6 h-6 mr-3 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"></path></svg>
             Study Notes & Transcript
          </h2>
          <TranscriptionLog entries={transcriptions} />
        </section>
      </main>

      <footer className="mt-12 text-center pb-10">
        <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">Powered by StudyVoice AI v2.1</p>
      </footer>
    </div>
  );
};

export default App;
