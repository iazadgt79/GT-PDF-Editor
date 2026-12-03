import React, { useState } from 'react';
import { X, FileText, FileSpreadsheet, Loader2, Download } from 'lucide-react';
import { convertPdfToWordDocx, convertPdfToExcelXlsx } from '../utils/pdfConvert';

export default function ConvertOfficeModal({ isOpen, mode = 'word', onClose, pdfProxy, fileName, onSaveExport }) {
  const [combineSheets, setCombineSheets] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState(0);

  if (!isOpen) return null;

  const isWord = mode === 'word';
  const baseName = (fileName || 'document').replace(/\.pdf$/i, '');

  const handleConvert = async () => {
    if (!pdfProxy) return;
    setIsConverting(true);
    setProgress(5);
    try {
      if (isWord) {
        const res = await convertPdfToWordDocx(pdfProxy, (pct) => setProgress(pct));
        await onSaveExport({
          bytes: res.bytes,
          defaultName: `${baseName}.docx`,
          filterName: 'Word Document',
          extensions: ['docx'],
          mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          msg: `PDF to Word সফল হয়েছে (${res.pageCount} পৃষ্ঠা, ${res.totalLines} লাইন)!`
        });
      } else {
        const res = await convertPdfToExcelXlsx(pdfProxy, { combineSheets }, (pct) => setProgress(pct));
        await onSaveExport({
          bytes: res.bytes,
          defaultName: `${baseName}.xlsx`,
          filterName: 'Excel Workbook',
          extensions: ['xlsx'],
          mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          msg: `PDF to Excel সফল হয়েছে (${res.pageCount} পৃষ্ঠা, ${res.totalRows} সারি)!`
        });
      }
      onClose();
    } catch (err) {
      alert('কনভার্ট করতে সমস্যা হয়েছে: ' + err.message);
    } finally {
      setIsConverting(false);
      setProgress(0);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-md shadow-2xl flex flex-col gap-4 text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-700 pb-3">
          <div className="flex items-center gap-2 font-bold text-lg text-white">
            {isWord ? (
              <FileText className="w-5 h-5 text-blue-400" />
            ) : (
              <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
            )}
            <span>{isWord ? 'PDF to Word (.docx)' : 'PDF to Excel (.xlsx)'}</span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="text-xs text-slate-300 bg-slate-900/70 px-3 py-2 rounded-lg border border-slate-700 truncate">
          ফাইল: <b className="text-white">{fileName}</b>
        </div>

        <p className="text-[11px] text-slate-400 bg-slate-900/50 border border-slate-700/60 px-3 py-2 rounded-lg leading-relaxed">
          {isWord
            ? '💡 সম্পূর্ণ লোকাল কনভার্টার: পিডিএফের সব পৃষ্ঠার হেডিং, প্যারাগ্রাফ ও পেজ ব্রেকসহ এডিটযোগ্য Microsoft Word (.docx) ফাইল তৈরি করবে। (স্ক্যান করা ছবি হলে আগে OCR দিয়ে সার্চেবল করুন।)'
            : '💡 সম্পূর্ণ লোকাল কনভার্টার: পিডিএফের সারি ও কলাম শনাক্ত করে Microsoft Excel (.xlsx) স্প্রেডশিট তৈরি করবে। (স্ক্যান করা ছবি হলে আগে OCR দিয়ে সার্চেবল করুন।)'}
        </p>

        {!isWord && (
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-300 block">শিট লেআউট (Worksheet Mode):</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCombineSheets(false)}
                className={`py-2 px-2 rounded-lg text-xs border font-semibold ${
                  !combineSheets ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                প্রতি পৃষ্ঠা আলাদা শিট
              </button>
              <button
                type="button"
                onClick={() => setCombineSheets(true)}
                className={`py-2 px-2 rounded-lg text-xs border font-semibold ${
                  combineSheets ? 'bg-emerald-600 border-emerald-500 text-white' : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                সব পৃষ্ঠা এক শিটে
              </button>
            </div>
          </div>
        )}

        {isConverting && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-blue-300">
              <span className="flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> কনভার্ট হচ্ছে...
              </span>
              <span className="font-mono">{progress}%</span>
            </div>
            <div className="w-full h-2 bg-slate-900 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${isWord ? 'bg-blue-500' : 'bg-emerald-500'}`}
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-700 pt-3">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-700">
            বাতিল
          </button>
          <button
            onClick={handleConvert}
            disabled={isConverting}
            className={`flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold text-white shadow-lg disabled:opacity-50 ${
              isWord ? 'bg-blue-600 hover:bg-blue-500' : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>{isWord ? 'Word (.docx) সেভ করুন' : 'Excel (.xlsx) সেভ করুন'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
