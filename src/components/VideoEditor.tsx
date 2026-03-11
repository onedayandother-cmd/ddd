import React, { useState, useRef, useEffect } from 'react';
import { Asset, Layer } from '../types';
import MediaLibrary from './MediaLibrary';
import Preview, { PreviewRef } from './Preview';
import Timeline from './Timeline';
import PropertiesPanel from './PropertiesPanel';
import Toolbar from './Toolbar';
import { Loader2 } from 'lucide-react';
import { desktopAPI, isDesktopApp } from '../services/desktop';
import { GoogleGenAI } from '@google/genai';
import { analyzeVideoAudio } from '../services/gemini';

export default function VideoEditor() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [layers, setLayers] = useState<Layer[]>([
    {
      id: 'initial-text',
      assetId: 'text-initial',
      type: 'text',
      name: 'نص ترحيبي',
      startTime: 0,
      duration: 5,
      offset: 0,
      x: 1920 / 2,
      y: 1080 / 2,
      width: 800,
      height: 200,
      opacity: 1,
      text: 'مرحباً بك في ChromaEdit Pro',
      fontSize: 100,
      fontFamily: 'Inter',
      color: '#ffffff',
      textAlign: 'center',
      chromaKeyEnabled: false,
      chromaColor: '#00ff00',
      chromaSimilarity: 0.4,
      chromaSmoothness: 0.1,
      brightness: 1,
      contrast: 1,
      saturation: 1,
      blur: 0,
      vignette: 0,
      volume: 1,
      pan: 0,
      muted: false,
      noiseReduction: 0,
      autoDucking: false,
      vocalIsolation: false,
      transitionIn: { type: 'fade', duration: 1, easing: 'ease-in-out' },
      transitionOut: { type: 'fade', duration: 1, easing: 'ease-in-out' },
      playbackRate: 1,
      filterPreset: 'none',
    },
    {
      id: 'initial-subtitle',
      assetId: 'text-subtitle',
      type: 'text',
      name: 'نص فرعي',
      startTime: 1,
      duration: 4,
      offset: 0,
      x: 1920 / 2,
      y: 1080 - 150,
      width: 1200,
      height: 100,
      opacity: 1,
      text: 'محرر الفيديو الاحترافي بالذكاء الاصطناعي',
      fontSize: 60,
      fontFamily: 'Inter',
      color: '#10b981',
      textAlign: 'center',
      chromaKeyEnabled: false,
      chromaColor: '#00ff00',
      chromaSimilarity: 0.4,
      chromaSmoothness: 0.1,
      brightness: 1,
      contrast: 1,
      saturation: 1,
      blur: 0,
      vignette: 0,
      volume: 1,
      pan: 0,
      muted: false,
      noiseReduction: 0,
      autoDucking: false,
      vocalIsolation: false,
      transitionIn: { type: 'slide-up', duration: 0.8, easing: 'ease-out' },
      transitionOut: { type: 'fade', duration: 0.5, easing: 'ease-in' },
      playbackRate: 1,
      filterPreset: 'none',
    }
  ]);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedLayerIds, setSelectedLayerIds] = useState<string[]>([]);
  
  const previewRef = useRef<PreviewRef>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const selectedLayer = layers.find(l => selectedLayerIds.includes(l.id));

  const updateLayer = (id: string, updates: Partial<Layer>) => {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, ...updates } : l));
  };

  const processFileUrl = (url: string, name: string, mimeType: string) => {
    const id = Math.random().toString(36).substring(7);
    let type: 'video' | 'image' | 'audio' | 'text' = 'image';
    let element: HTMLVideoElement | HTMLImageElement | HTMLAudioElement;

    if (mimeType.startsWith('video/')) {
      type = 'video';
      const video = document.createElement('video');
      video.src = url;
      video.playsInline = true;
      video.crossOrigin = 'anonymous';
      video.load();
      element = video;
      element.onloadedmetadata = () => {
        setAssets((prev) => [...prev, { id, type, url, element, duration: (element as HTMLVideoElement).duration, name }]);
      };
    } else if (mimeType.startsWith('image/')) {
      type = 'image';
      element = new Image();
      element.src = url;
      element.onload = () => {
        setAssets((prev) => [...prev, { id, type, url, element, duration: 5, name }]);
      };
    } else if (mimeType.startsWith('audio/')) {
      type = 'audio';
      element = new Audio(url);
      element.onloadedmetadata = () => {
        setAssets((prev) => [...prev, { id, type, url, element, duration: (element as HTMLAudioElement).duration, name }]);
      };
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach((file: File) => {
      const url = URL.createObjectURL(file);
      processFileUrl(url, file.name, file.type);
    });
  };

  const handleImport = async () => {
    if (isDesktopApp()) {
      const filePaths = await desktopAPI.openFile();
      if (filePaths && filePaths.length > 0) {
        filePaths.forEach(filePath => {
          const url = `file://${filePath.replace(/\\/g, '/')}`;
          const name = filePath.split(/[/\\]/).pop() || 'Unknown File';
          const ext = name.split('.').pop()?.toLowerCase();
          let mimeType = 'application/octet-stream';
          if (['mp4', 'webm', 'ogg', 'mov'].includes(ext || '')) mimeType = `video/${ext}`;
          else if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext || '')) mimeType = `image/${ext}`;
          else if (['mp3', 'wav', 'ogg'].includes(ext || '')) mimeType = `audio/${ext}`;
          processFileUrl(url, name, mimeType);
        });
      }
    } else {
      fileInputRef.current?.click();
    }
  };

  const handleAddText = () => {
    const id = Math.random().toString(36).substring(7);
    const assetId = 'text-' + id;
    setAssets(prev => [...prev, { id: assetId, type: 'text', duration: 5, name: 'طبقة نصية' }]);
    
    const newLayer: Layer = {
      id,
      assetId,
      type: 'text',
      name: 'طبقة نصية',
      startTime: currentTime,
      duration: 5,
      offset: 0,
      x: 1920 / 2,
      y: 1080 / 2,
      width: 800,
      height: 200,
      opacity: 1,
      text: 'انقر مرتين للتعديل',
      fontSize: 120,
      fontFamily: 'Inter',
      color: '#ffffff',
      textAlign: 'center',
      chromaKeyEnabled: false,
      chromaColor: '#00ff00',
      chromaSimilarity: 0.4,
      chromaSmoothness: 0.1,
      brightness: 1,
      contrast: 1,
      saturation: 1,
      blur: 0,
      vignette: 0,
      volume: 1,
      pan: 0,
      muted: false,
      noiseReduction: 0,
      autoDucking: false,
      vocalIsolation: false,
      transitionIn: { type: 'none', duration: 1, easing: 'ease-in-out' },
      transitionOut: { type: 'none', duration: 1, easing: 'ease-in-out' },
      playbackRate: 1,
      filterPreset: 'none',
    };
    setLayers(prev => [...prev, newLayer]);
    setSelectedLayerIds([id]);
  };

  const handleDeleteLayer = () => {
    if (selectedLayerIds.length === 0) return;
    setLayers(prev => prev.filter(l => !selectedLayerIds.includes(l.id)));
    setSelectedLayerIds([]);
  };

  const handleDuplicateLayer = () => {
    if (selectedLayerIds.length === 0) return;
    const newLayers: Layer[] = [];
    selectedLayerIds.forEach(id => {
      const layer = layers.find(l => l.id === id);
      if (layer) {
        const newId = Math.random().toString(36).substring(7);
        newLayers.push({
          ...layer,
          id: newId,
          startTime: layer.startTime + 0.5,
        });
      }
    });
    setLayers(prev => [...prev, ...newLayers]);
    setSelectedLayerIds(newLayers.map(l => l.id));
  };

  const handleMoveLayerUp = () => {
    if (selectedLayerIds.length === 0) return;
    const id = selectedLayerIds[0];
    const index = layers.findIndex(l => l.id === id);
    if (index < layers.length - 1) {
      const newLayers = [...layers];
      [newLayers[index], newLayers[index + 1]] = [newLayers[index + 1], newLayers[index]];
      setLayers(newLayers);
    }
  };

  const handleMoveLayerDown = () => {
    if (selectedLayerIds.length === 0) return;
    const id = selectedLayerIds[0];
    const index = layers.findIndex(l => l.id === id);
    if (index > 0) {
      const newLayers = [...layers];
      [newLayers[index], newLayers[index - 1]] = [newLayers[index - 1], newLayers[index]];
      setLayers(newLayers);
    }
  };

  const handleTranscribe = async () => {
    if (!selectedLayer || (selectedLayer.type !== 'video' && selectedLayer.type !== 'audio')) return;
    const asset = assets.find(a => a.id === selectedLayer.assetId);
    if (!asset) return;

    setIsTranscribing(true);
    try {
      let blob: Blob;
      if (asset.file) blob = asset.file;
      else if (asset.url) {
        const response = await fetch(asset.url);
        blob = await response.blob();
      } else throw new Error("No file or URL found for asset");

      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve, reject) => {
        reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = reject;
      });
      reader.readAsDataURL(blob);
      const base64Data = await base64Promise;

      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: {
          parts: [
            { inlineData: { mimeType: blob.type || 'audio/mp3', data: base64Data } },
            { text: "Transcribe the speech in this audio/video file. Return ONLY the plain text transcription, with no additional formatting or commentary." },
          ],
        },
      });

      const transcript = response.text?.trim();
      if (transcript) {
        const id = Math.random().toString(36).substring(7);
        const newTextLayer: Layer = {
          id,
          assetId: 'text-asset-' + id,
          type: 'text',
          name: 'Auto-Transcript',
          text: transcript,
          startTime: selectedLayer.startTime,
          duration: selectedLayer.duration,
          offset: 0,
          x: 1920 / 2,
          y: 1080 - 150,
          width: 800,
          height: 100,
          opacity: 1,
          fontSize: 60,
          color: '#ffffff',
          textAlign: 'center',
          chromaKeyEnabled: false,
          chromaColor: '#00ff00',
          chromaSimilarity: 0.1,
          chromaSmoothness: 0.1,
          brightness: 1,
          contrast: 1,
          saturation: 1,
          blur: 0,
          volume: 1,
          pan: 0,
          muted: false,
          noiseReduction: 0,
          transitionIn: { type: 'fade', duration: 0.5, easing: 'ease-in-out' },
          transitionOut: { type: 'fade', duration: 0.5, easing: 'ease-in-out' },
          vignette: 0,
          playbackRate: 1,
          filterPreset: 'none',
        };
        setLayers(prev => [...prev, newTextLayer]);
        setSelectedLayerIds([id]);
      }
    } catch (error) {
      console.error("Transcription failed:", error);
      alert("فشل التفريغ النصي للصوت.");
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleAnalyzeSounds = async () => {
    if (!selectedLayer || (selectedLayer.type !== 'video' && selectedLayer.type !== 'audio')) return;
    const asset = assets.find(a => a.id === selectedLayer.assetId);
    if (!asset) return;

    setIsAnalyzing(true);
    try {
      let blob: Blob;
      if (asset.file) blob = asset.file;
      else if (asset.url) {
        const response = await fetch(asset.url);
        blob = await response.blob();
      } else throw new Error("No file or URL found for asset");

      const reader = new FileReader();
      const base64Promise = new Promise<string>((resolve, reject) => {
        reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
        reader.onerror = reject;
      });
      reader.readAsDataURL(blob);
      const base64Data = await base64Promise;

      const analysis = await analyzeVideoAudio(base64Data, blob.type || 'audio/mp3');
      if (analysis) {
        updateLayer(selectedLayer.id, { 
          audioAnalysis: analysis,
          mutedSoundCategories: []
        });
      }
    } catch (error) {
      console.error("Sound analysis failed:", error);
      alert("فشل تحليل الأصوات.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSnapshot = () => {
    const dataUrl = previewRef.current?.getSnapshot();
    if (dataUrl) {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `snapshot-${currentTime.toFixed(2)}s.png`;
      a.click();
    }
  };

  const handleExport = async () => {
    if (isExporting) return;
    const maxDuration = layers.reduce((max, layer) => Math.max(max, layer.startTime + layer.duration), 0);
    if (maxDuration === 0) {
      alert("التايم لاين فارغ. أضف بعض الوسائط قبل التصدير.");
      return;
    }
    setIsExporting(true);
    setExportProgress(0);
    setCurrentTime(0);
    setIsPlaying(false);
    await new Promise(r => setTimeout(r, 100));
    previewRef.current?.startRecording();
    setIsPlaying(true);
  };

  useEffect(() => {
    if (isExporting) {
      const maxDuration = layers.reduce((max, layer) => Math.max(max, layer.startTime + layer.duration), 0);
      setExportProgress((currentTime / maxDuration) * 100);
      if (currentTime >= maxDuration) {
        setIsPlaying(false);
        setIsExporting(false);
        setExportProgress(100);
        previewRef.current?.stopRecording().then(async blob => {
          if (isDesktopApp()) {
            try {
              const savePath = await desktopAPI.saveFile('chromaedit-export.webm');
              if (savePath) {
                const buffer = await blob.arrayBuffer();
                const success = await desktopAPI.saveBuffer(savePath, buffer);
                if (success) alert(`Video exported successfully to:\n${savePath}`);
                else alert('Failed to save video to disk.');
              }
            } catch (err) {
              console.error("Desktop save error:", err);
              alert("Error saving file natively.");
            }
          } else {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'chromaedit-export.webm';
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          }
        });
      }
    }
  }, [currentTime, isExporting, layers]);

  return (
    <div className="flex flex-col flex-1 w-full h-full overflow-hidden" dir="rtl">
      <header className="bg-neutral-900 border-b border-neutral-800 px-4 py-2 flex items-center justify-between shrink-0">
        <h1 className="text-lg font-bold tracking-tight text-emerald-400">ChromaEdit Pro</h1>
        <div className="flex gap-2 items-center">
           {isExporting && (
             <div className="flex items-center gap-2 ml-4">
               <Loader2 size={16} className="text-emerald-400 animate-spin" />
               <span className="text-xs text-neutral-300 font-medium">
                 جاري التصدير... {Math.min(100, Math.round(exportProgress))}%
               </span>
               <div className="w-20 h-1 bg-neutral-800 rounded-full overflow-hidden">
                 <div 
                   className="h-full bg-emerald-500 transition-all duration-200" 
                   style={{ width: `${Math.min(100, exportProgress)}%` }}
                 />
               </div>
             </div>
           )}
           <button 
             className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
             onClick={handleExport}
             disabled={isExporting || layers.length === 0}
           >
             {isExporting ? 'جاري التصدير...' : 'تصدير الفيديو'}
           </button>
        </div>
      </header>

      <Toolbar 
        selectedLayerIds={selectedLayerIds}
        layers={layers}
        setLayers={setLayers}
        onAddText={handleAddText}
        onImport={handleImport}
        onExport={handleExport}
        onSnapshot={handleSnapshot}
        onDelete={handleDeleteLayer}
        onDuplicate={handleDuplicateLayer}
        onMoveUp={handleMoveLayerUp}
        onMoveDown={handleMoveLayerDown}
        onTranscribe={handleTranscribe}
        onAnalyzeSounds={handleAnalyzeSounds}
        isTranscribing={isTranscribing}
        isAnalyzing={isAnalyzing}
        isExporting={isExporting}
      />

      <div className="flex flex-1 overflow-hidden pointer-events-auto">
        <div className={`w-56 border-r border-neutral-800 bg-neutral-900 flex flex-col ${isExporting ? 'opacity-50 pointer-events-none' : ''}`}>
          <MediaLibrary 
            assets={assets} 
            setAssets={setAssets} 
            setLayers={setLayers} 
            onImport={handleImport}
            onAddText={handleAddText}
          />
        </div>
        
        <div className="flex-1 bg-neutral-950 flex flex-col relative">
          <Preview 
            ref={previewRef}
            assets={assets}
            layers={layers}
            currentTime={currentTime}
            isPlaying={isPlaying}
            selectedLayerIds={selectedLayerIds}
            onSelectLayer={setSelectedLayerIds}
          />
        </div>

        <div className={`w-64 border-l border-neutral-800 bg-neutral-900 flex flex-col overflow-y-auto ${isExporting ? 'opacity-50 pointer-events-none' : ''}`}>
          <PropertiesPanel 
            selectedLayerIds={selectedLayerIds}
            layers={layers}
            setLayers={setLayers}
            assets={assets}
            onTranscribe={handleTranscribe}
            onAnalyzeSounds={handleAnalyzeSounds}
            isTranscribing={isTranscribing}
            isAnalyzing={isAnalyzing}
          />
        </div>
      </div>

      <div className={`h-56 border-t border-neutral-800 bg-neutral-900 flex flex-col ${isExporting ? 'opacity-50 pointer-events-none' : ''}`}>
        <Timeline 
          layers={layers}
          setLayers={setLayers}
          currentTime={currentTime}
          setCurrentTime={setCurrentTime}
          isPlaying={isPlaying}
          setIsPlaying={setIsPlaying}
          selectedLayerIds={selectedLayerIds}
          setSelectedLayerIds={setSelectedLayerIds}
          onDeleteLayer={handleDeleteLayer}
          onAddText={handleAddText}
        />
      </div>

      <input 
        type="file" 
        ref={fileInputRef} 
        className="hidden" 
        multiple 
        accept="video/*,image/*,audio/*"
        onChange={handleFileUpload}
      />
    </div>
  );
}
