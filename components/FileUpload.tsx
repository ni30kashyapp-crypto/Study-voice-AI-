
import React, { useState } from 'react';
import { FileData } from '../types';

interface FileUploadProps {
  onFileProcessed: (fileData: FileData) => void;
}

declare const pdfjsLib: any;
declare const mammoth: any;
declare const XLSX: any;

const FileUpload: React.FC<FileUploadProps> = ({ onFileProcessed }) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const processFile = async (file: File): Promise<string> => {
    const fileName = file.name.toLowerCase();
    
    if (fileName.endsWith('.pdf')) {
      if (typeof pdfjsLib === 'undefined') throw new Error("PDF library not loaded.");
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
      const pdf = await loadingTask.promise;
      let text = `--- DOCUMENT: ${file.name} (PDF) ---\n`;
      const pagesToProcess = Math.min(pdf.numPages, 300); // Limit per file for performance
      
      for (let i = 1; i <= pagesToProcess; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        text += content.items.map((item: any) => item.str).join(' ') + '\n';
      }
      return text + '\n';

    } else if (fileName.endsWith('.docx')) {
      if (typeof mammoth === 'undefined') throw new Error("Word processing library not loaded.");
      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });
      return `--- DOCUMENT: ${file.name} (Word) ---\n${result.value}\n\n`;

    } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls') || fileName.endsWith('.csv')) {
      if (typeof XLSX === 'undefined') throw new Error("Excel processing library not loaded.");
      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(new Uint8Array(arrayBuffer), { type: 'array' });
      let text = `--- DOCUMENT: ${file.name} (Sheet) ---\n`;
      workbook.SheetNames.forEach((sheetName: string) => {
        const worksheet = workbook.Sheets[sheetName];
        text += `[Sheet: ${sheetName}]\n${XLSX.utils.sheet_to_csv(worksheet)}\n`;
      });
      return text + '\n';

    } else if (file.type.startsWith('text/') || fileName.endsWith('.txt')) {
      const text = await file.text();
      return `--- DOCUMENT: ${file.name} (Text) ---\n${text}\n\n`;
    }
    
    return `[Skipped unsupported file: ${file.name}]\n`;
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    setIsProcessing(true);
    setError(null);
    setProgress(0);

    try {
      let combinedContent = "";
      const totalFiles = files.length;
      
      for (let i = 0; i < totalFiles; i++) {
        const file = files[i];
        try {
          const content = await processFile(file);
          combinedContent += content;
        } catch (err: any) {
          console.warn(`Error processing ${file.name}:`, err);
          combinedContent += `[Error processing ${file.name}: ${err.message}]\n`;
        }
        setProgress(Math.round(((i + 1) / totalFiles) * 100));
      }

      onFileProcessed({
        name: totalFiles === 1 ? files[0].name : `Study Batch (${totalFiles} documents)`,
        content: combinedContent,
        type: totalFiles === 1 ? files[0].type : 'application/mixed-study-material'
      });
    } catch (err: any) {
      setError(err.message || 'Error processing files');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="w-full">
      <label className="flex flex-col items-center justify-center w-full h-44 border-2 border-dashed border-indigo-200 rounded-[2.5rem] cursor-pointer bg-gradient-to-br from-indigo-50/50 to-white hover:from-indigo-100/50 hover:to-indigo-50 transition-all group relative overflow-hidden">
        <div className="flex flex-col items-center justify-center pt-5 pb-6 z-10 text-center px-4">
          {isProcessing ? (
            <div className="flex flex-col items-center">
              <div className="relative w-16 h-16 mb-4">
                <svg className="absolute inset-0 w-full h-full text-indigo-100" viewBox="0 0 36 36">
                  <path stroke="currentColor" strokeWidth="3" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                </svg>
                <svg className="absolute inset-0 w-full h-full text-indigo-600 transition-all duration-300" viewBox="0 0 36 36" style={{ strokeDasharray: `${progress}, 100` }}>
                  <path stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center text-[10px] font-black text-indigo-700">{progress}%</div>
              </div>
              <p className="text-sm font-black text-indigo-800 tracking-tight uppercase">Bulk Analyzing documents...</p>
            </div>
          ) : (
            <>
              <div className="w-14 h-14 bg-white rounded-2xl shadow-md border border-indigo-100 flex items-center justify-center mb-4 group-hover:scale-110 group-hover:rotate-3 transition-all duration-300">
                <svg className="w-7 h-7 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                </svg>
              </div>
              <p className="mb-1 text-lg text-slate-800 font-black">Drop Your Material Here</p>
              <p className="text-xs text-slate-500 font-medium">Select one or many files at once (PDF, Word, Excel, TXT)</p>
            </>
          )}
        </div>
        <input 
          type="file" 
          className="hidden" 
          accept=".pdf,.docx,.xlsx,.xls,.csv,.txt" 
          multiple
          onChange={handleFileChange} 
          disabled={isProcessing}
        />
      </label>
      {error && (
        <div className="mt-4 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center text-red-700 text-sm font-bold shadow-sm animate-shake">
           {error}
        </div>
      )}
    </div>
  );
};

export default FileUpload;
