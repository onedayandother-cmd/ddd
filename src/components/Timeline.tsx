import React, { useEffect, useRef, useState } from 'react';
import { 
  Play, 
  Pause, 
  SkipBack, 
  SkipForward, 
  Scissors, 
  Trash2, 
  ZoomIn, 
  ZoomOut, 
  Clock, 
  Eye, 
  EyeOff, 
  Volume2, 
  VolumeX, 
  Magnet, 
  MapPin,
  Type
} from 'lucide-react';
import { Layer, Marker } from '../types';

interface Props {
  layers: Layer[];
  setLayers: React.Dispatch<React.SetStateAction<Layer[]>>;
  currentTime: number;
  setCurrentTime: React.Dispatch<React.SetStateAction<number>>;
  isPlaying: boolean;
  setIsPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  selectedLayerIds: string[];
  setSelectedLayerIds: React.Dispatch<React.SetStateAction<string[]>>;
  onDeleteLayer: () => void;
  onAddText: () => void;
}

export default function Timeline({
  layers,
  setLayers,
  currentTime,
  setCurrentTime,
  isPlaying,
  setIsPlaying,
  selectedLayerIds,
  setSelectedLayerIds,
  onDeleteLayer,
  onAddText,
}: Props) {
  const timelineRef = useRef<HTMLDivElement>(null);
  const [duration, setDuration] = useState(60); // Default 60s timeline
  const [zoom, setZoom] = useState(50); // pixels per second
  const [snappingEnabled, setSnappingEnabled] = useState(true);
  const [markers, setMarkers] = useState<Marker[]>([]);

  // Resizing state
  const [resizingLayerId, setResizingLayerId] = useState<string | null>(null);
  const [resizeSide, setResizeSide] = useState<'left' | 'right' | null>(null);
  const [resizeStartWidth, setResizeStartWidth] = useState(0);
  const [resizeStartLeft, setResizeStartLeft] = useState(0);
  const [resizeStartX, setResizeStartX] = useState(0);

  // Playback loop
  useEffect(() => {
    let lastTime = performance.now();
    let animationFrameId: number;

    const loop = (time: number) => {
      if (isPlaying) {
        const delta = (time - lastTime) / 1000;
        setCurrentTime((prev) => {
          const next = prev + delta;
          if (next >= duration) {
            setIsPlaying(false);
            return 0;
          }
          return next;
        });
      }
      lastTime = time;
      if (isPlaying) {
        animationFrameId = requestAnimationFrame(loop);
      }
    };

    if (isPlaying) {
      animationFrameId = requestAnimationFrame(loop);
    }

    return () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
    };
  }, [isPlaying, duration, setCurrentTime]);

  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!timelineRef.current) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    let newTime = Math.max(0, Math.min(duration, x / zoom));

    // Snapping to markers
    if (snappingEnabled) {
      const snapThreshold = 5 / zoom; // 5 pixels
      const closestMarker = markers.find(m => Math.abs(m.time - newTime) < snapThreshold);
      if (closestMarker) newTime = closestMarker.time;
      
      // Snap to layer edges
      layers.forEach(l => {
        if (Math.abs(l.startTime - newTime) < snapThreshold) newTime = l.startTime;
        if (Math.abs(l.startTime + l.duration - newTime) < snapThreshold) newTime = l.startTime + l.duration;
      });
    }

    setCurrentTime(newTime);
  };

  const handleAddMarker = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!timelineRef.current) return;
    const rect = timelineRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const time = x / zoom;
    
    const newMarker: Marker = {
      id: Math.random().toString(36).substring(7),
      time,
      color: '#ef4444'
    };
    setMarkers(prev => [...prev, newMarker]);
  };

  const removeMarker = (id: string) => {
    setMarkers(prev => prev.filter(m => m.id !== id));
  };

  // Dragging state for layers
  const [draggingLayerId, setDraggingLayerId] = useState<string | null>(null);
  const [dragStartX, setDragStartX] = useState(0);
  const [dragStartPositions, setDragStartPositions] = useState<Record<string, number>>({});
  const [snapLine, setSnapLine] = useState<number | null>(null);

  const handleLayerMouseDown = (e: React.MouseEvent, layerId: string, startTime: number) => {
    e.stopPropagation();
    
    let newSelectedIds = [...selectedLayerIds];
    if (e.shiftKey) {
      newSelectedIds = selectedLayerIds.includes(layerId) 
        ? selectedLayerIds.filter(id => id !== layerId) 
        : [...selectedLayerIds, layerId];
    } else if (!selectedLayerIds.includes(layerId)) {
      newSelectedIds = [layerId];
    }
    setSelectedLayerIds(newSelectedIds);
    
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = e.clientX - rect.left;
    const edgeThreshold = 10;

    if (x < edgeThreshold) {
      setResizingLayerId(layerId);
      setResizeSide('left');
      setResizeStartX(e.clientX);
      setResizeStartLeft(startTime);
      setResizeStartWidth(layers.find(l => l.id === layerId)?.duration || 0);
    } else if (x > rect.width - edgeThreshold) {
      setResizingLayerId(layerId);
      setResizeSide('right');
      setResizeStartX(e.clientX);
      setResizeStartWidth(layers.find(l => l.id === layerId)?.duration || 0);
    } else {
      setDraggingLayerId(layerId);
      setDragStartX(e.clientX);
      // Store initial positions of all selected layers
      const positions: Record<string, number> = {};
      newSelectedIds.forEach(id => {
        const l = layers.find(layer => layer.id === id);
        if (l) positions[id] = l.startTime;
      });
      setDragStartPositions(positions);
    }
  };

  const handleSplit = () => {
    if (selectedLayerIds.length === 0) return;
    const layerId = selectedLayerIds[0];
    const layer = layers.find(l => l.id === layerId);
    if (!layer) return;

    // Only split if playhead is within layer bounds
    if (currentTime > layer.startTime && currentTime < layer.startTime + layer.duration) {
      const firstPartDuration = currentTime - layer.startTime;
      const secondPartDuration = layer.duration - firstPartDuration;
      const secondPartOffset = layer.offset + firstPartDuration;

      const newLayer: Layer = {
        ...layer,
        id: Math.random().toString(36).substring(7),
        startTime: currentTime,
        duration: secondPartDuration,
        offset: secondPartOffset,
        name: `${layer.name} (Part 2)`
      };

      setLayers(prev => {
        const updatedLayers = prev.map(l => 
          l.id === layerId ? { ...l, duration: firstPartDuration } : l
        );
        return [...updatedLayers, newLayer];
      });
      setSelectedLayerIds([newLayer.id]);
    }
  };

  const toggleLayerHidden = (id: string) => {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, hidden: !l.hidden } : l));
  };

  const toggleLayerMuted = (id: string) => {
    setLayers(prev => prev.map(l => l.id === id ? { ...l, muted: !l.muted } : l));
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (draggingLayerId && timelineRef.current) {
        const deltaX = e.clientX - dragStartX;
        const deltaTime = deltaX / zoom;
        let masterDeltaTime = deltaTime;
        
        setSnapLine(null);

        // Snapping logic for the master layer (the one being dragged)
        if (snappingEnabled) {
          const masterLayer = layers.find(l => l.id === draggingLayerId);
          if (masterLayer) {
            const startPos = dragStartPositions[draggingLayerId] || 0;
            let newStartTime = startPos + deltaTime;
            const snapThreshold = 10 / zoom;
            let snapped = false;

            // Snap to playhead
            if (Math.abs(newStartTime - currentTime) < snapThreshold) {
              newStartTime = currentTime;
              snapped = true;
            }
            
            // Snap to other layers
            layers.forEach(l => {
              if (selectedLayerIds.includes(l.id)) return;
              if (Math.abs(newStartTime - l.startTime) < snapThreshold) {
                newStartTime = l.startTime;
                snapped = true;
              }
              if (Math.abs(newStartTime - (l.startTime + l.duration)) < snapThreshold) {
                newStartTime = l.startTime + l.duration;
                snapped = true;
              }
            });

            if (snapped) {
              masterDeltaTime = newStartTime - startPos;
              setSnapLine(newStartTime);
            }
          }
        }

        setLayers(prev => prev.map(l => {
          if (selectedLayerIds.includes(l.id)) {
            const startPos = dragStartPositions[l.id] ?? l.startTime;
            return { ...l, startTime: Math.max(0, startPos + masterDeltaTime) };
          }
          return l;
        }));
      } else if (resizingLayerId && resizeSide) {
        const deltaX = e.clientX - resizeStartX;
        const deltaTime = deltaX / zoom;
        setSnapLine(null);

        setLayers(prev => prev.map(l => {
          if (l.id === resizingLayerId) {
            if (resizeSide === 'left') {
              let newStartTime = Math.max(0, resizeStartLeft + deltaTime);
              
              // Snapping for resize
              if (snappingEnabled) {
                const snapThreshold = 10 / zoom;
                if (Math.abs(newStartTime - currentTime) < snapThreshold) {
                  newStartTime = currentTime;
                  setSnapLine(newStartTime);
                }
                layers.forEach(other => {
                  if (other.id === resizingLayerId) return;
                  if (Math.abs(newStartTime - other.startTime) < snapThreshold) {
                    newStartTime = other.startTime;
                    setSnapLine(newStartTime);
                  }
                  if (Math.abs(newStartTime - (other.startTime + other.duration)) < snapThreshold) {
                    newStartTime = other.startTime + other.duration;
                    setSnapLine(newStartTime);
                  }
                });
              }

              const newDuration = Math.max(0.1, resizeStartWidth - (newStartTime - resizeStartLeft));
              const newOffset = l.offset + (newStartTime - resizeStartLeft);
              return { ...l, startTime: newStartTime, duration: newDuration, offset: newOffset };
            } else {
              let newDuration = Math.max(0.1, resizeStartWidth + deltaTime);
              
              // Snapping for resize right
              if (snappingEnabled) {
                const snapThreshold = 10 / zoom;
                const newEndTime = l.startTime + newDuration;
                if (Math.abs(newEndTime - currentTime) < snapThreshold) {
                  newDuration = currentTime - l.startTime;
                  setSnapLine(currentTime);
                }
                layers.forEach(other => {
                  if (other.id === resizingLayerId) return;
                  if (Math.abs(newEndTime - other.startTime) < snapThreshold) {
                    newDuration = other.startTime - l.startTime;
                    setSnapLine(other.startTime);
                  }
                  if (Math.abs(newEndTime - (other.startTime + other.duration)) < snapThreshold) {
                    newDuration = (other.startTime + other.duration) - l.startTime;
                    setSnapLine(other.startTime + other.duration);
                  }
                });
              }

              return { ...l, duration: newDuration };
            }
          }
          return l;
        }));
      }
    };

    const handleMouseUp = () => {
      setDraggingLayerId(null);
      setResizingLayerId(null);
      setResizeSide(null);
      setSnapLine(null);
    };

    if (draggingLayerId || resizingLayerId) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [draggingLayerId, dragStartX, dragStartPositions, resizingLayerId, resizeSide, resizeStartX, resizeStartLeft, resizeStartWidth, zoom, setLayers, snappingEnabled, currentTime, layers, selectedLayerIds]);

  return (
    <div className="flex flex-col h-full bg-neutral-900 border-t border-neutral-800 select-none">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-neutral-800 bg-neutral-950 shrink-0">
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setCurrentTime(0)}
            className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded transition-colors"
            title="البداية"
          >
            <SkipBack size={16} />
          </button>
          <button 
            onClick={() => setIsPlaying(!isPlaying)}
            className="p-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded transition-colors shadow-sm"
            title={isPlaying ? "إيقاف" : "تشغيل"}
          >
            {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-0.5" />}
          </button>
          <button 
            onClick={() => setCurrentTime(duration)}
            className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded transition-colors"
            title="النهاية"
          >
            <SkipForward size={16} />
          </button>
          
          <div className="h-4 w-px bg-neutral-700 mx-2" />
          
          <div className="font-mono text-sm text-emerald-400 w-24 bg-neutral-900 px-2 py-1 rounded border border-neutral-800 text-center">
            {currentTime.toFixed(2)}ث
          </div>

          <button 
            onClick={handleSplit}
            disabled={selectedLayerIds.length === 0}
            className="p-1.5 text-neutral-400 hover:text-emerald-400 hover:bg-neutral-800 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed ml-2"
            title="تقسيم الطبقة عند المؤشر"
          >
            <Scissors size={16} />
          </button>

          <button 
            onClick={onAddText}
            className="p-1.5 text-neutral-400 hover:text-emerald-400 hover:bg-neutral-800 rounded transition-colors ml-2"
            title="إضافة طبقة نصية"
          >
            <Type size={16} />
          </button>

          <button 
            onClick={() => setSnappingEnabled(!snappingEnabled)}
            className={`p-1.5 rounded transition-colors ml-2 ${snappingEnabled ? 'text-emerald-400 bg-emerald-400/10' : 'text-neutral-400 hover:bg-neutral-800'}`}
            title="تفعيل الانجذاب"
          >
            <Magnet size={16} />
          </button>
        </div>
        
        <div className="flex items-center gap-4">
          <button
            onClick={() => {
              const newMarker: Marker = {
                id: Math.random().toString(36).substring(7),
                time: currentTime,
                color: '#ef4444'
              };
              setMarkers(prev => [...prev, newMarker]);
            }}
            className="p-1.5 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded transition-colors"
            title="إضافة علامة"
          >
            <MapPin size={16} />
          </button>

          <div className="flex items-center gap-2 bg-neutral-900 px-2 py-1 rounded border border-neutral-800">
            <Clock size={14} className="text-neutral-500" />
            <input 
              type="number"
              value={duration}
              onChange={(e) => setDuration(Math.max(1, Number(e.target.value)))}
              className="w-12 bg-transparent text-xs text-neutral-300 outline-none"
              title="مدة التايم لاين"
            />
            <span className="text-[10px] text-neutral-600 uppercase font-bold">ث</span>
          </div>

          <div className="flex items-center gap-2 bg-neutral-900 px-2 py-1 rounded border border-neutral-800">
            <ZoomOut size={14} className="text-neutral-500" />
            <input 
              type="range"
              min="10"
              max="200"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="w-24 accent-emerald-500"
            />
            <ZoomIn size={14} className="text-neutral-500" />
          </div>

          <button 
            onClick={onDeleteLayer}
            disabled={selectedLayerIds.length === 0}
            className="p-1.5 text-neutral-400 hover:text-red-400 hover:bg-neutral-800 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title="حذف الطبقة المختارة"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {/* Tracks Area */}
      <div className="flex-1 overflow-auto relative bg-[#111111]">
        <div className="flex min-h-full">
          {/* Track Headers */}
          <div className="w-48 shrink-0 border-l border-neutral-800 bg-neutral-900 sticky right-0 z-20 flex flex-col">
            <div className="h-8 border-b border-neutral-800 bg-neutral-950 sticky top-0 z-30 flex items-center px-3">
              <span className="text-[10px] uppercase tracking-wider text-neutral-500 font-semibold">الطبقات</span>
            </div>
            {[...layers].reverse().map((layer, index) => (
              <div 
                key={layer.id} 
                className={`h-16 border-b border-neutral-800 px-3 flex flex-col justify-center gap-1 cursor-pointer transition-colors ${selectedLayerIds.includes(layer.id) ? 'bg-neutral-800 border-r-2 border-r-emerald-500' : 'hover:bg-neutral-800/50 border-r-2 border-r-transparent'}`}
                onClick={(e) => {
                  if (e.shiftKey) {
                    setSelectedLayerIds(prev => 
                      prev.includes(layer.id) ? prev.filter(id => id !== layer.id) : [...prev, layer.id]
                    );
                  } else {
                    setSelectedLayerIds([layer.id]);
                  }
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-neutral-300 truncate max-w-[100px]">{layer.name}</span>
                  <div className="flex items-center gap-1">
                    <button 
                      onClick={(e) => { e.stopPropagation(); toggleLayerHidden(layer.id); }}
                      className={`p-1 rounded hover:bg-neutral-700 transition-colors ${layer.hidden ? 'text-red-400' : 'text-neutral-500'}`}
                    >
                      {layer.hidden ? <EyeOff size={12} /> : <Eye size={12} />}
                    </button>
                    {(layer.type === 'video' || layer.type === 'audio') && (
                      <button 
                        onClick={(e) => { e.stopPropagation(); toggleLayerMuted(layer.id); }}
                        className={`p-1 rounded hover:bg-neutral-700 transition-colors ${layer.muted ? 'text-red-400' : 'text-neutral-500'}`}
                      >
                        {layer.muted ? <VolumeX size={12} /> : <Volume2 size={12} />}
                      </button>
                    )}
                  </div>
                </div>
                <span className="text-[10px] text-neutral-500 uppercase">{layer.type === 'video' ? 'فيديو' : layer.type === 'image' ? 'صورة' : layer.type === 'audio' ? 'صوت' : 'نص'}</span>
              </div>
            ))}
          </div>

          {/* Timeline Content */}
          <div 
            className="flex-1 relative min-w-max"
            style={{ width: `${duration * zoom}px` }}
          >
            {/* Time Ruler */}
            <div 
              className="h-8 border-b border-neutral-800 sticky top-0 bg-neutral-950/90 backdrop-blur z-10 cursor-pointer"
              onClick={handleTimelineClick}
              onDoubleClick={handleAddMarker}
              ref={timelineRef}
            >
              {Array.from({ length: Math.ceil(duration) }).map((_, i) => (
                <div 
                  key={i} 
                  className="absolute top-0 bottom-0 border-r border-neutral-800"
                  style={{ right: `${i * zoom}px` }}
                >
                  <span className="text-[10px] text-neutral-500 mr-1 select-none absolute bottom-1">{i}ث</span>
                </div>
              ))}

              {/* Markers */}
              {markers.map(marker => (
                <div 
                  key={marker.id}
                  className="absolute top-0 bottom-0 w-px z-20 group cursor-pointer"
                  style={{ right: `${marker.time * zoom}px`, backgroundColor: marker.color }}
                  onClick={(e) => { e.stopPropagation(); removeMarker(marker.id); }}
                >
                  <div className="absolute top-0 translate-x-1/2 w-3 h-3 rotate-45" style={{ backgroundColor: marker.color }} />
                  <div className="hidden group-hover:block absolute top-4 right-2 bg-neutral-800 text-white text-[10px] px-1 rounded whitespace-nowrap">
                    انقر للحذف
                  </div>
                </div>
              ))}
            </div>

            {/* Playhead */}
            <div 
              className="absolute top-0 bottom-0 w-px bg-red-500 z-30 pointer-events-none"
              style={{ right: `${currentTime * zoom}px` }}
            >
              <div className="absolute top-0 translate-x-1/2 w-3 h-3 bg-red-500 rounded-b-sm" />
            </div>

            {/* Snapping Line */}
            {snapLine !== null && (
              <div 
                className="absolute top-0 bottom-0 w-px bg-yellow-400 z-20 pointer-events-none shadow-[0_0_8px_rgba(250,204,21,0.5)]"
                style={{ left: `${snapLine * zoom}px` }}
              />
            )}

            {/* Tracks */}
            <div className="relative flex flex-col">
              {[...layers].reverse().map((layer, index) => (
                <div key={layer.id} className="h-16 border-b border-neutral-800/50 relative bg-neutral-900/20">
                  <div 
                    className={`absolute top-2 bottom-2 rounded border shadow-sm overflow-hidden cursor-pointer transition-colors group ${
                      selectedLayerIds.includes(layer.id) 
                        ? 'bg-emerald-600/30 border-emerald-500 z-10' 
                        : layer.type === 'audio' 
                          ? 'bg-emerald-900/30 border-emerald-800/50 hover:border-emerald-700'
                          : layer.type === 'video'
                            ? 'bg-blue-900/30 border-blue-800/50 hover:border-blue-700'
                            : 'bg-purple-900/30 border-purple-800/50 hover:border-purple-700'
                    }`}
                    style={{ 
                      left: `${layer.startTime * zoom}px`, 
                      width: `${layer.duration * zoom}px`,
                      opacity: layer.hidden ? 0.3 : 1
                    }}
                    onMouseDown={(e) => handleLayerMouseDown(e, layer.id, layer.startTime)}
                  >
                    {/* Audio Waveform Placeholder */}
                    {layer.type === 'audio' && (
                      <div className="absolute inset-0 flex items-center justify-around px-2 opacity-30 pointer-events-none">
                        {Array.from({ length: 20 }).map((_, i) => (
                          <div 
                            key={i} 
                            className="w-0.5 bg-emerald-400 rounded-full" 
                            style={{ height: `${20 + Math.random() * 60}%` }} 
                          />
                        ))}
                      </div>
                    )}

                    {/* Resize Handles */}
                    <div className="absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-white/20 z-20" />
                    <div className="absolute right-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-white/20 z-20" />
                    
                    <div className="px-2 py-1 text-[10px] font-medium text-white/80 truncate relative z-10">
                      {layer.name}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
