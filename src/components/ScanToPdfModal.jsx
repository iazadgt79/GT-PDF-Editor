import React, { useState, useRef, useEffect } from 'react';
import { X, Camera, Upload, Trash2, RotateCw, Check, Sparkles, VideoOff } from 'lucide-react';
import { createPdfFromImages } from '../utils/pdfEngine';
import { applyScanFilterToDataUrl } from '../utils/pdfConvert';

export default function ScanToPdfModal({ isOpen, onClose, onCreated }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [filterMode, setFilterMode] = useState('magic'); // 'magic' | 'bw' | 'grayscale' | 'original'
  const [pageSize, setPageSize] = useState('a4');
  const [scans, setScans] = useState([]); // { id, rawUrl, filteredUrl }
  const [isBuilding, setIsBuilding] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
    }
    return () => stopCamera();
  }, [isOpen]);

  if (!isOpen) return null;

  const startCamera = async () => {
    setCameraError('');
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError('এই ডিভাইসে ক্যামেরা অ্যাক্সেস পাওয়া যায়নি। নিচের বাটন দিয়ে ছবি আপলোড করে স্ক্যান ফিল্টার ব্যবহার করুন।');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch (err) {
      setCameraError('ক্যামেরা চালু করা যায়নি (' + err.message + ')। ছবি আপলোড করেও ডকুমেন্ট স্ক্যান করতে পারবেন।');
    }
  };

  const captureFromCamera = async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    const rawUrl = canvas.toDataURL('image/jpeg', 0.92);
    const filteredUrl = await applyScanFilterToDataUrl(rawUrl, filterMode);
    setScans((prev) => [...prev, { id: `scan_${Date.now()}`, rawUrl, filteredUrl }]);
  };

  const handleUploadPhotos = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    for (const file of files) {
      const rawUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const filteredUrl = await applyScanFilterToDataUrl(rawUrl, filterMode);
      setScans((prev) => [...prev, { id: `scan_${Date.now()}_${Math.random()}`, rawUrl, filteredUrl }]);
    }
    e.target.value = '';
  };

  const handleChangeFilter = async (nextFilter) => {
    setFilterMode(nextFilter);
    if (!scans.length) return;
    const updated = await Promise.all(
      scans.map(async (s) => ({
        ...s,
        filteredUrl: await applyScanFilterToDataUrl(s.rawUrl, nextFilter)
      }))
    );
    setScans(updated);
  };

  const rotateScan = async (id) => {
    const target = scans.find((s) => s.id === id);
    if (!target) return;
    const rotatedRaw = await new Promise((resolve) => {
      const img = new window.Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.height;
        c.height = img.width;
        const ctx = c.getContext('2d');
        ctx.translate(c.width / 2, c.height / 2);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
        resolve(c.toDataURL('image/jpeg', 0.92));
      };
      img.src = target.rawUrl;
    });
    const filteredUrl = await applyScanFilterToDataUrl(rotatedRaw, filterMode);
    setScans((prev) => prev.map((s) => (s.id === id ? { ...s, rawUrl: rotatedRaw, filteredUrl } : s)));
  };

  const handleBuildPdf = async () => {
    if (!scans.length) return;
    setIsBuilding(true);
    try {
      const bytes = await createPdfFromImages(
        scans.map((s) => s.filteredUrl),
        { pageSize, orientation: 'portrait', margin: 16 }
      );
      stopCamera();
      onCreated(bytes, `scanned_document_${scans.length}p.pdf`, scans.length);
      setScans([]);
      onClose();
    } catch (err) {
      alert('স্ক্যান পিডিএফ তৈরি করতে সমস্যা হয়েছে: ' + err.message);
    } finally {
      setIsBuilding(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-3xl max-h-[90vh] shadow-2xl flex flex-col gap-4 text-slate-100 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-700 pb-3">
          <div className="flex items-center gap-2 font-bold text-lg text-white">
            <Camera className="w-5 h-5 text-emerald-400" />
            <span>Scan to PDF (ক্যামেরা / ডকুমেন্ট স্ক্যানার)</span>
          </div>
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <input
          type="file"
          ref={fileInputRef}
          onChange={handleUploadPhotos}
          accept="image/png,image/jpeg,image/webp"
          multiple
          className="hidden"
        />

        {/* Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {!cameraActive ? (
              <button
                onClick={startCamera}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow"
              >
                <Camera className="w-4 h-4" />
                <span>ক্যামেরা চালু করুন</span>
              </button>
            ) : (
              <>
                <button
                  onClick={captureFromCamera}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow animate-pulse"
                >
                  <Camera className="w-4 h-4" />
                  <span>ছবি তুলুন (Capture)</span>
                </button>
                <button
                  onClick={stopCamera}
                  className="flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs text-slate-200"
                >
                  <VideoOff className="w-3.5 h-3.5" />
                  <span>বন্ধ</span>
                </button>
              </>
            )}

            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold border border-slate-600"
            >
              <Upload className="w-3.5 h-3.5 text-cyan-400" />
              <span>ছবি থেকে স্ক্যান</span>
            </button>
          </div>

          {/* Document Enhancement Filter */}
          <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-700">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 ml-1" />
            {[
              { id: 'magic', label: 'Magic Scan' },
              { id: 'bw', label: 'সাদা-কালো' },
              { id: 'grayscale', label: 'গ্রেস্কেল' },
              { id: 'original', label: 'অরিজিনাল' }
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => handleChangeFilter(f.id)}
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition ${
                  filterMode === f.id ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {cameraError && (
          <div className="text-xs text-amber-200 bg-amber-950/60 border border-amber-600/50 px-3 py-2 rounded-lg">
            {cameraError}
          </div>
        )}

        {/* Camera Preview + Scanned Pages Grid */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4 min-h-[220px]">
          {cameraActive && (
            <div className="bg-black rounded-xl border border-slate-700 overflow-hidden flex items-center justify-center min-h-[220px]">
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-full max-h-[300px] object-contain" />
            </div>
          )}

          <div className={`${cameraActive ? '' : 'md:col-span-2'} bg-slate-900/70 rounded-xl border border-slate-700 p-3`}>
            <div className="flex items-center justify-between mb-2 text-xs text-slate-400">
              <span>স্ক্যান করা পৃষ্ঠাসমূহ ({scans.length}টি)</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(e.target.value)}
                className="bg-slate-800 border border-slate-700 rounded px-2 py-1 text-[11px] text-white outline-none"
              >
                <option value="a4">A4 পেজ</option>
                <option value="letter">US Letter</option>
                <option value="fit">অরিজিনাল মাপ</option>
              </select>
            </div>

            {scans.length === 0 ? (
              <div className="h-44 flex flex-col items-center justify-center text-slate-500 text-xs text-center gap-1.5">
                <Camera className="w-8 h-8 opacity-40" />
                <span>ক্যামেরা দিয়ে ডকুমেন্টের ছবি তুলুন অথবা ছবি আপলোড করুন।</span>
                <span className="text-[10px] text-slate-600">Magic Scan ফিল্টার কাগজের ব্যাকগ্রাউন্ড সাদা ও লেখা ঝকঝকে করে।</span>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto">
                {scans.map((s, idx) => (
                  <div key={s.id} className="bg-slate-800 border border-slate-700 rounded-lg p-1.5 flex flex-col gap-1.5">
                    <div className="h-28 bg-white rounded overflow-hidden flex items-center justify-center">
                      <img src={s.filteredUrl} alt={`Scan ${idx + 1}`} className="max-h-full max-w-full object-contain" />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-300 px-1">
                      <span>পৃষ্ঠা {idx + 1}</span>
                      <div className="flex items-center gap-1">
                        <button onClick={() => rotateScan(s.id)} className="p-0.5 hover:text-blue-400" title="৯০° ঘোরান">
                          <RotateCw className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setScans((prev) => prev.filter((x) => x.id !== s.id))}
                          className="p-0.5 hover:text-red-400"
                          title="মুছুন"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-700 pt-3">
          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="px-4 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-700"
          >
            বাতিল
          </button>
          <button
            onClick={handleBuildPdf}
            disabled={!scans.length || isBuilding}
            className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg disabled:opacity-40"
          >
            <Check className="w-4 h-4" />
            <span>{isBuilding ? 'PDF তৈরি হচ্ছে...' : `${scans.length}টি স্ক্যান দিয়ে PDF বানান`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
