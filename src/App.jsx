import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  loadPdfForRendering,
  renderThumbnail,
  extractFormFields,
  rotatePageInDoc,
  deletePageInDoc,
  movePageInDoc,
  mergePdfDocuments,
  bakeAndSavePdf,
  extractPagesFromDoc,
  splitAllPagesFromDoc,
  deleteMultiplePages,
  exportPagesAsImagesZip,
  createPdfFromImages,
  addWatermarkToDoc,
  addPageNumbersToDoc,
  searchTextInPdf,
  createZipArchive,
  unlockPdfWithPassword,
  cropPdfPages,
  rotateAllPagesInDoc,
  insertBlankPageInDoc,
  makePageSearchableWithOcr
} from './utils/pdfEngine';
import Toolbar from './components/Toolbar';
import SidebarThumbnails from './components/SidebarThumbnails';
import PdfCanvasViewer from './components/PdfCanvasViewer';
import SignatureModal from './components/SignatureModal';
import FormFieldsModal from './components/FormFieldsModal';
import DashboardHub from './components/DashboardHub';
import PageOrganizerGrid from './components/PageOrganizerGrid';
import SplitModal from './components/SplitModal';
import WatermarkModal from './components/WatermarkModal';
import PageNumberModal from './components/PageNumberModal';
import CompressModal from './components/CompressModal';
import MultiMergeModal from './components/MultiMergeModal';
import SecurityModal from './components/SecurityModal';
import OcrModal from './components/OcrModal';
import StampModal from './components/StampModal';
import PasswordPromptModal from './components/PasswordPromptModal';
import CropModal from './components/CropModal';
import ImageToPdfModal from './components/ImageToPdfModal';
import ScanToPdfModal from './components/ScanToPdfModal';
import ConvertOfficeModal from './components/ConvertOfficeModal';
import {
  FileUp,
  Sparkles,
  Edit3,
  CheckCircle2,
  ExternalLink,
  Folder,
  X,
  Loader2,
  LayoutGrid,
  Scissors,
  Copy,
  Zap,
  FileEdit,
  Plus,
  FileText
} from 'lucide-react';
import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';

const RECENT_FILES_KEY = 'gt_pdf_editor_recent_files_v1';

function buildPrefixedName(prefix, name) {
  const clean = (name || 'document.pdf').replace(/^(edited_|compressed_|protected_|unlocked_)+/i, '');
  return `${prefix}_${clean}`;
}

export default function App() {
  const [activeView, setActiveView] = useState('dashboard');

  // Multi-tab documents state
  const [tabs, setTabs] = useState([]);
  const [activeTabId, setActiveTabId] = useState(null);

  const activeTab = tabs.find((t) => t.id === activeTabId) || null;
  const pdfBytes = activeTab?.pdfBytes || null;
  const pdfProxy = activeTab?.pdfProxy || null;
  const fileName = activeTab?.fileName || '';
  const pageCount = activeTab?.pageCount || 0;
  const currentPage = activeTab?.currentPage || 1;
  const zoom = activeTab?.zoom || 0.9;
  const thumbnails = activeTab?.thumbnails || {};
  const annotations = activeTab?.annotations || {};
  const undoStack = activeTab?.undoStack || [];
  const redoStack = activeTab?.redoStack || [];
  const formFields = activeTab?.formFields || [];
  const formValues = activeTab?.formValues || {};

  // Recent files list
  const [recentFiles, setRecentFiles] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(RECENT_FILES_KEY) || '[]');
    } catch {
      return [];
    }
  });

  // Editing tool state
  const [currentTool, setCurrentTool] = useState('editText');
  const [color, setColor] = useState('#0f172a');
  const [fontSize, setFontSize] = useState(15);
  const [strokeWidth, setStrokeWidth] = useState(2);

  // Active inline text editing state
  const [editingItem, setEditingItem] = useState(null);

  // Saved notification & spinner
  const [savedFileBanner, setSavedFileBanner] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  // Password prompt state for encrypted PDFs
  const [passwordRequest, setPasswordRequest] = useState(null); // { bytes, name, targetView, options, errorMsg }

  // Modals & Pending placements
  const [isSignatureModalOpen, setIsSignatureModalOpen] = useState(false);
  const [pendingSignature, setPendingSignature] = useState(null);
  const [pendingImage, setPendingImage] = useState(null);
  const [pendingStamp, setPendingStamp] = useState(null);

  const [isSplitModalOpen, setIsSplitModalOpen] = useState(false);
  const [isWatermarkModalOpen, setIsWatermarkModalOpen] = useState(false);
  const [isPageNumberModalOpen, setIsPageNumberModalOpen] = useState(false);
  const [isCompressModalOpen, setIsCompressModalOpen] = useState(false);
  const [isMultiMergeModalOpen, setIsMultiMergeModalOpen] = useState(false);
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);
  const [isOcrModalOpen, setIsOcrModalOpen] = useState(false);
  const [isStampModalOpen, setIsStampModalOpen] = useState(false);
  const [isCropModalOpen, setIsCropModalOpen] = useState(false);
  const [isImageToPdfModalOpen, setIsImageToPdfModalOpen] = useState(false);
  const [isScanToPdfModalOpen, setIsScanToPdfModalOpen] = useState(false);
  const [officeConvertMode, setOfficeConvertMode] = useState(null); // null | 'word' | 'excel'
  const [showFormsModal, setShowFormsModal] = useState(false);

  // Baked bytes snapshot passed to Compress / MultiMerge / Security modals so edits are never lost
  const [modalBakedBytes, setModalBakedBytes] = useState(null);

  // Search state (Ctrl+F)
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [isSearching, setIsSearching] = useState(false);

  // Refs
  const fileInputRef = useRef(null);
  const mergeInputRef = useRef(null);
  const imageToPdfInputRef = useRef(null);
  const insertImageInputRef = useRef(null);
  const containerRef = useRef(null);
  const thumbGenTokenRef = useRef({});

  // Helper to update the active tab
  const updateActiveTab = useCallback(
    (updater) => {
      setTabs((prev) =>
        prev.map((t) => {
          if (t.id !== activeTabId) return t;
          return typeof updater === 'function' ? updater(t) : { ...t, ...updater };
        })
      );
    },
    [activeTabId]
  );

  // Record a file in Recent Files
  const recordRecentFile = useCallback((name, filePath) => {
    if (!filePath) return;
    setRecentFiles((prev) => {
      const next = [
        { fileName: name, filePath, openedAt: Date.now() },
        ...prev.filter((r) => r.filePath !== filePath)
      ].slice(0, 6);
      try {
        localStorage.setItem(RECENT_FILES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Fit Entire Page into Viewport
  const handleFitPage = useCallback(
    async (proxy = pdfProxy, pageNum = currentPage, targetTabId = activeTabId) => {
      if (!proxy || !containerRef.current) return;
      try {
        const page = await proxy.getPage(pageNum);
        const vp = page.getViewport({ scale: 1 });
        const containerW = containerRef.current.clientWidth - 50;
        const containerH = containerRef.current.clientHeight - 50;
        if (containerW > 0 && containerH > 0) {
          const fitScale = Math.min(containerW / vp.width, containerH / vp.height);
          const safeZoom = Math.max(0.3, Number(fitScale.toFixed(2)));
          setTabs((prev) =>
            prev.map((t) => (t.id === targetTabId ? { ...t, zoom: safeZoom } : t))
          );
        }
      } catch (e) {
        console.warn('Fit page error:', e);
      }
    },
    [pdfProxy, currentPage, activeTabId]
  );

  const handleFitWidth = useCallback(async () => {
    if (!pdfProxy || !containerRef.current) return;
    try {
      const page = await pdfProxy.getPage(currentPage);
      const vp = page.getViewport({ scale: 1 });
      const containerW = containerRef.current.clientWidth - 64;
      if (containerW > 0) {
        const safeZoom = Math.max(0.3, Number((containerW / vp.width).toFixed(2)));
        updateActiveTab({ zoom: safeZoom });
      }
    } catch (e) {
      console.warn('Fit width error:', e);
    }
  }, [pdfProxy, currentPage, updateActiveTab]);

  // Load PDF into a NEW tab or replace the current tab (supports password-protected PDFs + destroys old proxy)
  const loadPdfData = useCallback(
    async (
      bytes,
      name = 'document.pdf',
      targetView = null,
      { replaceActive = false, filePath = null, password = undefined } = {}
    ) => {
      try {
        const raw = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
        let pristineBytes = new Uint8Array(raw).slice(0);
        let wasDecryptedOnOpen = false;

        // Critical fix: if opened with a password, decrypt into clean unencrypted bytes immediately
        // so annotations, split, extract, rotate, and merge all work cleanly without corrupting output!
        if (password) {
          pristineBytes = await unlockPdfWithPassword(pristineBytes, password);
          wasDecryptedOnOpen = true;
        }

        const renderBytes = new Uint8Array(pristineBytes).slice(0);
        const proxy = await loadPdfForRendering(renderBytes);
        const detectedFields = await extractFormFields(pristineBytes.slice(0));
        const initialValues = {};
        detectedFields.forEach((f) => {
          initialValues[f.name] = f.value;
        });

        const tabId = replaceActive && activeTabId ? activeTabId : `tab_${Date.now()}`;

        // Destroy replaced proxy cleanly to prevent memory leak
        if (replaceActive && activeTab?.pdfProxy && typeof activeTab.pdfProxy.destroy === 'function') {
          activeTab.pdfProxy.destroy().catch(() => {});
        }

        const newTab = {
          id: tabId,
          fileName: name,
          filePath: filePath || (replaceActive ? activeTab?.filePath : null),
          pdfBytes: pristineBytes,
          pdfProxy: proxy,
          pageCount: proxy.numPages,
          currentPage: 1,
          zoom: 0.9,
          thumbnails: {},
          annotations: {},
          undoStack: [],
          redoStack: [],
          formFields: detectedFields,
          formValues: initialValues,
          hasUnsavedChanges: replaceActive ? true : false
        };

        setTabs((prev) => {
          if (replaceActive && activeTabId) {
            return prev.map((t) => (t.id === activeTabId ? newTab : t));
          }
          return [...prev, newTab];
        });
        setActiveTabId(tabId);
        setEditingItem(null);
        setSavedFileBanner(
          wasDecryptedOnOpen
            ? {
                path: name,
                msg: 'পাসওয়ার্ড দিয়ে আনলক করে খোলা হয়েছে (দ্রষ্টব্য: ডিক্রিপ্ট করার সময় ফর্ম ফিল্ড ও বুকমার্ক সংরক্ষিত নাও থাকতে পারে)।'
              }
            : null
        );
        setSearchResults(null);
        setPasswordRequest(null);

        if (filePath) recordRecentFile(name, filePath);

        if (targetView) {
          setActiveView(targetView);
        } else {
          setActiveView((prev) => (prev === 'dashboard' ? 'editor' : prev));
        }

        setTimeout(() => handleFitPage(proxy, 1, tabId), 80);

        // Cancellable background thumbnail generation
        const genToken = Date.now() + Math.random();
        thumbGenTokenRef.current[tabId] = genToken;

        (async () => {
          const thumbMap = {};
          for (let p = 1; p <= proxy.numPages; p++) {
            if (thumbGenTokenRef.current[tabId] !== genToken) return;
            try {
              thumbMap[p] = await renderThumbnail(proxy, p);
              if (p % 4 === 0 || p === proxy.numPages) {
                if (thumbGenTokenRef.current[tabId] !== genToken) return;
                const snapshot = { ...thumbMap };
                setTabs((prev) =>
                  prev.map((t) => (t.id === tabId ? { ...t, thumbnails: snapshot } : t))
                );
              }
            } catch (e) {
              console.warn('Thumbnail render err:', e);
            }
          }
        })();

        return true;
      } catch (err) {
        if (err && (err.name === 'PasswordException' || String(err.message || '').toLowerCase().includes('password'))) {
          setPasswordRequest({
            bytes,
            name,
            targetView,
            options: { replaceActive, filePath },
            errorMsg: password ? 'ভুল পাসওয়ার্ড! আবার চেষ্টা করুন।' : ''
          });
          return false;
        }
        console.error('Failed to load PDF:', err);
        setSavedFileBanner({ path: name, msg: 'পিডিএফ লোড করতে সমস্যা: ' + err.message });
        return false;
      }
    },
    [activeTabId, activeTab, handleFitPage, recordRecentFile]
  );

  // Listen for PDFs opened via Windows file association / double-click
  useEffect(() => {
    if (!window.electronAPI?.onOpenExternalPdf) return;
    const unsubscribe = window.electronAPI.onOpenExternalPdf(async (filePath) => {
      const res = await window.electronAPI.openPdfByPath(filePath);
      if (res && !res.error && res.buffer) {
        await loadPdfData(new Uint8Array(res.buffer), res.fileName, 'editor', { filePath: res.filePath });
      }
    });
    return unsubscribe;
  }, [loadPdfData]);

  // Close a tab with unsaved changes guard and proxy.destroy()
  const handleCloseTab = (e, tabId) => {
    e.stopPropagation();
    const target = tabs.find((t) => t.id === tabId);
    if (target?.hasUnsavedChanges) {
      if (!window.confirm(`"${target.fileName}" ফাইলে আনসেভড পরিবর্তন রয়েছে। তবুও কি ট্যাবটি বন্ধ করতে চান?`)) {
        return;
      }
    }
    delete thumbGenTokenRef.current[tabId];
    if (target?.pdfProxy && typeof target.pdfProxy.destroy === 'function') {
      target.pdfProxy.destroy().catch(() => {});
    }
    const remaining = tabs.filter((t) => t.id !== tabId);
    setTabs(remaining);
    if (activeTabId === tabId) {
      if (remaining.length > 0) {
        setActiveTabId(remaining[remaining.length - 1].id);
      } else {
        setActiveTabId(null);
        setActiveView('dashboard');
      }
    }
  };

  // Warn before closing window if unsaved edits exist (paired with main.cjs will-prevent-unload)
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (tabs.some((t) => t.hasUnsavedChanges)) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [tabs]);

  // Create Sample Demo PDF
  const handleCreateSamplePdf = async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([600, 800]);
    const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
    const fontRegular = await doc.embedFont(StandardFonts.Helvetica);

    page.drawText('GT PDF Editor v2.1 Demo', {
      x: 60, y: 720, size: 22, font: fontBold, color: rgb(0.1, 0.35, 0.85)
    });
    page.drawText('Click directly on any text below to add an overlay edit:', {
      x: 60, y: 670, size: 14, font: fontRegular, color: rgb(0.2, 0.2, 0.2)
    });
    page.drawText('Sample invoice line: Total Due $500 (Drag & Resize supported!)', {
      x: 60, y: 620, size: 14, font: fontRegular, color: rgb(0.1, 0.1, 0.1)
    });
    page.drawText('Try Ctrl+F Search, Compress, Watermark, Stamps & Bangla OCR!', {
      x: 60, y: 570, size: 14, font: fontBold, color: rgb(0.8, 0.2, 0.2)
    });

    const page2 = doc.addPage([600, 800]);
    page2.drawText('Page 2 - Multi-page Document', {
      x: 60, y: 720, size: 18, font: fontBold, color: rgb(0.1, 0.6, 0.3)
    });
    page2.drawText('Use the Visual Page Organizer, Split PDF, or Multi-Tab view!', {
      x: 60, y: 670, size: 13, font: fontRegular, color: rgb(0.3, 0.3, 0.3)
    });

    const bytes = await doc.save();
    await loadPdfData(bytes, 'sample_gt.pdf', 'editor');
  };

  // Open PDF handler
  const handleOpenPdf = useCallback(
    async (targetView = null) => {
      if (window.electronAPI) {
        const file = await window.electronAPI.openPdfDialog();
        if (file) {
          return await loadPdfData(new Uint8Array(file.buffer), file.fileName, targetView, {
            filePath: file.filePath
          });
        }
        return false;
      } else {
        fileInputRef.current?.click();
        return false;
      }
    },
    [loadPdfData]
  );

  const handleOpenRecentFile = async (rf) => {
    if (!window.electronAPI?.openPdfByPath) return;
    const res = await window.electronAPI.openPdfByPath(rf.filePath);
    if (res.error) {
      setSavedFileBanner({ path: rf.fileName, msg: res.error });
      return;
    }
    await loadPdfData(new Uint8Array(res.buffer), res.fileName, 'editor', { filePath: res.filePath });
  };

  const handleFileInputChange = async (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const buffer = await file.arrayBuffer();
      await loadPdfData(new Uint8Array(buffer), file.name, 'editor');
    }
    e.target.value = '';
  };

  // Commit active inline text edit & return latest annotations map
  const getCommittedAnnotations = useCallback(() => {
    let currentAnnots = { ...annotations };
    if (editingItem) {
      const trimmed = (editingItem.text || '').trim();
      const pageAnnots = currentAnnots[currentPage] || [];
      const effectiveFontSize = Number(editingItem.fontSize || fontSize || 16);
      const lineCount = Math.max(1, String(editingItem.text || '').split('\n').length);

      if (editingItem.isExtracted) {
        if (trimmed !== (editingItem.originalStr || '').trim()) {
          const newAnnot = {
            id: 'edit_' + Date.now(),
            type: 'edited_text',
            x: editingItem.x,
            y: editingItem.y,
            width: Math.max(editingItem.width, 30),
            height: Math.max(effectiveFontSize * 1.4 * lineCount, editingItem.height || 16),
            fontSize: effectiveFontSize,
            fontWeight: editingItem.fontWeight || 'normal',
            fontStyle: editingItem.fontStyle || 'normal',
            fontFamily: editingItem.fontFamily || 'sans',
            color: editingItem.color || color || '#0f172a',
            replacementText: editingItem.text,
            viewWidth: editingItem.viewWidth || 600,
            viewHeight: editingItem.viewHeight || 800
          };
          currentAnnots = { ...currentAnnots, [currentPage]: [...pageAnnots, newAnnot] };
        }
      } else if (editingItem.annotId) {
        currentAnnots = {
          ...currentAnnots,
          [currentPage]: pageAnnots.map((a) =>
            a.id === editingItem.annotId
              ? {
                  ...a,
                  text: editingItem.text,
                  replacementText: editingItem.text,
                  fontSize: effectiveFontSize,
                  fontWeight: editingItem.fontWeight || a.fontWeight,
                  fontStyle: editingItem.fontStyle || a.fontStyle,
                  fontFamily: editingItem.fontFamily || a.fontFamily,
                  height: Math.max(effectiveFontSize * 1.4 * lineCount, a.height || 16)
                }
              : a
          )
        };
      } else if (trimmed) {
        const newAnnot = {
          id: 'txt_' + Date.now(),
          type: 'text',
          x: editingItem.x,
          y: editingItem.y,
          text: editingItem.text,
          fontSize: effectiveFontSize,
          fontWeight: editingItem.fontWeight || 'bold',
          fontStyle: editingItem.fontStyle || 'normal',
          fontFamily: editingItem.fontFamily || 'sans',
          color: editingItem.color || color || '#0f172a',
          viewWidth: editingItem.viewWidth || 600,
          viewHeight: editingItem.viewHeight || 800
        };
        currentAnnots = { ...currentAnnots, [currentPage]: [...pageAnnots, newAnnot] };
      }
      updateActiveTab({ annotations: currentAnnots });
      setEditingItem(null);
    }
    return currentAnnots;
  }, [annotations, editingItem, currentPage, fontSize, color, updateActiveTab]);

  // AUTO-BAKE helper: prevents losing unsaved annotations before page ops, print, compress, merge, or security!
  const getBakedCurrentBytes = useCallback(async () => {
    if (!pdfBytes) return null;
    const currentAnnots = getCommittedAnnotations();
    const hasAnnots = Object.values(currentAnnots).some((arr) => arr && arr.length > 0);
    const hasFormsModified = Object.keys(formValues || {}).length > 0;
    if (!hasAnnots && !hasFormsModified) return pdfBytes;
    return await bakeAndSavePdf(pdfBytes, currentAnnots, formValues);
  }, [pdfBytes, getCommittedAnnotations, formValues]);

  // Prepare baked bytes before opening Compress / MultiMerge / Security modals
  const openModalWithBakedBytes = async (openSetter) => {
    if (pdfBytes) {
      setIsSaving(true);
      try {
        const baked = await getBakedCurrentBytes();
        setModalBakedBytes(baked);
      } finally {
        setIsSaving(false);
      }
    } else {
      setModalBakedBytes(null);
    }
    openSetter(true);
  };

  // Annotations CRUD with full Undo/Redo snapshot history
  const pushUndoSnapshot = (nextAnnotations) => {
    updateActiveTab((tab) => ({
      ...tab,
      annotations: nextAnnotations,
      undoStack: [...(tab.undoStack || []).slice(-30), tab.annotations],
      redoStack: [],
      hasUnsavedChanges: true
    }));
  };

  const handleAddAnnotation = (annot) => {
    const pageAnnots = annotations[currentPage] || [];
    pushUndoSnapshot({ ...annotations, [currentPage]: [...pageAnnots, annot] });
  };

  const handleUpdateAnnotation = useCallback(
    (id, updates) => {
      updateActiveTab((tab) => {
        const pageAnnots = tab.annotations[tab.currentPage] || [];
        return {
          ...tab,
          hasUnsavedChanges: true,
          annotations: {
            ...tab.annotations,
            [tab.currentPage]: pageAnnots.map((a) => (a.id === id ? { ...a, ...updates } : a))
          }
        };
      });
    },
    [updateActiveTab]
  );

  const handleDeleteAnnotation = (id) => {
    const pageAnnots = annotations[currentPage] || [];
    pushUndoSnapshot({
      ...annotations,
      [currentPage]: pageAnnots.filter((a) => a.id !== id)
    });
  };

  const handleUndo = useCallback(() => {
    if (!undoStack.length) return;
    const previous = undoStack[undoStack.length - 1];
    updateActiveTab((tab) => ({
      ...tab,
      annotations: previous,
      undoStack: tab.undoStack.slice(0, -1),
      redoStack: [...(tab.redoStack || []), tab.annotations]
    }));
  }, [undoStack, updateActiveTab]);

  const handleRedo = useCallback(() => {
    if (!redoStack.length) return;
    const next = redoStack[redoStack.length - 1];
    updateActiveTab((tab) => ({
      ...tab,
      annotations: next,
      redoStack: tab.redoStack.slice(0, -1),
      undoStack: [...(tab.undoStack || []), tab.annotations]
    }));
  }, [redoStack, updateActiveTab]);

  // Save helpers — transfers Uint8Array directly over IPC (zero Array.from overhead!)
  const saveBytesToDisk = async (bytes, defaultName, successMsg, useQuickSave = true) => {
    const uint8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (window.electronAPI) {
      const res = useQuickSave
        ? await window.electronAPI.quickSavePdf({ buffer: uint8, defaultName })
        : await window.electronAPI.savePdfDialog({ buffer: uint8, defaultName });
      if (res.canceled) return false;
      if (res.success) {
        setSavedFileBanner({ path: res.filePath, msg: successMsg });
        return true;
      }
      setSavedFileBanner({ path: defaultName, msg: 'সেভ ব্যর্থ: ' + (res.error || 'অজানা ত্রুটি') });
      return false;
    } else {
      const blob = new Blob([uint8], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = defaultName;
      a.click();
      URL.revokeObjectURL(url);
      setSavedFileBanner({ path: defaultName, msg: successMsg });
      return true;
    }
  };

  const handleQuickSavePdf = useCallback(async () => {
    if (!pdfBytes) return;
    setIsSaving(true);
    try {
      const finalBytes = await getBakedCurrentBytes();
      const ok = await saveBytesToDisk(
        finalBytes,
        buildPrefixedName('edited', fileName),
        'কুইক সেভ সম্পন্ন হয়েছে (ডাউনলোড ফোল্ডারে সংরক্ষিত)!',
        true
      );
      if (ok) updateActiveTab({ hasUnsavedChanges: false });
    } catch (err) {
      setSavedFileBanner({ path: fileName, msg: 'সংরক্ষণ ত্রুটি: ' + err.message });
    } finally {
      setIsSaving(false);
    }
  }, [pdfBytes, fileName, getBakedCurrentBytes, updateActiveTab]);

  const handleSavePdf = async () => {
    if (!pdfBytes) return;
    setIsSaving(true);
    try {
      const finalBytes = await getBakedCurrentBytes();
      const ok = await saveBytesToDisk(
        finalBytes,
        buildPrefixedName('edited', fileName),
        'পিডিএফ সফলভাবে সংরক্ষিত হয়েছে!',
        false
      );
      if (ok) updateActiveTab({ hasUnsavedChanges: false });
    } catch (err) {
      setSavedFileBanner({ path: fileName, msg: 'সংরক্ষণ ত্রুটি: ' + err.message });
    } finally {
      setIsSaving(false);
    }
  };

  // Print PDF (Ctrl+P) — properly uses fresh getBakedCurrentBytes!
  const handlePrintPdf = useCallback(async () => {
    if (!pdfBytes) return;
    setIsSaving(true);
    try {
      const finalBytes = await getBakedCurrentBytes();
      const blob = new Blob([finalBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const iframe = document.createElement('iframe');
      iframe.style.display = 'none';
      iframe.src = url;
      document.body.appendChild(iframe);
      iframe.onload = () => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          if (iframe.parentNode) document.body.removeChild(iframe);
          URL.revokeObjectURL(url);
        }, 60000);
      };
    } catch (err) {
      setSavedFileBanner({ path: fileName, msg: 'প্রিন্ট ত্রুটি: ' + err.message });
    } finally {
      setIsSaving(false);
    }
  }, [pdfBytes, fileName, getBakedCurrentBytes]);

  // Save In-Place (Ctrl+S): overwrites original file if opened from disk, otherwise Quick Saves to Downloads
  const handleSaveInPlaceOrQuick = useCallback(async () => {
    if (!pdfBytes) return;
    if (window.electronAPI?.saveInPlace && activeTab?.filePath) {
      setIsSaving(true);
      try {
        const finalBytes = await getBakedCurrentBytes();
        const uint8 = finalBytes instanceof Uint8Array ? finalBytes : new Uint8Array(finalBytes);
        const res = await window.electronAPI.saveInPlace({
          buffer: uint8,
          filePath: activeTab.filePath
        });
        if (res.success) {
          setSavedFileBanner({
            path: res.filePath,
            msg: 'মূল ফাইলেই সফলভাবে সংরক্ষিত হয়েছে (Saved In-Place)!'
          });
          updateActiveTab({ hasUnsavedChanges: false });
          return;
        }
      } catch (err) {
        console.warn('Save in-place fallback to Quick Save:', err);
      } finally {
        setIsSaving(false);
      }
    }
    await handleQuickSavePdf();
  }, [pdfBytes, activeTab?.filePath, getBakedCurrentBytes, updateActiveTab, handleQuickSavePdf]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey && !editingItem) {
        e.preventDefault();
        handleUndo();
      } else if ((key === 'y' || (key === 'z' && e.shiftKey)) && !editingItem) {
        e.preventDefault();
        handleRedo();
      } else if (key === 's') {
        e.preventDefault();
        if (pdfBytes) handleSaveInPlaceOrQuick();
      } else if (key === 'o') {
        e.preventDefault();
        handleOpenPdf('editor');
      } else if (key === 'f' && pdfBytes) {
        e.preventDefault();
        setActiveView('editor');
        setIsSearchOpen(true);
      } else if (key === 'p' && pdfBytes) {
        e.preventDefault();
        handlePrintPdf();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingItem, pdfBytes, handleUndo, handleRedo, handleSaveInPlaceOrQuick, handleOpenPdf, handlePrintPdf]);

  // Search handler
  const handleRunSearch = async () => {
    if (!pdfProxy || !searchQuery.trim()) return;
    setIsSearching(true);
    try {
      const results = await searchTextInPdf(pdfProxy, searchQuery);
      setSearchResults(results);
      if (results.length > 0) {
        updateActiveTab({ currentPage: results[0].pageNum });
      }
    } finally {
      setIsSearching(false);
    }
  };

  // Page Operations (Auto-baking unsaved annotations first!)
  const handleRotatePage = async (pageIdx, clockwise) => {
    if (!pdfBytes) return;
    setIsSaving(true);
    try {
      const baseBytes = await getBakedCurrentBytes();
      const newBytes = await rotatePageInDoc(baseBytes, pageIdx, clockwise);
      await loadPdfData(newBytes, fileName, activeView, { replaceActive: true });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeletePage = async (pageIdx) => {
    if (!pdfBytes || pageCount <= 1) return;
    if (!window.confirm(`আপনি কি নিশ্চিত যে পৃষ্ঠা ${pageIdx + 1} মুছে ফেলতে চান?`)) return;
    setIsSaving(true);
    try {
      const baseBytes = await getBakedCurrentBytes();
      const newBytes = await deletePageInDoc(baseBytes, pageIdx);
      await loadPdfData(newBytes, fileName, activeView, { replaceActive: true });
    } finally {
      setIsSaving(false);
    }
  };

  const handleMovePage = async (fromIdx, toIdx) => {
    if (!pdfBytes) return;
    setIsSaving(true);
    try {
      const baseBytes = await getBakedCurrentBytes();
      const newBytes = await movePageInDoc(baseBytes, fromIdx, toIdx);
      await loadPdfData(newBytes, fileName, activeView, { replaceActive: true });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteMultiplePages = async (indicesToDelete) => {
    if (!pdfBytes) return;
    setIsSaving(true);
    try {
      const baseBytes = await getBakedCurrentBytes();
      const newBytes = await deleteMultiplePages(baseBytes, indicesToDelete);
      await loadPdfData(newBytes, fileName, 'organizer', { replaceActive: true });
      setSavedFileBanner({ path: fileName, msg: `${indicesToDelete.length}টি পৃষ্ঠা সফলভাবে মুছে ফেলা হয়েছে!` });
    } catch (err) {
      setSavedFileBanner({ path: fileName, msg: 'ত্রুটি: ' + err.message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleExtractPages = async (indices) => {
    if (!pdfBytes || !indices.length) return;
    setIsSaving(true);
    try {
      const baseBytes = await getBakedCurrentBytes();
      const extractedBytes = await extractPagesFromDoc(baseBytes, indices);
      await saveBytesToDisk(
        extractedBytes,
        `extracted_pages_${fileName || 'doc.pdf'}`,
        `${indices.length}টি পৃষ্ঠা এক্সট্র্যাক্ট করে সেভ করা হয়েছে!`,
        true
      );
    } catch (err) {
      setSavedFileBanner({ path: fileName, msg: 'এক্সট্র্যাক্ট ত্রুটি: ' + err.message });
    } finally {
      setIsSaving(false);
    }
  };

  // O(N) Split All Pages -> Clean ZIP Export with Uint8Array IPC
  const handleSplitAllPages = async () => {
    if (!pdfBytes || pageCount <= 0) return;
    setIsSaving(true);
    try {
      const baseBytes = await getBakedCurrentBytes();
      const singlePageDocs = await splitAllPagesFromDoc(baseBytes);
      const baseName = (fileName || 'document').replace(/\.pdf$/i, '');
      const files = singlePageDocs.map((data, idx) => ({
        name: `${baseName}_page_${idx + 1}.pdf`,
        data
      }));
      const zipBytes = await createZipArchive(files);
      const zipName = `${baseName}_split_pages.zip`;

      if (window.electronAPI?.saveBinaryDialog) {
        const res = await window.electronAPI.saveBinaryDialog({
          buffer: zipBytes,
          defaultName: zipName,
          filterName: 'ZIP Archive',
          extensions: ['zip']
        });
        if (res.success) {
          setSavedFileBanner({ path: res.filePath, msg: `${singlePageDocs.length}টি পৃষ্ঠা ZIP ফাইলে সংরক্ষিত হয়েছে!` });
        }
      } else {
        const blob = new Blob([zipBytes], { type: 'application/zip' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = zipName;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      setSavedFileBanner({ path: fileName, msg: 'স্প্লিট ত্রুটি: ' + err.message });
    } finally {
      setIsSaving(false);
    }
  };

  // Memory-efficient PDF to Images ZIP Export
  const handleExportPdfToImages = async () => {
    if (!pdfProxy) return;
    setIsSaving(true);
    try {
      const baseName = (fileName || 'document').replace(/\.pdf$/i, '');
      const { zipBytes, count } = await exportPagesAsImagesZip(pdfProxy, baseName, 1.8);
      const zipName = `${baseName}_images.zip`;

      if (window.electronAPI?.saveBinaryDialog) {
        const res = await window.electronAPI.saveBinaryDialog({
          buffer: zipBytes,
          defaultName: zipName,
          filterName: 'ZIP Archive',
          extensions: ['zip']
        });
        if (res.success) {
          setSavedFileBanner({ path: res.filePath, msg: `${count}টি PNG ছবি ZIP ফাইলে সংরক্ষিত হয়েছে!` });
        }
      } else {
        const blob = new Blob([zipBytes], { type: 'application/zip' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = zipName;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      setSavedFileBanner({ path: fileName, msg: 'ছবি এক্সপোর্ট ত্রুটি: ' + err.message });
    } finally {
      setIsSaving(false);
    }
  };

  // Image to PDF
  const handleImageToPdfSelected = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setIsSaving(true);
    try {
      const urls = await Promise.all(
        files.map(
          (file) =>
            new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result);
              reader.onerror = reject;
              reader.readAsDataURL(file);
            })
        )
      );
      const newPdfBytes = await createPdfFromImages(urls);
      await loadPdfData(newPdfBytes, 'converted_images.pdf', 'editor');
      setSavedFileBanner({
        path: 'converted_images.pdf',
        msg: `${files.length}টি ছবি দিয়ে নতুন পিডিএফ তৈরি সম্পন্ন হয়েছে!`
      });
    } catch (err) {
      setSavedFileBanner({ path: 'images', msg: 'ছবি থেকে পিডিএফ ত্রুটি: ' + err.message });
    } finally {
      setIsSaving(false);
      e.target.value = '';
    }
  };

  // Insert Image / Logo into active page
  const handleInsertImageSelected = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setPendingImage(reader.result);
      setActiveView('editor');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Apply Crop PDF
  const handleApplyCrop = async (cropOptions) => {
    if (!pdfBytes) return;
    setIsSaving(true);
    try {
      const baseBytes = await getBakedCurrentBytes();
      const newBytes = await cropPdfPages(baseBytes, cropOptions);
      await loadPdfData(newBytes, fileName, activeView === 'dashboard' ? 'editor' : activeView, { replaceActive: true });
      setSavedFileBanner({ path: fileName, msg: 'সফলভাবে পিডিএফ ক্রপ করা হয়েছে!' });
    } catch (err) {
      setSavedFileBanner({ path: fileName, msg: 'ক্রপ ত্রুটি: ' + err.message });
    } finally {
      setIsSaving(false);
    }
  };

  // Rotate All Pages (Page Organizer)
  const handleRotateAllPages = async (clockwise = true) => {
    if (!pdfBytes) return;
    setIsSaving(true);
    try {
      const baseBytes = await getBakedCurrentBytes();
      const newBytes = await rotateAllPagesInDoc(baseBytes, clockwise);
      await loadPdfData(newBytes, fileName, activeView, { replaceActive: true });
      setSavedFileBanner({ path: fileName, msg: 'সব পৃষ্ঠা ৯০° ঘোরানো হয়েছে!' });
    } finally {
      setIsSaving(false);
    }
  };

  // Insert Blank Page (Page Organizer)
  const handleInsertBlankPage = async () => {
    if (!pdfBytes) return;
    setIsSaving(true);
    try {
      const baseBytes = await getBakedCurrentBytes();
      const newBytes = await insertBlankPageInDoc(baseBytes);
      await loadPdfData(newBytes, fileName, activeView, { replaceActive: true });
      setSavedFileBanner({ path: fileName, msg: 'নতুন খালি পৃষ্ঠা যুক্ত করা হয়েছে!' });
    } finally {
      setIsSaving(false);
    }
  };

  // Apply Searchable Invisible OCR Text Layer
  const handleMakeSearchablePdf = async (ocrResult) => {
    if (!pdfBytes || !ocrResult) return;
    setIsSaving(true);
    try {
      const baseBytes = await getBakedCurrentBytes();
      const searchableBytes = await makePageSearchableWithOcr(baseBytes, currentPage, ocrResult);
      await loadPdfData(searchableBytes, fileName, 'editor', { replaceActive: true });
      setSavedFileBanner({
        path: fileName,
        msg: `পৃষ্ঠা ${currentPage}-এ ${ocrResult.words.length}টি শব্দের অদৃশ্য সার্চেবল লেয়ার যুক্ত হয়েছে! Ctrl+F দিয়ে খুঁজুন।`
      });
    } catch (err) {
      setSavedFileBanner({ path: fileName, msg: 'সার্চেবল OCR ত্রুটি: ' + err.message });
    } finally {
      setIsSaving(false);
    }
  };

  // Apply Watermark from Custom Modal (Auto-bakes edits first)
  const handleApplyWatermark = async (options) => {
    if (!pdfBytes) return;
    setIsSaving(true);
    try {
      const baseBytes = await getBakedCurrentBytes();
      const newBytes = await addWatermarkToDoc(baseBytes, options);
      await loadPdfData(newBytes, fileName, activeView === 'dashboard' ? 'editor' : activeView, { replaceActive: true });
      setSavedFileBanner({ path: fileName, msg: 'সফলভাবে ওয়াটারমার্ক যুক্ত করা হয়েছে!' });
    } catch (err) {
      setSavedFileBanner({ path: fileName, msg: 'ওয়াটারমার্ক ত্রুটি: ' + err.message });
    } finally {
      setIsSaving(false);
    }
  };

  // Apply Page Numbers from Custom Modal (Auto-bakes edits first)
  const handleApplyPageNumbers = async (options) => {
    if (!pdfBytes) return;
    setIsSaving(true);
    try {
      const baseBytes = await getBakedCurrentBytes();
      const newBytes = await addPageNumbersToDoc(baseBytes, options);
      await loadPdfData(newBytes, fileName, activeView === 'dashboard' ? 'editor' : activeView, { replaceActive: true });
      setSavedFileBanner({ path: fileName, msg: 'সব পৃষ্ঠায় পেজ নম্বর যুক্ত করা হয়েছে!' });
    } catch (err) {
      setSavedFileBanner({ path: fileName, msg: 'পৃষ্ঠা নম্বর ত্রুটি: ' + err.message });
    } finally {
      setIsSaving(false);
    }
  };

  const handleMergeFileSelected = async (e) => {
    const file = e.target.files?.[0];
    if (file && pdfBytes) {
      setIsSaving(true);
      try {
        const baseBytes = await getBakedCurrentBytes();
        const buffer = await file.arrayBuffer();
        const mergedBytes = await mergePdfDocuments(baseBytes, new Uint8Array(buffer));
        await loadPdfData(mergedBytes, fileName, activeView === 'dashboard' ? 'editor' : activeView, { replaceActive: true });
        setSavedFileBanner({ path: fileName, msg: 'ফাইল সফলভাবে মার্জ করা হয়েছে!' });
      } finally {
        setIsSaving(false);
      }
    }
    e.target.value = '';
  };

  const handleChangeFontSize = (newSize) => {
    const safeSize = Math.max(8, Math.min(96, Number(newSize) || 16));
    setFontSize(safeSize);
    if (editingItem) {
      setEditingItem((prev) => (prev ? { ...prev, fontSize: safeSize } : null));
    }
  };

  // Dashboard Hub Tool Dispatcher
  const handleSelectDashboardTool = async (toolId) => {
    const ensurePdf = async (targetView = null) => {
      if (pdfBytes) return true;
      return await handleOpenPdf(targetView);
    };

    switch (toolId) {
      case 'editor':
        if (await ensurePdf('editor')) setActiveView('editor');
        break;
      case 'organize':
        if (await ensurePdf('organizer')) setActiveView('organizer');
        break;
      case 'crop':
        if (await ensurePdf()) setIsCropModalOpen(true);
        break;
      case 'redact':
        if (await ensurePdf('editor')) {
          setCurrentTool('redact');
          setActiveView('editor');
        }
        break;
      case 'split':
        if (await ensurePdf()) setIsSplitModalOpen(true);
        break;
      case 'merge':
        await openModalWithBakedBytes(setIsMultiMergeModalOpen);
        break;
      case 'compress':
        if (await ensurePdf()) await openModalWithBakedBytes(setIsCompressModalOpen);
        break;
      case 'security':
        if (await ensurePdf()) await openModalWithBakedBytes(setIsSecurityModalOpen);
        break;
      case 'ocr':
        if (await ensurePdf('editor')) {
          setActiveView('editor');
          setIsOcrModalOpen(true);
        }
        break;
      case 'pdf-to-word':
        if (await ensurePdf()) setOfficeConvertMode('word');
        break;
      case 'pdf-to-excel':
        if (await ensurePdf()) setOfficeConvertMode('excel');
        break;
      case 'scan-to-pdf':
        setIsScanToPdfModalOpen(true);
        break;
      case 'pdf-to-img':
        if (await ensurePdf()) await handleExportPdfToImages();
        break;
      case 'img-to-pdf':
        setIsImageToPdfModalOpen(true);
        break;
      case 'watermark':
        if (await ensurePdf()) setIsWatermarkModalOpen(true);
        break;
      case 'page-numbers':
        if (await ensurePdf()) setIsPageNumberModalOpen(true);
        break;
      case 'sign':
        if (await ensurePdf('editor')) {
          setActiveView('editor');
          setIsSignatureModalOpen(true);
        }
        break;
      default:
        setActiveView('editor');
    }
  };

  // Drag & Drop PDF anywhere
  const handleDrop = async (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type === 'application/pdf') {
      const buffer = await file.arrayBuffer();
      await loadPdfData(new Uint8Array(buffer), file.name, 'editor');
    }
  };

  return (
    <div
      className="flex flex-col h-screen w-screen bg-surface text-on-surface overflow-hidden font-body relative"
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      {/* Sticky Top Application Shell (Stitch Studio Header) */}
      <header className="bg-surface-container-lowest border-b border-outline-variant px-4 sm:px-6 py-2.5 flex items-center justify-between text-xs select-none z-30">
        <div className="flex items-center gap-5">
          <div
            onClick={() => setActiveView('dashboard')}
            className="flex items-center gap-2.5 cursor-pointer group shrink-0"
          >
            <div className="w-9 h-9 rounded-xl bg-primary text-on-primary flex items-center justify-center shadow-sm group-hover:bg-primary-container transition-colors">
              <Zap className="w-4 h-4 fill-white" />
            </div>
            <div className="flex flex-col">
              <span className="font-headline font-semibold text-on-surface text-[16px] leading-tight">
                GT PDF Editor
              </span>
              <span className="font-label text-[10px] font-semibold text-on-surface-variant tracking-wider">
                v2.4 · LOCAL STUDIO
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-surface-container-low p-1 rounded-full border border-outline-variant">
            <button
              onClick={() => setActiveView('dashboard')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-semibold transition-colors text-xs ${
                activeView === 'dashboard'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>টুলস হাব</span>
            </button>

            <button
              onClick={() => (pdfBytes ? setActiveView('editor') : handleOpenPdf('editor'))}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-semibold transition-colors text-xs ${
                activeView === 'editor'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <FileEdit className="w-3.5 h-3.5" />
              <span>এডিটর</span>
            </button>

            <button
              onClick={() => (pdfBytes ? setActiveView('organizer') : handleOpenPdf('organizer'))}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full font-semibold transition-colors text-xs ${
                activeView === 'organizer'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Copy className="w-3.5 h-3.5" />
              <span>পেজ অর্গানাইজার</span>
            </button>
          </div>
        </div>

        {/* Right Quick Action Buttons */}
        <div className="flex items-center gap-2">
          {pdfBytes ? (
            <>
              <button
                onClick={() => openModalWithBakedBytes(setIsCompressModalOpen)}
                className="hidden sm:flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-container-low hover:bg-primary-tint text-on-surface-variant hover:text-on-primary-tint border border-outline-variant text-xs font-semibold transition-colors"
              >
                <span>কম্প্রেস</span>
              </button>
              <button
                onClick={() => setIsSplitModalOpen(true)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-surface-container-low hover:bg-primary-tint text-on-surface-variant hover:text-on-primary-tint border border-outline-variant text-xs font-semibold transition-colors"
              >
                <Scissors className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">স্প্লিট</span>
              </button>
              <button
                onClick={handleQuickSavePdf}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-primary hover:bg-primary-container text-on-primary font-semibold transition-colors shadow-sm text-xs active:scale-95"
              >
                <Zap className="w-3.5 h-3.5 fill-white" />
                <span>কুইক সেভ</span>
              </button>
            </>
          ) : (
            <button
              onClick={() => handleOpenPdf('editor')}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-primary hover:bg-primary-container text-on-primary font-semibold transition-colors shadow-sm text-xs"
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>পিডিএফ ওপেন করুন</span>
            </button>
          )}
        </div>
      </header>

      {/* Multi-Tab Document Bar */}
      {tabs.length > 0 && (
        <div className="bg-surface-container-low border-b border-outline-variant px-4 py-1.5 flex items-center gap-1.5 overflow-x-auto select-none z-20">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTabId;
            return (
              <div
                key={tab.id}
                onClick={() => {
                  setActiveTabId(tab.id);
                  if (activeView === 'dashboard') setActiveView('editor');
                }}
                className={`group flex items-center gap-2 px-3 py-1 rounded-full text-xs cursor-pointer transition max-w-[230px] border ${
                  isActive
                    ? 'bg-surface-container-lowest border-primary text-on-surface font-semibold shadow-sm'
                    : 'bg-surface-container/60 border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-lowest/70'
                }`}
              >
                <FileText className={`w-3.5 h-3.5 flex-shrink-0 ${isActive ? 'text-primary' : 'text-outline'}`} />
                <span className="truncate">{tab.fileName}</span>
                {tab.hasUnsavedChanges && (
                  <span className="w-1.5 h-1.5 rounded-full bg-secondary flex-shrink-0" title="আনসেভড পরিবর্তন" />
                )}
                <button
                  onClick={(e) => handleCloseTab(e, tab.id)}
                  className="p-0.5 rounded-full hover:bg-surface-container text-outline hover:text-on-surface"
                  title="ট্যাব বন্ধ করুন"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
          <button
            onClick={() => handleOpenPdf('editor')}
            className="flex items-center gap-1 p-1.5 rounded-full text-xs text-on-surface-variant hover:text-primary hover:bg-surface-container-lowest border border-transparent hover:border-outline-variant transition flex-shrink-0"
            title="নতুন ট্যাবে আরেকটি পিডিএফ খুলুন"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Saving Overlay Spinner */}
      {isSaving && (
        <div className="fixed inset-0 z-50 bg-on-surface/30 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-surface-container-lowest border border-outline-variant px-6 py-4 rounded-2xl shadow-xl flex items-center gap-3">
            <Loader2 className="w-5 h-5 text-primary animate-spin" />
            <span className="text-sm font-semibold text-on-surface">পিডিএফ প্রসেস ও সংরক্ষণ করা হচ্ছে...</span>
          </div>
        </div>
      )}

      {/* Prominent Saved Notification Card */}
      {savedFileBanner && (
        <div className="fixed top-20 right-6 z-50 bg-surface-container-lowest border-2 border-primary text-on-surface p-4 rounded-2xl shadow-xl flex flex-col gap-2.5 max-w-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-primary font-bold text-sm">
              <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
              <span>{savedFileBanner.msg}</span>
            </div>
            <button onClick={() => setSavedFileBanner(null)} className="text-outline hover:text-on-surface p-1">
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs text-on-surface-variant font-label bg-surface-container-low px-2.5 py-1.5 rounded-lg border border-outline-variant break-all select-all">
            {savedFileBanner.path}
          </p>
          <div className="flex items-center gap-2 pt-1">
            {window.electronAPI && savedFileBanner.path?.includes('\\') && (
              <>
                <button
                  onClick={() => window.electronAPI.openFileInSystem(savedFileBanner.path)}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 bg-primary hover:bg-primary-container rounded-full text-xs font-semibold text-on-primary shadow-sm"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>ফাইলটি খুলুন</span>
                </button>
                <button
                  onClick={() => window.electronAPI.showInFolder(savedFileBanner.path)}
                  className="flex items-center gap-1.5 px-3.5 py-1.5 bg-surface-container-low hover:bg-surface-container rounded-full text-xs font-semibold text-on-surface border border-outline-variant"
                >
                  <Folder className="w-3.5 h-3.5 text-secondary" />
                  <span>ফোল্ডার দেখুন</span>
                </button>
              </>
            )}
            <button
              onClick={() => setSavedFileBanner(null)}
              className="ml-auto text-xs font-semibold text-on-surface-variant hover:text-primary px-2 py-1"
            >
              ঠিক আছে
            </button>
          </div>
        </div>
      )}

      {/* Hidden file inputs */}
      <input type="file" ref={fileInputRef} onChange={handleFileInputChange} accept="application/pdf" className="hidden" />
      <input type="file" ref={mergeInputRef} onChange={handleMergeFileSelected} accept="application/pdf" className="hidden" />
      <input type="file" ref={imageToPdfInputRef} onChange={handleImageToPdfSelected} accept="image/png,image/jpeg,image/webp" multiple className="hidden" />
      <input type="file" ref={insertImageInputRef} onChange={handleInsertImageSelected} accept="image/png,image/jpeg,image/webp" className="hidden" />

      {/* MAIN VIEWPORT SWITCHER */}
      {activeView === 'dashboard' ? (
        <DashboardHub
          onSelectTool={handleSelectDashboardTool}
          onOpenPdf={() => handleOpenPdf('editor')}
          onCreateSample={handleCreateSamplePdf}
          hasLoadedPdf={!!pdfBytes}
          fileName={fileName}
          recentFiles={recentFiles}
          onOpenRecentFile={handleOpenRecentFile}
        />
      ) : activeView === 'organizer' && pdfBytes ? (
        <PageOrganizerGrid
          pageCount={pageCount}
          thumbnails={thumbnails}
          onRotatePage={handleRotatePage}
          onRotateAllPages={handleRotateAllPages}
          onInsertBlankPage={handleInsertBlankPage}
          onDeletePage={handleDeletePage}
          onMovePage={handleMovePage}
          onDeleteMultiplePages={handleDeleteMultiplePages}
          onExtractPages={handleExtractPages}
          onOpenSplitModal={() => setIsSplitModalOpen(true)}
          onBackToEditor={() => setActiveView('editor')}
          onSaveCurrentDoc={handleQuickSavePdf}
        />
      ) : pdfBytes ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          <Toolbar
            currentTool={currentTool}
            setCurrentTool={setCurrentTool}
            color={color}
            setColor={setColor}
            fontSize={fontSize}
            onFontSizeChange={handleChangeFontSize}
            strokeWidth={strokeWidth}
            setStrokeWidth={setStrokeWidth}
            zoom={zoom}
            setZoom={(updater) =>
              updateActiveTab((tab) => ({
                ...tab,
                zoom: typeof updater === 'function' ? updater(tab.zoom) : updater
              }))
            }
            onFitPage={() => handleFitPage()}
            onFitWidth={handleFitWidth}
            currentPage={currentPage}
            pageCount={pageCount}
            onPrevPage={() => updateActiveTab({ currentPage: Math.max(1, currentPage - 1) })}
            onNextPage={() => updateActiveTab({ currentPage: Math.min(pageCount, currentPage + 1) })}
            onOpenPdf={() => handleOpenPdf('editor')}
            onSavePdf={handleSavePdf}
            onQuickSavePdf={handleQuickSavePdf}
            onOpenSignatureModal={() => setIsSignatureModalOpen(true)}
            onInsertImage={() => insertImageInputRef.current?.click()}
            onOpenStampModal={() => setIsStampModalOpen(true)}
            onToggleSearch={() => setIsSearchOpen((v) => !v)}
            onPrintPdf={handlePrintPdf}
            onOpenOcrModal={() => setIsOcrModalOpen(true)}
            onUndo={handleUndo}
            canUndo={undoStack.length > 0}
            onRedo={handleRedo}
            canRedo={redoStack.length > 0}
            hasForms={formFields.length > 0}
            onToggleForms={() => setShowFormsModal(true)}
            showFormsModal={showFormsModal}
            onGoToOrganizer={() => setActiveView('organizer')}
            onOpenSplit={() => setIsSplitModalOpen(true)}
          />

          {/* Status Bar */}
          <div className="bg-surface-container-low border-b border-outline-variant px-4 py-1 text-[11px] text-on-surface-variant flex items-center justify-between">
            <div className="flex items-center gap-2 truncate">
              <span className="font-semibold text-on-surface truncate">{fileName}</span>
              <span>•</span>
              {currentTool === 'editText' ? (
                <span className="text-primary flex items-center gap-1 font-semibold">
                  <Edit3 className="w-3 h-3" /> ওভারলে এডিট: লেখার উপর ক্লিক করে নতুন লেখা বসান (সিকিউরিটি রিড্যাকশনের জন্য নয়)।
                </span>
              ) : currentTool === 'redact' ? (
                <span className="text-error font-semibold">
                  স্থায়ী রিড্যাক্ট: গোপন লেখার উপর কালো বক্স আঁকুন — সেভ করলে নিচের টেক্সট স্থায়ীভাবে মুছে যাবে।
                </span>
              ) : (
                <span>শর্টকাট: Ctrl+S সেভ • Ctrl+F খুঁজুন • Ctrl+Z/Y আনডু/রিডু • Ctrl+P প্রিন্ট</span>
              )}
            </div>
            <div className="flex-shrink-0 text-on-surface-variant font-label text-[10px] hidden md:block">
              পৃষ্ঠা {currentPage} / {pageCount}
            </div>
          </div>

          <div className="flex-1 flex overflow-hidden">
            <SidebarThumbnails
              pageCount={pageCount}
              currentPage={currentPage}
              onSelectPage={(p) => updateActiveTab({ currentPage: p })}
              onRotatePage={handleRotatePage}
              onDeletePage={handleDeletePage}
              onMovePage={handleMovePage}
              onMergeClick={() => openModalWithBakedBytes(setIsMultiMergeModalOpen)}
              thumbnails={thumbnails}
            />

            <PdfCanvasViewer
              containerRef={containerRef}
              pdfProxy={pdfProxy}
              currentPage={currentPage}
              zoom={zoom}
              currentTool={currentTool}
              color={color}
              fontSize={fontSize}
              onFontSizeChange={handleChangeFontSize}
              strokeWidth={strokeWidth}
              annotations={annotations}
              onAddAnnotation={handleAddAnnotation}
              onDeleteAnnotation={handleDeleteAnnotation}
              onUpdateAnnotation={handleUpdateAnnotation}
              pendingSignature={pendingSignature}
              onClearPendingSignature={() => setPendingSignature(null)}
              pendingImage={pendingImage}
              onClearPendingImage={() => setPendingImage(null)}
              pendingStamp={pendingStamp}
              onClearPendingStamp={() => setPendingStamp(null)}
              editingItem={editingItem}
              setEditingItem={setEditingItem}
              isSearchOpen={isSearchOpen}
              onCloseSearch={() => setIsSearchOpen(false)}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              searchResults={searchResults}
              isSearching={isSearching}
              onRunSearch={handleRunSearch}
              onJumpToPage={(p) => updateActiveTab({ currentPage: p })}
            />
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center p-8 bg-surface">
          <div className="max-w-md w-full bg-surface-container-lowest border border-outline-variant rounded-2xl p-8 flex flex-col items-center text-center shadow-sm">
            <div className="w-16 h-16 rounded-2xl bg-primary-tint text-on-primary-tint flex items-center justify-center mb-5">
              <FileUp className="w-8 h-8" />
            </div>
            <h2 className="font-headline text-xl font-bold text-on-surface mb-2">GT PDF Editor</h2>
            <p className="text-sm text-on-surface-variant mb-6">যেকোনো পিডিএফ ফাইল ড্র্যাগ করে ছেড়ে দিন অথবা নিচের বাটন চাপুন।</p>
            <div className="flex flex-col gap-3 w-full">
              <button
                onClick={() => handleOpenPdf('editor')}
                className="flex items-center justify-center gap-2 w-full py-3 px-4 rounded-full bg-primary hover:bg-primary-container text-on-primary font-semibold shadow-sm transition-colors"
              >
                <FileUp className="w-4 h-4" />
                <span>পিডিএফ ফাইল ওপেন করুন</span>
              </button>
              <button
                onClick={handleCreateSamplePdf}
                className="flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-full bg-surface-container-low hover:bg-surface-container text-on-surface text-xs font-semibold border border-outline-variant transition-colors"
              >
                <Sparkles className="w-4 h-4 text-secondary" />
                <span>স্যাম্পল ডেমো পেজ তৈরি করুন</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Password Prompt for Encrypted PDFs */}
      <PasswordPromptModal
        isOpen={Boolean(passwordRequest)}
        fileName={passwordRequest?.name}
        errorMsg={passwordRequest?.errorMsg}
        onCancel={() => setPasswordRequest(null)}
        onSubmit={async (pwd) => {
          const req = passwordRequest;
          if (!req) return;
          await loadPdfData(req.bytes, req.name, req.targetView, {
            ...req.options,
            password: pwd
          });
        }}
      />

      {/* ALL PRO MODALS */}
      <SignatureModal
        isOpen={isSignatureModalOpen}
        onClose={() => setIsSignatureModalOpen(false)}
        onSave={(dataUrl) => setPendingSignature(dataUrl)}
      />

      <StampModal
        isOpen={isStampModalOpen}
        onClose={() => setIsStampModalOpen(false)}
        onSelectStamp={(dataUrl) => setPendingStamp(dataUrl)}
      />

      <SplitModal
        isOpen={isSplitModalOpen}
        onClose={() => setIsSplitModalOpen(false)}
        pageCount={pageCount}
        onExtractRange={handleExtractPages}
        onSplitAllPages={handleSplitAllPages}
      />

      <WatermarkModal
        isOpen={isWatermarkModalOpen}
        onClose={() => setIsWatermarkModalOpen(false)}
        onApply={handleApplyWatermark}
      />

      <PageNumberModal
        isOpen={isPageNumberModalOpen}
        onClose={() => setIsPageNumberModalOpen(false)}
        onApply={handleApplyPageNumbers}
      />

      <CompressModal
        isOpen={isCompressModalOpen}
        onClose={() => {
          setIsCompressModalOpen(false);
          setModalBakedBytes(null);
        }}
        pdfBytes={modalBakedBytes || pdfBytes}
        fileName={fileName}
        onApplyCompressed={async (bytes) => {
          await loadPdfData(bytes, buildPrefixedName('compressed', fileName), 'editor', { replaceActive: true });
          setSavedFileBanner({ path: fileName, msg: 'কম্প্রেসড পিডিএফ এডিটরে লোড করা হয়েছে!' });
        }}
        onSaveCompressed={async (bytes) => {
          await saveBytesToDisk(bytes, buildPrefixedName('compressed', fileName), 'কম্প্রেসড পিডিএফ সফলভাবে সংরক্ষিত হয়েছে!', true);
        }}
      />

      <MultiMergeModal
        isOpen={isMultiMergeModalOpen}
        onClose={() => {
          setIsMultiMergeModalOpen(false);
          setModalBakedBytes(null);
        }}
        initialFile={modalBakedBytes || pdfBytes ? { id: 'current', name: fileName, bytes: modalBakedBytes || pdfBytes } : null}
        onMerged={async (mergedBytes, name) => {
          await loadPdfData(mergedBytes, name, 'editor');
          setSavedFileBanner({ path: name, msg: 'একাধিক পিডিএফ সফলভাবে মার্জ করা হয়েছে!' });
        }}
      />

      <SecurityModal
        isOpen={isSecurityModalOpen}
        onClose={() => {
          setIsSecurityModalOpen(false);
          setModalBakedBytes(null);
        }}
        pdfBytes={modalBakedBytes || pdfBytes}
        fileName={fileName}
        onSaveResult={async (bytes, name, msg) => {
          await saveBytesToDisk(bytes, name, msg, false);
        }}
      />

      <OcrModal
        isOpen={isOcrModalOpen}
        onClose={() => setIsOcrModalOpen(false)}
        pdfProxy={pdfProxy}
        currentPage={currentPage}
        onMakeSearchablePdf={handleMakeSearchablePdf}
        onInsertTextToPage={(text) => {
          handleAddAnnotation({
            id: 'ocr_txt_' + Date.now(),
            type: 'text',
            x: 40,
            y: 40,
            text,
            fontSize: 13,
            fontWeight: 'normal',
            fontStyle: 'normal',
            fontFamily: 'sans',
            color: '#0f172a',
            viewWidth: 600,
            viewHeight: 800
          });
        }}
      />

      <CropModal
        isOpen={isCropModalOpen}
        onClose={() => setIsCropModalOpen(false)}
        currentPage={currentPage}
        pageCount={pageCount}
        previewThumb={thumbnails[currentPage]}
        onApply={handleApplyCrop}
      />

      <ImageToPdfModal
        isOpen={isImageToPdfModalOpen}
        onClose={() => setIsImageToPdfModalOpen(false)}
        onCreated={async (bytes, name, count) => {
          await loadPdfData(bytes, name, 'editor');
          setSavedFileBanner({ path: name, msg: `${count}টি ছবি দিয়ে নতুন পিডিএফ তৈরি সম্পন্ন হয়েছে!` });
        }}
      />

      <ScanToPdfModal
        isOpen={isScanToPdfModalOpen}
        onClose={() => setIsScanToPdfModalOpen(false)}
        onCreated={async (bytes, name, count) => {
          await loadPdfData(bytes, name, 'editor');
          setSavedFileBanner({ path: name, msg: `${count}টি স্ক্যান করা পৃষ্ঠা দিয়ে PDF তৈরি সম্পন্ন হয়েছে!` });
        }}
      />

      <ConvertOfficeModal
        isOpen={Boolean(officeConvertMode)}
        mode={officeConvertMode || 'word'}
        onClose={() => setOfficeConvertMode(null)}
        pdfProxy={pdfProxy}
        fileName={fileName}
        onSaveExport={async ({ bytes, defaultName, filterName, extensions, mime, msg }) => {
          const uint8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
          if (window.electronAPI?.saveBinaryDialog) {
            const res = await window.electronAPI.saveBinaryDialog({
              buffer: uint8,
              defaultName,
              filterName,
              extensions
            });
            if (res.success) {
              setSavedFileBanner({ path: res.filePath, msg });
            }
          } else {
            const blob = new Blob([uint8], { type: mime });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = defaultName;
            a.click();
            URL.revokeObjectURL(url);
            setSavedFileBanner({ path: defaultName, msg });
          }
        }}
      />

      <FormFieldsModal
        isOpen={showFormsModal}
        onClose={() => setShowFormsModal(false)}
        fields={formFields}
        formValues={formValues}
        onChangeValue={(name, val) =>
          updateActiveTab((tab) => ({
            ...tab,
            hasUnsavedChanges: true,
            formValues: { ...tab.formValues, [name]: val }
          }))
        }
        onSave={() => {
          setSavedFileBanner({
            path: fileName,
            msg: 'ফর্মের তথ্য আপডেট হয়েছে! সেভ করার সময় এটি পিডিএফে লেখা হবে।'
          });
        }}
      />
    </div>
  );
}
