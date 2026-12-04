import React, { useRef, useEffect, useState, useCallback } from 'react';
import { renderPage, extractPageTextItems } from '../utils/pdfEngine';
import { Trash2, Edit3, Check, Move, Bold, Italic, Search, X, ChevronRight } from 'lucide-react';

export default function PdfCanvasViewer({
  pdfProxy,
  currentPage,
  zoom,
  currentTool,
  color,
  fontSize,
  onFontSizeChange,
  strokeWidth,
  annotations,
  onAddAnnotation,
  onDeleteAnnotation,
  onUpdateAnnotation,
  pendingSignature,
  onClearPendingSignature,
  pendingImage,
  onClearPendingImage,
  pendingStamp,
  onClearPendingStamp,
  containerRef,
  editingItem,
  setEditingItem,
  // Search props
  isSearchOpen,
  onCloseSearch,
  searchQuery,
  setSearchQuery,
  searchResults,
  isSearching,
  onRunSearch,
  onJumpToPage
}) {
  const canvasRef = useRef(null);
  const renderTaskRef = useRef(null);

  const [pageSize, setPageSize] = useState({ width: 0, height: 0, originalWidth: 0, originalHeight: 0 });
  const [extractedTexts, setExtractedTexts] = useState([]);
  const [selectedAnnotId, setSelectedAnnotId] = useState(null);

  // Drawing state
  const [isDrawing, setIsDrawing] = useState(false);
  const [currentShape, setCurrentShape] = useState(null);

  // Drag & Resize state for placed annotations
  const [interaction, setInteraction] = useState(null); // { mode: 'drag' | 'resize', id, startX, startY, origX, origY, origW, origH, sx, sy }

  // Render current PDF page and extract its text elements whenever page or zoom changes
  useEffect(() => {
    let isCancelled = false;

    if (renderTaskRef.current) {
      try {
        renderTaskRef.current.cancel();
      } catch {
        // ignore
      }
      renderTaskRef.current = null;
    }

    async function loadPage() {
      if (!pdfProxy || !canvasRef.current) return;
      try {
        const dimensions = await renderPage(pdfProxy, currentPage, canvasRef.current, zoom, (task) => {
          renderTaskRef.current = task;
        });
        if (!isCancelled && dimensions) {
          setPageSize(dimensions);
          const texts = await extractPageTextItems(pdfProxy, currentPage, zoom);
          if (!isCancelled) {
            setExtractedTexts(texts);
          }
        }
      } catch (err) {
        if (err?.name !== 'RenderingCancelledException') {
          console.error('Error rendering PDF page:', err);
        }
      }
    }

    loadPage();
    return () => {
      isCancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
        renderTaskRef.current = null;
      }
    };
  }, [pdfProxy, currentPage, zoom]);

  // Global mouse move/up for smooth Drag & Resize
  useEffect(() => {
    if (!interaction) return;

    const handleGlobalMove = (e) => {
      const dx = (e.clientX - interaction.startX) / interaction.sx;
      const dy = (e.clientY - interaction.startY) / interaction.sy;

      if (interaction.mode === 'drag') {
        onUpdateAnnotation(interaction.id, {
          x: Math.max(0, Math.round(interaction.origX + dx)),
          y: Math.max(0, Math.round(interaction.origY + dy))
        });
      } else if (interaction.mode === 'resize') {
        onUpdateAnnotation(interaction.id, {
          width: Math.max(24, Math.round(interaction.origW + dx)),
          height: Math.max(18, Math.round(interaction.origH + dy))
        });
      }
    };

    const handleGlobalUp = () => {
      setInteraction(null);
    };

    window.addEventListener('mousemove', handleGlobalMove);
    window.addEventListener('mouseup', handleGlobalUp);
    return () => {
      window.removeEventListener('mousemove', handleGlobalMove);
      window.removeEventListener('mouseup', handleGlobalUp);
    };
  }, [interaction, onUpdateAnnotation]);

  // Coordinates helper
  const getCanvasCoords = (e) => {
    if (!canvasRef.current) return { x: 0, y: 0 };
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  // Scale helper for zoom-safe rendering of annotations
  const getScaleFactors = (item) => {
    const sx = pageSize.width && item.viewWidth ? pageSize.width / item.viewWidth : 1;
    const sy = pageSize.height && item.viewHeight ? pageSize.height / item.viewHeight : 1;
    return { sx, sy };
  };

  // Start dragging an annotation
  const startDragAnnot = (e, item, sx, sy) => {
    e.stopPropagation();
    setSelectedAnnotId(item.id);
    if (onFontSizeChange && item.fontSize) onFontSizeChange(item.fontSize);
    setInteraction({
      mode: 'drag',
      id: item.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: Number(item.x || 0),
      origY: Number(item.y || 0),
      origW: Number(item.width || 100),
      origH: Number(item.height || 40),
      sx,
      sy
    });
  };

  // Start resizing an annotation
  const startResizeAnnot = (e, item, sx, sy) => {
    e.stopPropagation();
    setInteraction({
      mode: 'resize',
      id: item.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: Number(item.x || 0),
      origY: Number(item.y || 0),
      origW: Number(item.width || 100),
      origH: Number(item.height || 40),
      sx,
      sy
    });
  };

  // Commit text editing
  const commitEditing = useCallback(() => {
    if (!editingItem) return;
    const trimmed = (editingItem.text || '').trim();
    const effectiveFontSize = Number(editingItem.fontSize || fontSize || 16);
    const fontWeight = editingItem.fontWeight || (editingItem.isExtracted ? 'normal' : 'bold');
    const fontStyle = editingItem.fontStyle || 'normal';
    const fontFamily = editingItem.fontFamily || 'sans';
    const lineCount = Math.max(1, String(editingItem.text || '').split('\n').length);

    if (editingItem.isExtracted) {
      if (trimmed !== (editingItem.originalStr || '').trim()) {
        onAddAnnotation({
          id: 'edit_' + Date.now(),
          type: 'edited_text',
          x: editingItem.x,
          y: editingItem.y,
          width: Math.max(editingItem.width, 30),
          height: Math.max(effectiveFontSize * 1.4 * lineCount, editingItem.height || 16),
          fontSize: effectiveFontSize,
          fontWeight,
          fontStyle,
          fontFamily,
          color: editingItem.color || color || '#0f172a',
          replacementText: editingItem.text,
          viewWidth: pageSize.width,
          viewHeight: pageSize.height
        });
      }
    } else if (editingItem.annotId) {
      onUpdateAnnotation(editingItem.annotId, {
        text: editingItem.text,
        replacementText: editingItem.text,
        fontSize: effectiveFontSize,
        fontWeight,
        fontStyle,
        fontFamily,
        color: editingItem.color || color || '#0f172a',
        height: Math.max(effectiveFontSize * 1.4 * lineCount, editingItem.height || 16)
      });
    } else {
      if (trimmed) {
        onAddAnnotation({
          id: 'txt_' + Date.now(),
          type: 'text',
          x: editingItem.x,
          y: editingItem.y,
          text: editingItem.text,
          fontSize: effectiveFontSize,
          fontWeight,
          fontStyle,
          fontFamily,
          color: editingItem.color || color || '#0f172a',
          viewWidth: pageSize.width,
          viewHeight: pageSize.height
        });
      }
    }

    setEditingItem(null);
  }, [editingItem, color, fontSize, onAddAnnotation, onUpdateAnnotation, pageSize, setEditingItem]);

  // Handle canvas click/mouse down
  const handleMouseDown = (e) => {
    if (editingItem) {
      commitEditing();
      return;
    }

    const { x, y } = getCanvasCoords(e);

    // Place Signature
    if (pendingSignature) {
      const sigWidth = 170;
      const sigHeight = 72;
      onAddAnnotation({
        id: 'sig_' + Date.now(),
        type: 'signature',
        x: Math.max(0, x - sigWidth / 2),
        y: Math.max(0, y - sigHeight / 2),
        width: sigWidth,
        height: sigHeight,
        dataUrl: pendingSignature,
        viewWidth: pageSize.width,
        viewHeight: pageSize.height
      });
      onClearPendingSignature();
      return;
    }

    // Place Uploaded Image / Logo
    if (pendingImage) {
      const imgW = 180;
      const imgH = 140;
      onAddAnnotation({
        id: 'img_' + Date.now(),
        type: 'image',
        x: Math.max(0, x - imgW / 2),
        y: Math.max(0, y - imgH / 2),
        width: imgW,
        height: imgH,
        dataUrl: pendingImage,
        viewWidth: pageSize.width,
        viewHeight: pageSize.height
      });
      onClearPendingImage();
      return;
    }

    // Place Stamp
    if (pendingStamp) {
      const stW = 170;
      const stH = 56;
      onAddAnnotation({
        id: 'stamp_' + Date.now(),
        type: 'stamp',
        x: Math.max(0, x - stW / 2),
        y: Math.max(0, y - stH / 2),
        width: stW,
        height: stH,
        dataUrl: pendingStamp,
        viewWidth: pageSize.width,
        viewHeight: pageSize.height
      });
      onClearPendingStamp();
      return;
    }

    // Add New Text Box tool
    if (currentTool === 'text') {
      const sz = Number(fontSize) || 16;
      setEditingItem({
        isExtracted: false,
        x,
        y: Math.max(0, y - 8),
        text: '',
        fontSize: sz,
        fontWeight: 'bold',
        fontStyle: 'normal',
        fontFamily: 'sans',
        color,
        width: 180,
        height: sz * 1.5,
        viewWidth: pageSize.width,
        viewHeight: pageSize.height
      });
      return;
    }

    // Freehand drawing / highlighter
    if (currentTool === 'pen' || currentTool === 'highlighter') {
      setIsDrawing(true);
      setCurrentShape({
        type: 'drawing',
        points: [{ x, y }],
        color,
        strokeWidth: currentTool === 'highlighter' ? 14 : strokeWidth,
        isHighlighter: currentTool === 'highlighter',
        opacity: currentTool === 'highlighter' ? 0.35 : 1.0,
        viewWidth: pageSize.width,
        viewHeight: pageSize.height
      });
      return;
    }

    // Shapes or Whiteout
    if (['rect', 'circle', 'line', 'whiteout', 'redact'].includes(currentTool)) {
      setIsDrawing(true);
      setCurrentShape({
        type: currentTool,
        startX: x,
        startY: y,
        x,
        y,
        width: 0,
        height: 0,
        x1: x,
        y1: y,
        x2: x,
        y2: y,
        color: currentTool === 'whiteout' ? '#ffffff' : currentTool === 'redact' ? '#000000' : color,
        strokeWidth,
        replacementText: '',
        viewWidth: pageSize.width,
        viewHeight: pageSize.height
      });
    }
  };

  const handleMouseMove = (e) => {
    if (!isDrawing || !currentShape) return;
    const { x, y } = getCanvasCoords(e);

    if (currentShape.type === 'drawing') {
      setCurrentShape((prev) => ({
        ...prev,
        points: [...prev.points, { x, y }]
      }));
      return;
    }

    if (['rect', 'circle', 'whiteout', 'redact'].includes(currentShape.type)) {
      const startX = currentShape.startX;
      const startY = currentShape.startY;
      setCurrentShape((prev) => ({
        ...prev,
        x: Math.min(startX, x),
        y: Math.min(startY, y),
        width: Math.abs(x - startX),
        height: Math.abs(y - startY)
      }));
    } else if (currentShape.type === 'line') {
      setCurrentShape((prev) => ({ ...prev, x2: x, y2: y }));
    }
  };

  const handleMouseUp = () => {
    if (!isDrawing || !currentShape) return;
    setIsDrawing(false);

    if (currentShape.type === 'drawing') {
      if (currentShape.points.length > 1) {
        onAddAnnotation({ id: 'draw_' + Date.now(), ...currentShape });
      }
    } else if (['rect', 'circle', 'whiteout', 'redact'].includes(currentShape.type)) {
      if (currentShape.width > 5 && currentShape.height > 5) {
        const id = 'shape_' + Date.now();
        onAddAnnotation({ id, ...currentShape });
        if (currentShape.type === 'whiteout') {
          const sz = Number(fontSize) || 14;
          setEditingItem({
            annotId: id,
            isExtracted: false,
            x: currentShape.x,
            y: currentShape.y,
            width: currentShape.width,
            height: currentShape.height,
            fontSize: sz,
            fontWeight: 'normal',
            fontStyle: 'normal',
            fontFamily: 'sans',
            color,
            text: '',
            viewWidth: pageSize.width,
            viewHeight: pageSize.height
          });
        }
      }
    } else if (currentShape.type === 'line') {
      onAddAnnotation({ id: 'line_' + Date.now(), ...currentShape });
    }

    setCurrentShape(null);
  };

  // Keyboard shortcut: Delete key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedAnnotId && !editingItem) {
        const tag = (e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea') return;
        onDeleteAnnotation(selectedAnnotId);
        setSelectedAnnotId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedAnnotId, editingItem, onDeleteAnnotation]);

  const pageAnnotations = annotations[currentPage] || [];
  const hasPendingPlacement = Boolean(pendingSignature || pendingImage || pendingStamp);

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-auto bg-surface-container p-6 relative select-none"
      onMouseDown={(e) => {
        // Only deselect / commit when clicking outside the page & outside the active text editor
        if (e.target === e.currentTarget || e.target.dataset?.backdrop === 'true') {
          setSelectedAnnotId(null);
          if (editingItem) commitEditing();
        }
      }}
    >
      {/* Floating Ctrl+F Search Bar */}
      {isSearchOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed top-28 right-8 z-40 w-80 bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-xl p-3 flex flex-col gap-2 text-on-surface"
        >
          <div className="flex items-center gap-2">
            <Search className="w-4 h-4 text-primary flex-shrink-0" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onRunSearch();
                if (e.key === 'Escape') onCloseSearch();
              }}
              placeholder="ডকুমেন্টে টেক্সট খুঁজুন (Enter)..."
              className="flex-1 bg-surface-container-low border border-outline-variant rounded-full px-3 py-1.5 text-xs text-on-surface outline-none focus:border-primary"
            />
            <button
              onClick={onRunSearch}
              className="px-3 py-1.5 bg-primary hover:bg-primary-container text-on-primary rounded-full text-xs font-semibold"
            >
              খুঁজুন
            </button>
            <button onClick={onCloseSearch} className="text-outline hover:text-on-surface p-1">
              <X className="w-4 h-4" />
            </button>
          </div>

          {isSearching && <div className="text-[11px] text-primary px-1">সার্চ করা হচ্ছে...</div>}

          {!isSearching && searchResults && searchResults.length > 0 && (
            <div className="max-h-56 overflow-y-auto space-y-1.5 pt-1 border-t border-outline-variant">
              <div className="text-[10px] text-on-surface-variant px-1">
                মোট {searchResults.reduce((sum, r) => sum + r.count, 0)}টি মিল ({searchResults.length}টি পৃষ্ঠায়):
              </div>
              {searchResults.map((res) => (
                <button
                  key={res.pageNum}
                  onClick={() => onJumpToPage(res.pageNum)}
                  className={`w-full text-left p-2 rounded-xl border text-xs transition flex flex-col gap-0.5 ${
                    currentPage === res.pageNum
                      ? 'bg-primary-tint border-primary text-on-primary-tint'
                      : 'bg-surface-container-low border-outline-variant/60 text-on-surface hover:bg-surface-container'
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold text-[11px] text-primary">
                    <span>পৃষ্ঠা {res.pageNum}</span>
                    <span className="flex items-center gap-0.5 text-[10px] text-on-surface-variant">
                      {res.count}টি মিল <ChevronRight className="w-3 h-3" />
                    </span>
                  </div>
                  <div className="text-[11px] text-on-surface-variant line-clamp-2">{res.snippet}</div>
                </button>
              ))}
            </div>
          )}

          {!isSearching && searchQuery && searchResults && searchResults.length === 0 && (
            <div className="text-xs text-secondary px-1 pt-1 border-t border-outline-variant">
              কোনো মিল পাওয়া যায়নি।
            </div>
          )}
        </div>
      )}

      {/* Placement Hint Banner */}
      {hasPendingPlacement && (
        <div className="sticky top-2 z-30 mx-auto w-fit mb-3 bg-blue-600 text-white text-xs font-semibold px-4 py-2 rounded-full shadow-xl animate-bounce">
          👆 পেজের যেখানে বসাতে চান সেখানে ক্লিক করুন!
        </div>
      )}

      {/* Outer wrapper ensuring full scrolling reach from top to bottom */}
      <div data-backdrop="true" className="min-w-full min-h-full flex flex-col items-center justify-start pb-20">
        <div
          className="relative bg-white pdf-page-shadow rounded transition-all"
          style={{
            width: pageSize.width ? `${pageSize.width}px` : 'auto',
            height: pageSize.height ? `${pageSize.height}px` : 'auto',
            cursor: hasPendingPlacement
              ? 'copy'
              : currentTool === 'editText'
              ? 'pointer'
              : currentTool === 'text'
              ? 'text'
              : currentTool === 'select'
              ? 'default'
              : 'crosshair'
          }}
          onMouseDown={(e) => {
            e.stopPropagation();
            handleMouseDown(e);
          }}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
        >
          {/* PDF.js Rendered Canvas */}
          <canvas ref={canvasRef} className="block pointer-events-none rounded" />

          {/* Interactive Text Blocks Layer when in 'editText' mode */}
          {currentTool === 'editText' && !hasPendingPlacement && (
            <div className="absolute inset-0 pointer-events-auto">
              {extractedTexts.length === 0 && (
                <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-amber-900/90 border border-amber-500 text-amber-100 text-xs px-4 py-2 rounded-xl shadow-xl pointer-events-none flex items-center gap-2 max-w-md text-center z-20">
                  <span>💡 এই পৃষ্ঠায় সরাসরি টেক্সট শনাক্ত হয়নি (স্ক্যান করা বা ছবি)। টুলবার থেকে <b>'OCR'</b> অথবা <b>'হোয়াইটআউট'</b> ব্যবহার করুন।</span>
                </div>
              )}
              {extractedTexts.map((item) => (
                <div
                  key={item.id}
                  onMouseDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    const sz = Number(item.fontSize) || Number(fontSize) || 16;
                    if (onFontSizeChange) onFontSizeChange(sz);
                    setEditingItem({
                      isExtracted: true,
                      originalStr: item.str,
                      text: item.str,
                      x: item.x,
                      y: item.y,
                      width: item.width,
                      height: item.height,
                      fontSize: sz,
                      fontWeight: 'normal',
                      fontStyle: 'normal',
                      fontFamily: 'sans',
                      color: color || '#0f172a',
                      viewWidth: pageSize.width,
                      viewHeight: pageSize.height
                    });
                  }}
                  title="এডিট করতে ক্লিক করুন"
                  className="absolute border border-dashed border-blue-400/50 hover:border-blue-600 hover:bg-blue-500/20 rounded cursor-pointer transition group"
                  style={{
                    left: `${item.x}px`,
                    top: `${item.y}px`,
                    width: `${item.width}px`,
                    height: `${item.height}px`
                  }}
                >
                  <span className="opacity-0 group-hover:opacity-100 absolute -top-5 left-0 bg-blue-600 text-white text-[9px] px-1 py-0.5 rounded shadow pointer-events-none whitespace-nowrap z-10 flex items-center gap-0.5">
                    <Edit3 className="w-2.5 h-2.5" /> এডিট
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Active Multi-Line Inline Text Editor with Live Font Controls */}
          {editingItem && (() => {
            const currentFontSize = Number(editingItem.fontSize || fontSize || 16);
            const lines = Math.max(1, String(editingItem.text || '').split('\n').length);
            const currentHeight = Math.max(38, Math.ceil(currentFontSize * 1.45 * lines + 14));
            const fontFamilyCss =
              editingItem.fontFamily === 'serif'
                ? 'Georgia, serif'
                : editingItem.fontFamily === 'mono'
                ? 'Consolas, monospace'
                : 'inherit';

            return (
              <div
                className="absolute z-30 flex flex-col items-start"
                style={{
                  left: `${editingItem.x}px`,
                  top: `${Math.max(0, editingItem.y - 32)}px`,
                  minWidth: `${Math.max(editingItem.width || 180, 220)}px`
                }}
                onMouseDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Floating Quick Formatting Controls */}
                <div className="flex items-center gap-1 bg-slate-900 text-white px-2 py-1 rounded-t-lg border-2 border-b-0 border-blue-500 shadow-lg text-xs select-none">
                  <button
                    type="button"
                    onClick={() => {
                      const newSz = Math.max(8, currentFontSize - 2);
                      setEditingItem({ ...editingItem, fontSize: newSz });
                      if (onFontSizeChange) onFontSizeChange(newSz);
                    }}
                    className="w-5 h-5 flex items-center justify-center bg-slate-800 hover:bg-slate-700 rounded font-bold"
                    title="ছোট (-2)"
                  >
                    -
                  </button>
                  <span className="font-bold font-mono text-blue-400 min-w-[32px] text-center">
                    {currentFontSize}px
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const newSz = Math.min(96, currentFontSize + 2);
                      setEditingItem({ ...editingItem, fontSize: newSz });
                      if (onFontSizeChange) onFontSizeChange(newSz);
                    }}
                    className="w-5 h-5 flex items-center justify-center bg-slate-800 hover:bg-slate-700 rounded font-bold"
                    title="বড় (+2)"
                  >
                    +
                  </button>

                  <div className="w-px h-3.5 bg-slate-700 mx-0.5" />

                  <button
                    type="button"
                    onClick={() =>
                      setEditingItem({
                        ...editingItem,
                        fontWeight: editingItem.fontWeight === 'bold' ? 'normal' : 'bold'
                      })
                    }
                    className={`p-1 rounded ${
                      editingItem.fontWeight === 'bold' ? 'bg-blue-600 text-white' : 'hover:bg-slate-700 text-slate-300'
                    }`}
                    title="Bold"
                  >
                    <Bold className="w-3 h-3" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setEditingItem({
                        ...editingItem,
                        fontStyle: editingItem.fontStyle === 'italic' ? 'normal' : 'italic'
                      })
                    }
                    className={`p-1 rounded ${
                      editingItem.fontStyle === 'italic' ? 'bg-blue-600 text-white' : 'hover:bg-slate-700 text-slate-300'
                    }`}
                    title="Italic"
                  >
                    <Italic className="w-3 h-3" />
                  </button>

                  <select
                    value={editingItem.fontFamily || 'sans'}
                    onChange={(e) => setEditingItem({ ...editingItem, fontFamily: e.target.value })}
                    className="bg-slate-800 text-[10px] text-slate-200 rounded px-1 py-0.5 outline-none border border-slate-700"
                  >
                    <option value="sans">Sans</option>
                    <option value="serif">Serif</option>
                    <option value="mono">Mono</option>
                  </select>
                </div>

                {/* Main Multi-line Textarea Box */}
                <div
                  className="bg-white border-2 border-blue-500 rounded-b-lg rounded-tr-lg shadow-2xl flex items-start px-2 py-1 w-full"
                  style={{ minHeight: `${currentHeight}px` }}
                >
                  <textarea
                    autoFocus
                    rows={lines}
                    value={editingItem.text}
                    placeholder="এখানে লিখুন... (Shift+Enter নতুন লাইন)"
                    onChange={(e) => setEditingItem({ ...editingItem, text: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        commitEditing();
                      } else if (e.key === 'Escape') {
                        setEditingItem(null);
                      }
                    }}
                    className="w-full h-full bg-transparent text-slate-900 outline-none px-1 resize-none leading-snug"
                    style={{
                      fontSize: `${currentFontSize}px`,
                      fontWeight: editingItem.fontWeight || 'normal',
                      fontStyle: editingItem.fontStyle || 'normal',
                      fontFamily: fontFamilyCss,
                      color: editingItem.color || color || '#0f172a'
                    }}
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      commitEditing();
                    }}
                    className="ml-1.5 mt-1 p-1 bg-blue-600 hover:bg-blue-500 text-white rounded transition flex-shrink-0 shadow active:scale-95"
                    title="ঠিক আছে (Enter)"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })()}

          {/* SVG Overlay for Zoom-Scaled Vector Pen Drawings & Lines */}
          <svg
            className="absolute inset-0 pointer-events-none w-full h-full"
            width={pageSize.width}
            height={pageSize.height}
          >
            {pageAnnotations
              .filter((item) => item.type === 'drawing')
              .map((item) => {
                const { sx, sy } = getScaleFactors(item);
                const d = item.points
                  .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x * sx} ${p.y * sy}`)
                  .join(' ');
                return (
                  <path
                    key={item.id}
                    d={d}
                    fill="none"
                    stroke={item.color}
                    strokeWidth={(item.strokeWidth || 2) * sx}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={item.opacity || 1.0}
                  />
                );
              })}

            {isDrawing && currentShape && currentShape.type === 'drawing' && (
              <path
                d={currentShape.points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')}
                fill="none"
                stroke={currentShape.color}
                strokeWidth={currentShape.strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={currentShape.opacity || 1.0}
              />
            )}

            {pageAnnotations
              .filter((item) => item.type === 'line')
              .map((item) => {
                const { sx, sy } = getScaleFactors(item);
                return (
                  <line
                    key={item.id}
                    x1={item.x1 * sx}
                    y1={item.y1 * sy}
                    x2={item.x2 * sx}
                    y2={item.y2 * sy}
                    stroke={item.color}
                    strokeWidth={(item.strokeWidth || 2) * sx}
                  />
                );
              })}

            {isDrawing && currentShape && currentShape.type === 'line' && (
              <line
                x1={currentShape.x1}
                y1={currentShape.y1}
                x2={currentShape.x2}
                y2={currentShape.y2}
                stroke={currentShape.color}
                strokeWidth={currentShape.strokeWidth}
              />
            )}
          </svg>

          {/* HTML / Interactive Zoom-Scaled Draggable & Resizable Overlays */}
          {pageAnnotations.map((item) => {
            const isSelected = selectedAnnotId === item.id;
            const { sx, sy } = getScaleFactors(item);
            const scaledX = Number(item.x || 0) * sx;
            const scaledY = Number(item.y || 0) * sy;
            const scaledW = Number(item.width || 30) * sx;
            const scaledH = Number(item.height || 16) * sy;

            // In-place edited text or whiteout box
            if (item.type === 'edited_text' || item.type === 'whiteout') {
              const textToShow = item.replacementText !== undefined ? item.replacementText : item.text;
              const itemFontSize = Number(item.fontSize) || 14;
              const displayFontSize = itemFontSize * sy;
              const displayHeight = Math.max(scaledH, Math.ceil(displayFontSize * 1.35));

              return (
                <div
                  key={item.id}
                  onMouseDown={(e) => startDragAnnot(e, item, sx, sy)}
                  onClick={(e) => e.stopPropagation()}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (onFontSizeChange) onFontSizeChange(itemFontSize);
                    setEditingItem({
                      annotId: item.id,
                      isExtracted: false,
                      x: scaledX,
                      y: scaledY,
                      width: scaledW,
                      height: scaledH,
                      fontSize: itemFontSize,
                      fontWeight: item.fontWeight || 'normal',
                      fontStyle: item.fontStyle || 'normal',
                      fontFamily: item.fontFamily || 'sans',
                      color: item.color || '#0f172a',
                      text: textToShow || '',
                      viewWidth: pageSize.width,
                      viewHeight: pageSize.height
                    });
                  }}
                  className={`absolute bg-white border border-slate-200/80 shadow-sm flex items-center px-1 group cursor-move ${
                    isSelected ? 'ring-2 ring-blue-500 z-20' : 'z-10'
                  }`}
                  style={{
                    left: `${scaledX}px`,
                    top: `${scaledY}px`,
                    width: `${Math.max(scaledW, 30)}px`,
                    minHeight: `${displayHeight}px`
                  }}
                >
                  <span
                    className="whitespace-pre-wrap leading-snug select-none pointer-events-none"
                    style={{
                      fontSize: `${displayFontSize}px`,
                      fontWeight: item.fontWeight || 'normal',
                      fontStyle: item.fontStyle || 'normal',
                      color: item.color || '#0f172a'
                    }}
                  >
                    {textToShow || ''}
                  </span>

                  {isSelected && (
                    <>
                      <button
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteAnnotation(item.id);
                        }}
                        className="absolute -top-3 -right-3 bg-red-600 hover:bg-red-500 text-white p-1 rounded-full shadow"
                        title="মুছে ফেলুন"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                      <div
                        onMouseDown={(e) => startResizeAnnot(e, item, sx, sy)}
                        className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-blue-600 border-2 border-white rounded-sm cursor-nwse-resize shadow"
                        title="রিসাইজ করুন"
                      />
                    </>
                  )}
                </div>
              );
            }

            // Standalone Text Box (Draggable)
            if (item.type === 'text') {
              const itemFontSize = Number(item.fontSize) || 16;
              return (
                <div
                  key={item.id}
                  onMouseDown={(e) => startDragAnnot(e, item, sx, sy)}
                  onClick={(e) => e.stopPropagation()}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (onFontSizeChange) onFontSizeChange(itemFontSize);
                    setEditingItem({
                      annotId: item.id,
                      isExtracted: false,
                      x: scaledX,
                      y: scaledY,
                      fontSize: itemFontSize,
                      fontWeight: item.fontWeight || 'bold',
                      fontStyle: item.fontStyle || 'normal',
                      fontFamily: item.fontFamily || 'sans',
                      color: item.color || '#0f172a',
                      text: item.text,
                      viewWidth: pageSize.width,
                      viewHeight: pageSize.height
                    });
                  }}
                  className={`absolute group p-1 rounded cursor-move ${
                    isSelected ? 'ring-2 ring-blue-500 bg-blue-50/20 z-20' : 'hover:ring-1 hover:ring-blue-400/50 z-10'
                  }`}
                  style={{
                    left: `${scaledX}px`,
                    top: `${scaledY}px`,
                    color: item.color,
                    fontSize: `${itemFontSize * sy}px`,
                    fontWeight: item.fontWeight || 'bold',
                    fontStyle: item.fontStyle || 'normal'
                  }}
                >
                  <div className="whitespace-pre-wrap leading-snug select-none pointer-events-none">
                    {item.text}
                  </div>

                  {isSelected && (
                    <button
                      onMouseDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteAnnotation(item.id);
                      }}
                      className="absolute -top-3 -right-3 bg-red-600 hover:bg-red-500 text-white p-1 rounded-full shadow"
                      title="মুছে ফেলুন"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            }

            // Permanent Redaction box (Draggable + Resizable) — destroyed underlying content on save
            if (item.type === 'redact') {
              return (
                <div
                  key={item.id}
                  onMouseDown={(e) => startDragAnnot(e, item, sx, sy)}
                  onClick={(e) => e.stopPropagation()}
                  title="রিড্যাক্ট এলাকা — সেভ করার সময় নিচের লেখা স্থায়ীভাবে মুছে যাবে"
                  className={`absolute bg-black cursor-move ${
                    isSelected ? 'ring-2 ring-red-500 z-20' : 'z-10'
                  }`}
                  style={{
                    left: `${scaledX}px`,
                    top: `${scaledY}px`,
                    width: `${scaledW}px`,
                    height: `${scaledH}px`
                  }}
                >
                  {isSelected && (
                    <>
                      <div className="absolute -top-5 left-0 bg-red-600 text-white text-[9px] px-1.5 py-0.5 rounded pointer-events-none whitespace-nowrap">
                        স্থায়ী রিড্যাক্ট
                      </div>
                      <button
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteAnnotation(item.id);
                        }}
                        className="absolute -top-3 -right-3 bg-red-600 hover:bg-red-500 text-white p-1 rounded-full shadow"
                        title="মুছে ফেলুন"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                      <div
                        onMouseDown={(e) => startResizeAnnot(e, item, sx, sy)}
                        className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-red-600 border-2 border-white rounded-sm cursor-nwse-resize shadow"
                        title="রিসাইজ করুন"
                      />
                    </>
                  )}
                </div>
              );
            }

            // Rectangles & Circles (Draggable + Resizable)
            if (item.type === 'rect' || item.type === 'circle') {
              return (
                <div
                  key={item.id}
                  onMouseDown={(e) => startDragAnnot(e, item, sx, sy)}
                  onClick={(e) => e.stopPropagation()}
                  className={`absolute border cursor-move ${
                    item.type === 'circle' ? 'rounded-full' : ''
                  } ${isSelected ? 'ring-2 ring-blue-500 z-20' : 'z-10'}`}
                  style={{
                    left: `${scaledX}px`,
                    top: `${scaledY}px`,
                    width: `${scaledW}px`,
                    height: `${scaledH}px`,
                    borderColor: item.color,
                    borderWidth: `${(item.strokeWidth || 2) * sx}px`,
                    backgroundColor: item.fill ? item.color : 'transparent'
                  }}
                >
                  {isSelected && (
                    <>
                      <button
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteAnnotation(item.id);
                        }}
                        className="absolute -top-3 -right-3 bg-red-600 hover:bg-red-500 text-white p-1 rounded-full shadow"
                        title="মুছে ফেলুন"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                      <div
                        onMouseDown={(e) => startResizeAnnot(e, item, sx, sy)}
                        className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-blue-600 border-2 border-white rounded-sm cursor-nwse-resize shadow"
                        title="রিসাইজ করুন"
                      />
                    </>
                  )}
                </div>
              );
            }

            // Signatures, Images & Stamps (Draggable + Resizable)
            if (item.type === 'signature' || item.type === 'image' || item.type === 'stamp') {
              return (
                <div
                  key={item.id}
                  onMouseDown={(e) => startDragAnnot(e, item, sx, sy)}
                  onClick={(e) => e.stopPropagation()}
                  className={`absolute cursor-move select-none group border border-transparent hover:border-dashed hover:border-blue-400 ${
                    isSelected ? 'ring-2 ring-blue-500 bg-blue-50/10 z-20' : 'z-10'
                  }`}
                  style={{
                    left: `${scaledX}px`,
                    top: `${scaledY}px`,
                    width: `${scaledW}px`,
                    height: `${scaledH}px`
                  }}
                >
                  <img
                    src={item.dataUrl}
                    alt={item.type}
                    className="w-full h-full object-contain pointer-events-none"
                  />
                  {isSelected && (
                    <>
                      <div className="absolute -top-5 left-0 bg-blue-600 text-white text-[9px] px-1.5 py-0.5 rounded flex items-center gap-0.5 pointer-events-none">
                        <Move className="w-2.5 h-2.5" /> টেনে সরান
                      </div>
                      <button
                        onMouseDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteAnnotation(item.id);
                        }}
                        className="absolute -top-3 -right-3 bg-red-600 hover:bg-red-500 text-white p-1 rounded-full shadow"
                        title="মুছে ফেলুন"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                      <div
                        onMouseDown={(e) => startResizeAnnot(e, item, sx, sy)}
                        className="absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 bg-blue-600 border-2 border-white rounded-sm cursor-nwse-resize shadow"
                        title="রিসাইজ করুন"
                      />
                    </>
                  )}
                </div>
              );
            }

            return null;
          })}

          {/* Live Shape Previews while drawing */}
          {isDrawing && currentShape && currentShape.type === 'rect' && (
            <div
              className="absolute border pointer-events-none"
              style={{
                left: `${currentShape.x}px`,
                top: `${currentShape.y}px`,
                width: `${currentShape.width}px`,
                height: `${currentShape.height}px`,
                borderColor: currentShape.color,
                borderWidth: `${currentShape.strokeWidth}px`
              }}
            />
          )}

          {isDrawing && currentShape && currentShape.type === 'circle' && (
            <div
              className="absolute border rounded-full pointer-events-none"
              style={{
                left: `${currentShape.x}px`,
                top: `${currentShape.y}px`,
                width: `${currentShape.width}px`,
                height: `${currentShape.height}px`,
                borderColor: currentShape.color,
                borderWidth: `${currentShape.strokeWidth}px`
              }}
            />
          )}

          {isDrawing && currentShape && currentShape.type === 'redact' && (
            <div
              className="absolute bg-black/80 border-2 border-dashed border-red-500 pointer-events-none"
              style={{
                left: `${currentShape.x}px`,
                top: `${currentShape.y}px`,
                width: `${currentShape.width}px`,
                height: `${currentShape.height}px`
              }}
            />
          )}

          {isDrawing && currentShape && currentShape.type === 'whiteout' && (
            <div
              className="absolute bg-white/90 border-2 border-dashed border-purple-500 pointer-events-none"
              style={{
                left: `${currentShape.x}px`,
                top: `${currentShape.y}px`,
                width: `${currentShape.width}px`,
                height: `${currentShape.height}px`
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
