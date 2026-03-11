import React, { useState } from 'react';
import { Asset, Layer } from '../types';
import { Settings, Sliders, Volume2, Image as ImageIcon, Video, Music, Type, ChevronDown, ChevronRight, Wand2, Loader2, Users, Dog, Car, VolumeX, Info, CheckCircle2 } from 'lucide-react';
import { GoogleGenAI, Type as SchemaType } from '@google/genai';
import { analyzeVideoAudio } from '../services/gemini';

interface Props {
  selectedLayerIds: string[];
  layers: Layer[];
  setLayers: React.Dispatch<React.SetStateAction<Layer[]>>;
  assets: Asset[];
  onTranscribe: () => void;
  onAnalyzeSounds: () => void;
  isTranscribing: boolean;
  isAnalyzing: boolean;
}

export default function PropertiesPanel({ 
  selectedLayerIds, 
  layers, 
  setLayers, 
  assets,
  onTranscribe,
  onAnalyzeSounds,
  isTranscribing,
  isAnalyzing
}: Props) {
  const selectedLayer = layers.find(l => selectedLayerIds.includes(l.id));
  const [isChromaExpanded, setIsChromaExpanded] = useState(true);

  if (selectedLayerIds.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-neutral-500 p-6 text-center">
        <Settings size={32} className="mb-4 opacity-50" />
        <p className="text-sm font-medium">لا توجد طبقة مختارة</p>
        <p className="text-xs mt-1">اختر طبقة من التايم لاين أو المعاينة لتعديل خصائصها.</p>
      </div>
    );
  }

  if (selectedLayerIds.length > 1) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-neutral-500 p-6 text-center">
        <Settings size={32} className="mb-4 opacity-50" />
        <p className="text-sm font-medium">تم اختيار {selectedLayerIds.length} طبقات</p>
        <p className="text-xs mt-1">تعديل خصائص عدة طبقات معاً سيتوفر قريباً.</p>
      </div>
    );
  }

  const updateLayer = (updates: Partial<Layer>) => {
    setLayers(layers.map(l => l.id === selectedLayerIds[0] ? { ...l, ...updates } : l));
  };

  const toggleMuteCategory = (category: string) => {
    if (!selectedLayer) return;
    const currentMuted = selectedLayer.mutedSoundCategories || [];
    const newMuted = currentMuted.includes(category)
      ? currentMuted.filter(c => c !== category)
      : [...currentMuted, category];
    updateLayer({ mutedSoundCategories: newMuted });
  };

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'people': return <Users size={14} />;
      case 'animals': return <Dog size={14} />;
      case 'vehicles': return <Car size={14} />;
      default: return <Music size={14} />;
    }
  };

  const getCategoryLabel = (category: string) => {
    switch (category) {
      case 'people': return 'الأشخاص';
      case 'animals': return 'الحيوانات';
      case 'vehicles': return 'المركبات';
      default: return 'أصوات أخرى';
    }
  };

  return (
    <div className="flex flex-col h-full bg-neutral-900 border-l border-neutral-800">
      <div className="p-3 border-b border-neutral-800 bg-neutral-950 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="p-1.5 bg-neutral-800 rounded text-neutral-400 shrink-0">
            {selectedLayer.type === 'video' && <Video size={16} />}
            {selectedLayer.type === 'image' && <ImageIcon size={16} />}
            {selectedLayer.type === 'audio' && <Music size={16} />}
            {selectedLayer.type === 'text' && <Type size={16} />}
          </div>
          <h2 className="text-sm font-semibold text-neutral-200 truncate">{selectedLayer.name}</h2>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-5">
        {/* Timeline Section */}
        <section className="space-y-3">
          <div className="flex items-center gap-2 text-neutral-400 mb-2">
            <Sliders size={14} />
            <h3 className="text-xs font-semibold uppercase tracking-wider">الخط الزمني</h3>
          </div>
          
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs text-neutral-500 font-medium">وقت البدء (ث)</label>
              <input 
                type="number" 
                min="0"
                step="0.1"
                value={selectedLayer.startTime} 
                onChange={(e) => updateLayer({ startTime: Number(e.target.value) })}
                className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1.5 text-sm text-neutral-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition-all"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs text-neutral-500 font-medium">المدة (ث)</label>
              <input 
                type="number" 
                min="0.1"
                step="0.1"
                value={selectedLayer.duration} 
                onChange={(e) => updateLayer({ duration: Number(e.target.value) })}
                className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1.5 text-sm text-neutral-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition-all"
              />
            </div>
            {(selectedLayer.type === 'video' || selectedLayer.type === 'audio') && (
              <div className="space-y-1.5 col-span-2">
                <label className="text-xs text-neutral-500 font-medium">إزاحة الوسائط (ث)</label>
                <input 
                  type="number" 
                  min="0"
                  step="0.1"
                  value={selectedLayer.offset} 
                  onChange={(e) => updateLayer({ offset: Number(e.target.value) })}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1.5 text-sm text-neutral-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition-all"
                />
                <p className="text-[10px] text-neutral-600">يتخطى بداية ملف الوسائط.</p>
              </div>
            )}
          </div>
        </section>

        {/* Text Section */}
        {selectedLayer.type === 'text' && (
          <section className="space-y-4 pt-4 border-t border-neutral-800/50">
            <div className="flex items-center gap-2 text-neutral-400 mb-2">
              <Type size={14} />
              <h3 className="text-xs font-semibold uppercase tracking-wider">خصائص النص</h3>
            </div>
            
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs text-neutral-500 font-medium">المحتوى</label>
                <textarea 
                  value={selectedLayer.text || ''} 
                  onChange={(e) => updateLayer({ text: e.target.value })}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1.5 text-sm text-neutral-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition-all min-h-[80px] resize-y"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-neutral-500 font-medium">حجم الخط</label>
                  <input 
                    type="number" 
                    min="10"
                    max="500"
                    value={selectedLayer.fontSize || 120} 
                    onChange={(e) => updateLayer({ fontSize: Number(e.target.value) })}
                    className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1.5 text-sm text-neutral-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition-all"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs text-neutral-500 font-medium flex justify-between">
                    <span>اللون</span>
                    <span className="font-mono text-neutral-400">{selectedLayer.color || '#ffffff'}</span>
                  </label>
                  <div className="flex gap-2">
                    <input 
                      type="color" 
                      value={selectedLayer.color || '#ffffff'} 
                      onChange={(e) => updateLayer({ color: e.target.value })}
                      className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent p-0"
                    />
                    <div 
                      className="flex-1 rounded border border-neutral-700" 
                      style={{ backgroundColor: selectedLayer.color || '#ffffff' }}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-neutral-500 font-medium">المحاذاة</label>
                <div className="flex bg-neutral-950 border border-neutral-800 rounded overflow-hidden">
                  {(['left', 'center', 'right'] as const).map((align) => (
                    <button
                      key={align}
                      onClick={() => updateLayer({ textAlign: align })}
                      className={`flex-1 py-1.5 text-xs font-medium capitalize transition-colors ${
                        selectedLayer.textAlign === align 
                          ? 'bg-emerald-600 text-white' 
                          : 'text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200'
                      }`}
                    >
                      {align === 'left' ? 'يسار' : align === 'center' ? 'وسط' : 'يمين'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Transform Section */}
        {selectedLayer.type !== 'audio' && (
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-neutral-400 mb-2">
              <Sliders size={14} />
              <h3 className="text-xs font-semibold uppercase tracking-wider">التحويل</h3>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs text-neutral-500 font-medium">الموضع X</label>
                <input 
                  type="number" 
                  value={selectedLayer.x} 
                  onChange={(e) => updateLayer({ x: Number(e.target.value) })}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1.5 text-sm text-neutral-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition-all"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-neutral-500 font-medium">الموضع Y</label>
                <input 
                  type="number" 
                  value={selectedLayer.y} 
                  onChange={(e) => updateLayer({ y: Number(e.target.value) })}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1.5 text-sm text-neutral-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition-all"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-neutral-500 font-medium">العرض</label>
                <input 
                  type="number" 
                  value={selectedLayer.width} 
                  onChange={(e) => updateLayer({ width: Number(e.target.value) })}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1.5 text-sm text-neutral-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition-all"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-neutral-500 font-medium">الطول</label>
                <input 
                  type="number" 
                  value={selectedLayer.height} 
                  onChange={(e) => updateLayer({ height: Number(e.target.value) })}
                  className="w-full bg-neutral-950 border border-neutral-800 rounded px-2 py-1.5 text-sm text-neutral-200 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 outline-none transition-all"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <div className="flex justify-between">
                <label className="text-xs text-neutral-500 font-medium">الشفافية</label>
                <span className="text-xs text-neutral-400 font-mono">{Math.round(selectedLayer.opacity * 100)}%</span>
              </div>
              <input 
                type="range" 
                min="0" max="1" step="0.01" 
                value={selectedLayer.opacity} 
                onChange={(e) => updateLayer({ opacity: Number(e.target.value) })}
                className="w-full accent-emerald-500 h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer"
              />
            </div>
          </section>
        )}

        {/* Transitions Section */}
        {selectedLayer.type !== 'audio' && (
          <section className="space-y-4 pt-4 border-t border-neutral-800/50">
            <div className="flex items-center gap-2 text-neutral-400 mb-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>
              <h3 className="text-xs font-semibold uppercase tracking-wider">الانتقالات</h3>
            </div>
            
            <div className="space-y-4">
              {/* Transition In */}
              <div className="space-y-2 bg-neutral-950/50 p-3 rounded-lg border border-neutral-800/50">
                <h4 className="text-xs font-medium text-neutral-300">دخول</h4>
                <div className="grid grid-cols-2 gap-2">
                  <select 
                    value={selectedLayer.transitionIn?.type || 'none'}
                    onChange={(e) => updateLayer({ transitionIn: { ...selectedLayer.transitionIn, type: e.target.value as any, duration: selectedLayer.transitionIn?.duration || 1, easing: selectedLayer.transitionIn?.easing || 'ease-in-out' } })}
                    className="w-full bg-neutral-900 border border-neutral-800 rounded px-2 py-1.5 text-xs text-neutral-200 focus:border-emerald-500 outline-none"
                  >
                    <option value="none">بدون</option>
                    <option value="fade">تلاشي</option>
                    <option value="slide-left">انزلاق لليسار</option>
                    <option value="slide-right">انزلاق لليمين</option>
                    <option value="slide-up">انزلاق للأعلى</option>
                    <option value="slide-down">انزلاق للأسفل</option>
                    <option value="zoom-in">تكبير</option>
                    <option value="zoom-out">تصغير</option>
                  </select>
                  <div className="flex items-center gap-1 bg-neutral-900 border border-neutral-800 rounded px-2">
                    <input 
                      type="number" 
                      min="0.1" step="0.1" 
                      value={selectedLayer.transitionIn?.duration || 1}
                      onChange={(e) => updateLayer({ transitionIn: { ...selectedLayer.transitionIn!, duration: Number(e.target.value) } })}
                      className="w-full bg-transparent text-xs text-neutral-200 outline-none"
                    />
                    <span className="text-[10px] text-neutral-500">ث</span>
                  </div>
                </div>
                {selectedLayer.transitionIn?.type !== 'none' && (
                  <select 
                    value={selectedLayer.transitionIn?.easing || 'ease-in-out'}
                    onChange={(e) => updateLayer({ transitionIn: { ...selectedLayer.transitionIn!, easing: e.target.value as any } })}
                    className="w-full bg-neutral-900 border border-neutral-800 rounded px-2 py-1.5 text-xs text-neutral-200 focus:border-emerald-500 outline-none mt-2"
                  >
                    <option value="linear">خطي</option>
                    <option value="ease-in">دخول سهل</option>
                    <option value="ease-out">خروج سهل</option>
                    <option value="ease-in-out">دخول وخروج سهل</option>
                  </select>
                )}
              </div>

              {/* Transition Out */}
              <div className="space-y-2 bg-neutral-950/50 p-3 rounded-lg border border-neutral-800/50">
                <h4 className="text-xs font-medium text-neutral-300">خروج</h4>
                <div className="grid grid-cols-2 gap-2">
                  <select 
                    value={selectedLayer.transitionOut?.type || 'none'}
                    onChange={(e) => updateLayer({ transitionOut: { ...selectedLayer.transitionOut, type: e.target.value as any, duration: selectedLayer.transitionOut?.duration || 1, easing: selectedLayer.transitionOut?.easing || 'ease-in-out' } })}
                    className="w-full bg-neutral-900 border border-neutral-800 rounded px-2 py-1.5 text-xs text-neutral-200 focus:border-emerald-500 outline-none"
                  >
                    <option value="none">بدون</option>
                    <option value="fade">تلاشي</option>
                    <option value="slide-left">انزلاق لليسار</option>
                    <option value="slide-right">انزلاق لليمين</option>
                    <option value="slide-up">انزلاق للأعلى</option>
                    <option value="slide-down">انزلاق للأسفل</option>
                    <option value="zoom-in">تكبير</option>
                    <option value="zoom-out">تصغير</option>
                  </select>
                  <div className="flex items-center gap-1 bg-neutral-900 border border-neutral-800 rounded px-2">
                    <input 
                      type="number" 
                      min="0.1" step="0.1" 
                      value={selectedLayer.transitionOut?.duration || 1}
                      onChange={(e) => updateLayer({ transitionOut: { ...selectedLayer.transitionOut!, duration: Number(e.target.value) } })}
                      className="w-full bg-transparent text-xs text-neutral-200 outline-none"
                    />
                    <span className="text-[10px] text-neutral-500">ث</span>
                  </div>
                </div>
                {selectedLayer.transitionOut?.type !== 'none' && (
                  <select 
                    value={selectedLayer.transitionOut?.easing || 'ease-in-out'}
                    onChange={(e) => updateLayer({ transitionOut: { ...selectedLayer.transitionOut!, easing: e.target.value as any } })}
                    className="w-full bg-neutral-900 border border-neutral-800 rounded px-2 py-1.5 text-xs text-neutral-200 focus:border-emerald-500 outline-none mt-2"
                  >
                    <option value="linear">خطي</option>
                    <option value="ease-in">دخول سهل</option>
                    <option value="ease-out">خروج سهل</option>
                    <option value="ease-in-out">دخول وخروج سهل</option>
                  </select>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Filters Section */}
        {(selectedLayer.type === 'video' || selectedLayer.type === 'image') && (
          <section className="space-y-4 pt-4 border-t border-neutral-800/50">
            <div className="flex items-center gap-2 text-neutral-400 mb-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
              <h3 className="text-xs font-semibold uppercase tracking-wider">الفلاتر</h3>
            </div>
            
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs text-neutral-500 font-medium">الفلاتر الجاهزة</label>
                <select 
                  value={selectedLayer.filterPreset || 'none'}
                  onChange={(e) => updateLayer({ filterPreset: e.target.value as any })}
                  className="w-full bg-neutral-900 border border-neutral-800 rounded px-2 py-1.5 text-xs text-neutral-200 focus:border-emerald-500 outline-none"
                >
                  <option value="none">بدون</option>
                  <option value="cinematic">سينمائي</option>
                  <option value="bw">أبيض وأسود</option>
                  <option value="sepia">سيبيا</option>
                  <option value="vintage">عتيق</option>
                  <option value="warm">دافئ</option>
                  <option value="cool">بارد</option>
                </select>
              </div>

              {selectedLayer.type === 'video' && (
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <label className="text-xs text-neutral-500 font-medium">سرعة التشغيل</label>
                    <span className="text-xs text-neutral-400 font-mono">{selectedLayer.playbackRate}x</span>
                  </div>
                  <input 
                    type="range" 
                    min="0.1" max="4" step="0.1" 
                    value={selectedLayer.playbackRate} 
                    onChange={(e) => updateLayer({ playbackRate: Number(e.target.value) })}
                    className="w-full accent-emerald-500 h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer"
                  />
                </div>
              )}

              <div className="space-y-2">
                <div className="flex justify-between">
                  <label className="text-xs text-neutral-500 font-medium">السطوع</label>
                  <span className="text-xs text-neutral-400 font-mono">{Math.round(selectedLayer.brightness * 100)}%</span>
                </div>
                <input 
                  type="range" 
                  min="0" max="2" step="0.01" 
                  value={selectedLayer.brightness} 
                  onChange={(e) => updateLayer({ brightness: Number(e.target.value) })}
                  className="w-full accent-emerald-500 h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <label className="text-xs text-neutral-500 font-medium">التباين</label>
                  <span className="text-xs text-neutral-400 font-mono">{Math.round(selectedLayer.contrast * 100)}%</span>
                </div>
                <input 
                  type="range" 
                  min="0" max="2" step="0.01" 
                  value={selectedLayer.contrast} 
                  onChange={(e) => updateLayer({ contrast: Number(e.target.value) })}
                  className="w-full accent-emerald-500 h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <label className="text-xs text-neutral-500 font-medium">التشبع</label>
                  <span className="text-xs text-neutral-400 font-mono">{Math.round(selectedLayer.saturation * 100)}%</span>
                </div>
                <input 
                  type="range" 
                  min="0" max="2" step="0.01" 
                  value={selectedLayer.saturation} 
                  onChange={(e) => updateLayer({ saturation: Number(e.target.value) })}
                  className="w-full accent-emerald-500 h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <label className="text-xs text-neutral-500 font-medium">التمويه</label>
                  <span className="text-xs text-neutral-400 font-mono">{selectedLayer.blur}px</span>
                </div>
                <input 
                  type="range" 
                  min="0" max="20" step="1" 
                  value={selectedLayer.blur} 
                  onChange={(e) => updateLayer({ blur: Number(e.target.value) })}
                  className="w-full accent-emerald-500 h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <label className="text-xs text-neutral-500 font-medium">تأثير الحواف</label>
                  <span className="text-xs text-neutral-400 font-mono">{Math.round(selectedLayer.vignette * 100)}%</span>
                </div>
                <input 
                  type="range" 
                  min="0" max="1" step="0.01" 
                  value={selectedLayer.vignette} 
                  onChange={(e) => updateLayer({ vignette: Number(e.target.value) })}
                  className="w-full accent-emerald-500 h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer"
                />
              </div>
            </div>
          </section>
        )}

        {/* Chroma Key Section */}
        {(selectedLayer.type === 'video' || selectedLayer.type === 'image') && (
          <section className="space-y-4 pt-4 border-t border-neutral-800/50">
            <div className="flex items-center justify-between mb-2">
              <button 
                onClick={() => setIsChromaExpanded(!isChromaExpanded)}
                className="flex items-center gap-2 text-neutral-400 hover:text-neutral-200 transition-colors"
              >
                {isChromaExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                <div className="w-3.5 h-3.5 rounded-sm bg-gradient-to-br from-emerald-400 to-blue-500" />
                <h3 className="text-xs font-semibold uppercase tracking-wider">كروما (إزالة الخلفية)</h3>
              </button>
              <label className="relative inline-flex items-center cursor-pointer">
                <input 
                  type="checkbox" 
                  className="sr-only peer"
                  checked={selectedLayer.chromaKeyEnabled}
                  onChange={(e) => updateLayer({ chromaKeyEnabled: e.target.checked })}
                />
                <div className="w-9 h-5 bg-neutral-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
              </label>
            </div>

            {isChromaExpanded && selectedLayer.chromaKeyEnabled && (
              <div className="space-y-4 bg-neutral-950/50 p-3 rounded-lg border border-neutral-800/50">
                <div className="space-y-2">
                  <label className="text-xs text-neutral-500 font-medium flex justify-between">
                    <span>لون الكروما</span>
                    <span className="font-mono text-neutral-400">{selectedLayer.chromaColor}</span>
                  </label>
                  <div className="flex gap-2">
                    <input 
                      type="color" 
                      value={selectedLayer.chromaColor} 
                      onChange={(e) => updateLayer({ chromaColor: e.target.value })}
                      className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent p-0"
                    />
                    <div 
                      className="flex-1 rounded border border-neutral-700" 
                      style={{ backgroundColor: selectedLayer.chromaColor }}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between">
                    <label className="text-xs text-neutral-500 font-medium">التشابه</label>
                    <span className="text-xs text-neutral-400 font-mono">{Math.round(selectedLayer.chromaSimilarity * 100)}%</span>
                  </div>
                  <input 
                    type="range" 
                    min="0" max="1" step="0.01" 
                    value={selectedLayer.chromaSimilarity} 
                    onChange={(e) => updateLayer({ chromaSimilarity: Number(e.target.value) })}
                    className="w-full accent-emerald-500 h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between">
                    <label className="text-xs text-neutral-500 font-medium">النعومة</label>
                    <span className="text-xs text-neutral-400 font-mono">{Math.round(selectedLayer.chromaSmoothness * 100)}%</span>
                  </div>
                  <input 
                    type="range" 
                    min="0" max="1" step="0.01" 
                    value={selectedLayer.chromaSmoothness} 
                    onChange={(e) => updateLayer({ chromaSmoothness: Number(e.target.value) })}
                    className="w-full accent-emerald-500 h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer"
                  />
                </div>
              </div>
            )}
          </section>
        )}

        {/* Audio Section */}
        {(selectedLayer.type === 'video' || selectedLayer.type === 'audio') && (
          <section className="space-y-4 pt-4 border-t border-neutral-800/50">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2 text-neutral-400">
                <Volume2 size={14} />
                <h3 className="text-xs font-semibold uppercase tracking-wider">الصوت</h3>
              </div>
              <button
                onClick={() => updateLayer({ muted: !selectedLayer.muted })}
                className={`text-xs px-2 py-1 rounded transition-colors ${selectedLayer.muted ? 'bg-red-500/20 text-red-400' : 'bg-neutral-800 text-neutral-300 hover:bg-neutral-700'}`}
              >
                {selectedLayer.muted ? 'مكتوم' : 'كتم'}
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between">
                  <label className="text-xs text-neutral-500 font-medium">مستوى الصوت</label>
                  <span className="text-xs text-neutral-400 font-mono">{Math.round(selectedLayer.volume * 100)}%</span>
                </div>
                <input 
                  type="range" 
                  min="0" max="2" step="0.01" 
                  value={selectedLayer.volume} 
                  onChange={(e) => updateLayer({ volume: Number(e.target.value) })}
                  disabled={selectedLayer.muted}
                  className="w-full accent-emerald-500 h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer disabled:opacity-50"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <label className="text-xs text-neutral-500 font-medium">تقليل الضوضاء (تحسين الصوت)</label>
                  <span className="text-xs text-neutral-400 font-mono">{Math.round((selectedLayer.noiseReduction || 0) * 100)}%</span>
                </div>
                <input 
                  type="range" 
                  min="0" max="1" step="0.01" 
                  value={selectedLayer.noiseReduction || 0} 
                  onChange={(e) => updateLayer({ noiseReduction: Number(e.target.value) })}
                  disabled={selectedLayer.muted}
                  className="w-full accent-emerald-500 h-1.5 bg-neutral-800 rounded-lg appearance-none cursor-pointer disabled:opacity-50"
                />
                <p className="text-[10px] text-neutral-600 leading-tight">يزيل الضجيج والوشيش في الخلفية مع تحسين ترددات الصوت البشري.</p>
              </div>

              <div className="space-y-2 pt-2 border-t border-neutral-800/50">
                <div className="flex items-center justify-between">
                  <label className="text-xs text-neutral-500 font-medium">عزل الصوت بالذكاء الاصطناعي</label>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input 
                      type="checkbox" 
                      className="sr-only peer"
                      checked={selectedLayer.vocalIsolation || false}
                      onChange={(e) => updateLayer({ vocalIsolation: e.target.checked })}
                    />
                    <div className="w-7 h-4 bg-neutral-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-500"></div>
                  </label>
                </div>
                <p className="text-[10px] text-neutral-600 leading-tight">يستخدم الذكاء الاصطناعي لإزالة الموسيقى والضوضاء تماماً، تاركاً صوت البشر فقط.</p>
              </div>

              <div className="space-y-2 pt-2 border-t border-neutral-800/50">
                <div className="flex items-center justify-between">
                  <label className="text-xs text-neutral-500 font-medium">خفض الصوت التلقائي (موسيقى الخلفية)</label>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input 
                      type="checkbox" 
                      className="sr-only peer"
                      checked={selectedLayer.autoDucking || false}
                      onChange={(e) => updateLayer({ autoDucking: e.target.checked })}
                    />
                    <div className="w-7 h-4 bg-neutral-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-500"></div>
                  </label>
                </div>
                <p className="text-[10px] text-neutral-600 leading-tight">يخفض مستوى صوت هذا المسار تلقائياً عند وجود صوت في المسارات الأخرى (مثلاً عند التحدث).</p>
              </div>

              <div className="space-y-2 pt-4 border-t border-neutral-800/50">
                <button
                  onClick={onAnalyzeSounds}
                  disabled={isAnalyzing}
                  className="w-full flex items-center justify-center gap-2 py-2 px-4 bg-blue-600 hover:bg-blue-500 text-white rounded-md text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      جاري تحليل الأصوات...
                    </>
                  ) : (
                    <>
                      <Volume2 size={14} />
                      تحليل وعد الأصوات (ذكاء اصطناعي)
                    </>
                  )}
                </button>
                <p className="text-[10px] text-neutral-600 leading-tight text-center">يكتشف الأشخاص والحيوانات والمركبات في الصوت.</p>
              </div>

              {selectedLayer.audioAnalysis && (
                <div className="space-y-4 pt-4 border-t border-neutral-800/50 animate-in fade-in slide-in-from-top-2 duration-300">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-neutral-300 uppercase tracking-wider">الأصوات المكتشفة</h4>
                    <span className="text-[10px] bg-green-500/20 text-green-400 px-1.5 py-0.5 rounded flex items-center gap-1">
                      <CheckCircle2 size={10} />
                      تم التحليل
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {Object.entries(selectedLayer.audioAnalysis.counts).map(([cat, count]) => (
                      <div key={cat} className="bg-neutral-950/50 p-2 rounded-lg border border-neutral-800/50 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="text-neutral-500">{getCategoryIcon(cat)}</div>
                          <span className="text-[10px] text-neutral-400">{getCategoryLabel(cat)}</span>
                        </div>
                        <span className="text-xs font-bold text-neutral-200">{count}</span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] text-neutral-500 uppercase tracking-widest font-bold">كتم انتقائي</label>
                    <div className="space-y-1.5">
                      {['people', 'animals', 'vehicles', 'other'].map((cat) => (
                        <button
                          key={cat}
                          onClick={() => toggleMuteCategory(cat)}
                          className={`w-full flex items-center justify-between p-2 rounded-md text-xs transition-all ${
                            selectedLayer.mutedSoundCategories?.includes(cat)
                              ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                              : 'bg-neutral-800/50 text-neutral-400 border border-transparent hover:border-neutral-700'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            {getCategoryIcon(cat)}
                            <span>إزالة {getCategoryLabel(cat)}</span>
                          </div>
                          {selectedLayer.mutedSoundCategories?.includes(cat) ? <VolumeX size={12} /> : <Volume2 size={12} />}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-2 bg-blue-900/20 border border-blue-800/30 rounded-lg flex gap-2">
                    <Info size={12} className="text-blue-400 shrink-0 mt-0.5" />
                    <p className="text-[9px] text-blue-300 leading-tight">
                      سيتم كتم صوت الفئات المختارة تلقائياً خلال فترات ظهورها في الفيديو.
                    </p>
                  </div>
                </div>
              )}

              <div className="space-y-2 pt-4 border-t border-neutral-800/50">
                <button
                  onClick={onTranscribe}
                  disabled={isTranscribing}
                  className="w-full flex items-center justify-center gap-2 py-2 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-md text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isTranscribing ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      جاري التفريغ...
                    </>
                  ) : (
                    <>
                      <Wand2 size={14} />
                      تفريغ نصي تلقائي (ذكاء اصطناعي)
                    </>
                  )}
                </button>
                <p className="text-[10px] text-neutral-600 leading-tight text-center">يستخدم الذكاء الاصطناعي لإنشاء طبقة نصية من الكلمات المنطوقة.</p>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
