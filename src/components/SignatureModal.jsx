import React, { useRef, useState, useEffect } from 'react';
import { X, Check, RotateCcw, PenTool, Type, Upload, Trash2 } from 'lucide-react';

const SAVED_SIGS_KEY = 'pdf_pro_saved_signatures_v1';

export default function SignatureModal({ isOpen, onClose, onSave }) {
  const canvasRef = useRef(null);
  const uploadRef = useRef(null);

  const [tab, setTab] = useState('draw'); // 'draw' | 'type' | 'upload'
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);
  const [color, setColor] = useState('#0f172a');
  const [typedName, setTypedName] = useState('');
  const [typedFont, setTypedFont] = useState('cursive');
  const [uploadedUrl, setUploadedUrl] = useState('');
  const [savedSigs, setSavedSigs] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(SAVED_SIGS_KEY) || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (isOpen && canvasRef.current && tab === 'draw') {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setHasDrawn(false);
    }
  }, [isOpen, tab]);

  if (!isOpen) return null;

  const persistSignature = (dataUrl) => {
    try {
      const next = [dataUrl, ...savedSigs.filter((s) => s !== dataUrl)].slice(0, 4);
      setSavedSigs(next);
      localStorage.setItem(SAVED_SIGS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
  };

  const deleteSavedSig = (url) => {
    const next = savedSigs.filter((s) => s !== url);
    setSavedSigs(next);
    localStorage.setItem(SAVED_SIGS_KEY, JSON.stringify(next));
  };

  const startDrawing = (e) => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    ctx.beginPath();
    ctx.moveTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    setIsDrawing(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(e.clientX - rect.left, e.clientY - rect.top);
    ctx.stroke();
    setHasDrawn(true);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  const handleUploadChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setUploadedUrl(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    let finalUrl = '';
    if (tab === 'draw') {
      if (!hasDrawn) return;
      finalUrl = canvasRef.current.toDataURL('image/png');
    } else if (tab === 'type') {
      if (!typedName.trim()) return;
      const c = document.createElement('canvas');
      c.width = 450;
      c.height = 140;
      const ctx = c.getContext('2d');
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fontMap = {
        cursive: 'italic 54px "Brush Script MT", "Segoe Script", cursive',
        serif: 'italic 44px "Georgia", serif',
        clean: 'bold 40px "Segoe UI", sans-serif'
      };
      ctx.font = fontMap[typedFont] || fontMap.cursive;
      ctx.fillText(typedName.trim(), c.width / 2, c.height / 2);
      finalUrl = c.toDataURL('image/png');
    } else if (tab === 'upload') {
      if (!uploadedUrl) return;
      finalUrl = uploadedUrl;
    }

    if (finalUrl) {
      persistSignature(finalUrl);
      onSave(finalUrl);
      onClose();
    }
  };

  const canSubmit =
    (tab === 'draw' && hasDrawn) ||
    (tab === 'type' && typedName.trim().length > 0) ||
    (tab === 'upload' && Boolean(uploadedUrl));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 w-full max-w-lg shadow-2xl flex flex-col gap-4 text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-700 pb-3">
          <div className="flex items-center gap-2 text-white font-semibold text-lg">
            <PenTool className="w-5 h-5 text-blue-400" />
            <span>ডিজিটাল স্বাক্ষর (Digital Signature)</span>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1 rounded-md hover:bg-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-3 gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-700">
          {[
            { id: 'draw', label: 'আঁকুন (Draw)', icon: PenTool },
            { id: 'type', label: 'টাইপ (Type)', icon: Type },
            { id: 'upload', label: 'আপলোড (Image)', icon: Upload }
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
                  tab === t.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {tab === 'draw' && (
          <div className="space-y-2">
            <div className="relative border-2 border-dashed border-slate-600 rounded-xl bg-white overflow-hidden cursor-crosshair">
              <canvas
                ref={canvasRef}
                width={450}
                height={160}
                className="w-full h-[160px]"
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={() => setIsDrawing(false)}
                onMouseLeave={() => setIsDrawing(false)}
              />
              <div className="absolute bottom-2 left-4 text-[10px] text-slate-400 pointer-events-none select-none">
                ✕ এখানে স্বাক্ষর আঁকুন
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">কালি:</span>
                {['#0f172a', '#1e40af', '#b91c1c'].map((c) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className={`w-5 h-5 rounded-full border-2 ${color === c ? 'border-white scale-110' : 'border-slate-500'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <button
                onClick={clearCanvas}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs text-slate-200"
              >
                <RotateCcw className="w-3 h-3" />
                <span>মুছুন</span>
              </button>
            </div>
          </div>
        )}

        {tab === 'type' && (
          <div className="space-y-3">
            <input
              type="text"
              value={typedName}
              onChange={(e) => setTypedName(e.target.value)}
              placeholder="আপনার নাম লিখুন (যেমন: Rafiqul Islam)"
              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
            />
            <div className="h-28 bg-white rounded-xl border border-slate-600 flex items-center justify-center px-4 overflow-hidden">
              <span
                style={{
                  color,
                  fontSize: '36px',
                  fontStyle: typedFont !== 'clean' ? 'italic' : 'normal',
                  fontFamily:
                    typedFont === 'cursive'
                      ? '"Brush Script MT", "Segoe Script", cursive'
                      : typedFont === 'serif'
                      ? 'Georgia, serif'
                      : '"Segoe UI", sans-serif'
                }}
              >
                {typedName || 'Your Signature'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex gap-1.5">
                {[
                  { id: 'cursive', label: 'ক্যালিগ্রাফি' },
                  { id: 'serif', label: 'ক্লাসিক' },
                  { id: 'clean', label: 'মডার্ন' }
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setTypedFont(f.id)}
                    className={`px-2.5 py-1 rounded text-xs border ${
                      typedFont === f.id ? 'bg-blue-600 border-blue-500 text-white' : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                {['#0f172a', '#1e40af', '#b91c1c'].map((c) => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className={`w-5 h-5 rounded-full border-2 ${color === c ? 'border-white scale-110' : 'border-slate-500'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'upload' && (
          <div className="space-y-3">
            <input
              type="file"
              ref={uploadRef}
              onChange={handleUploadChange}
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
            />
            <div
              onClick={() => uploadRef.current?.click()}
              className="h-36 bg-white/95 rounded-xl border-2 border-dashed border-slate-500 flex flex-col items-center justify-center cursor-pointer hover:bg-white transition p-3"
            >
              {uploadedUrl ? (
                <img src={uploadedUrl} alt="Uploaded signature" className="max-h-full max-w-full object-contain" />
              ) : (
                <div className="text-slate-600 text-xs flex flex-col items-center gap-1.5">
                  <Upload className="w-6 h-6 text-blue-600" />
                  <span>স্বাক্ষরের PNG/JPG ছবি আপলোড করতে ক্লিক করুন</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Saved Recent Signatures */}
        {savedSigs.length > 0 && (
          <div className="border-t border-slate-700 pt-2.5 space-y-1.5">
            <span className="text-[11px] text-slate-400 font-semibold">সংরক্ষিত স্বাক্ষর (১-ক্লিকে ব্যবহার করুন):</span>
            <div className="grid grid-cols-4 gap-2">
              {savedSigs.map((sig, i) => (
                <div
                  key={i}
                  onClick={() => {
                    onSave(sig);
                    onClose();
                  }}
                  className="relative group h-12 bg-white rounded-lg border border-slate-600 p-1 cursor-pointer hover:ring-2 hover:ring-blue-500 flex items-center justify-center"
                >
                  <img src={sig} alt="Saved" className="max-h-full max-w-full object-contain" />
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteSavedSig(sig);
                    }}
                    className="opacity-0 group-hover:opacity-100 absolute -top-2 -right-2 bg-red-600 text-white p-0.5 rounded-full"
                    title="মুছুন"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 border-t border-slate-700 pt-3">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs text-slate-300 hover:bg-slate-700">
            বাতিল
          </button>
          <button
            onClick={handleSave}
            disabled={!canSubmit}
            className="flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white shadow-lg disabled:opacity-40"
          >
            <Check className="w-4 h-4" />
            <span>স্বাক্ষর যোগ করুন</span>
          </button>
        </div>
      </div>
    </div>
  );
}
