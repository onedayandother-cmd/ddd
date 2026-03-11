import React, { useEffect, useRef, useState, forwardRef, useImperativeHandle } from 'react';
import { Asset, Layer } from '../types';
import { Play, Pause, SkipBack, SkipForward, VolumeX } from 'lucide-react';

interface Props {
  assets: Asset[];
  layers: Layer[];
  currentTime: number;
  isPlaying: boolean;
  selectedLayerIds: string[];
  onSelectLayer: (ids: string[]) => void;
}

export interface PreviewRef {
  startRecording: () => void;
  stopRecording: () => Promise<Blob>;
  getSnapshot: () => string | null;
}

interface AudioNodes {
  source: MediaElementAudioSourceNode;
  highpass: BiquadFilterNode;
  lowpass: BiquadFilterNode;
  compressor: DynamicsCompressorNode;
  gain: GainNode;
  voiceSend: GainNode;
}

const FILTER_PRESETS: Record<string, string> = {
  none: '',
  cinematic: 'contrast(1.2) saturate(1.1) sepia(0.1) hue-rotate(-5deg)',
  bw: 'grayscale(1)',
  sepia: 'sepia(1)',
  vintage: 'sepia(0.5) contrast(0.8) brightness(1.1) hue-rotate(-10deg)',
  warm: 'sepia(0.3) saturate(1.3) hue-rotate(-10deg)',
  cool: 'saturate(1.2) brightness(1.1) hue-rotate(190deg) contrast(1.1)'
};

const Preview = forwardRef<PreviewRef, Props>(({ assets, layers, currentTime, isPlaying, selectedLayerIds, onSelectLayer }, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement>(document.createElement('canvas'));
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 1920, height: 1080 }); // Default 1080p

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioDestinationRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const audioNodesRef = useRef<Map<string, AudioNodes>>(new Map());
  const voiceAnalyserRef = useRef<AnalyserNode | null>(null);
  const duckingMultiplierRef = useRef<number>(1.0);

  useImperativeHandle(ref, () => ({
    startRecording: () => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      recordedChunksRef.current = [];
      const canvasStream = canvas.captureStream(30); // 30 FPS

      // Set up audio mixing
      if (!audioContextRef.current) {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          audioContextRef.current = new AudioContextClass();
        }
      }
      
      let combinedStream = canvasStream;

      if (audioContextRef.current) {
        const audioCtx = audioContextRef.current;
        if (audioCtx.state === 'suspended') {
          audioCtx.resume();
        }
        
        if (!audioDestinationRef.current) {
          audioDestinationRef.current = audioCtx.createMediaStreamDestination();
        }

        if (!voiceAnalyserRef.current) {
          voiceAnalyserRef.current = audioCtx.createAnalyser();
          voiceAnalyserRef.current.fftSize = 256;
        }

        // Connect all audio/video elements to the destination
        assets.forEach(asset => {
          if (asset.type === 'video' || asset.type === 'audio') {
            const media = asset.element as HTMLMediaElement;
            
            if (!audioNodesRef.current.has(asset.id)) {
              try {
                const source = audioCtx.createMediaElementSource(media);
                const highpass = audioCtx.createBiquadFilter();
                highpass.type = 'highpass';
                const lowpass = audioCtx.createBiquadFilter();
                lowpass.type = 'lowpass';
                const compressor = audioCtx.createDynamicsCompressor();
                const gain = audioCtx.createGain();
                const voiceSend = audioCtx.createGain();

                source.connect(highpass);
                highpass.connect(lowpass);
                lowpass.connect(compressor);
                compressor.connect(gain);
                gain.connect(audioCtx.destination); // For playback
                
                gain.connect(voiceSend);
                if (voiceAnalyserRef.current) {
                  voiceSend.connect(voiceAnalyserRef.current);
                }

                audioNodesRef.current.set(asset.id, { source, highpass, lowpass, compressor, gain, voiceSend });
              } catch (e) {
                console.warn("Audio source already created for", asset.id);
              }
            }
            
            const nodes = audioNodesRef.current.get(asset.id);
            if (nodes && audioDestinationRef.current) {
              // Disconnect first to avoid multiple connections
              try { nodes.gain.disconnect(audioDestinationRef.current); } catch(e) {}
              nodes.gain.connect(audioDestinationRef.current);
            }
          }
        });

        const audioStream = audioDestinationRef.current.stream;
        if (audioStream.getAudioTracks().length > 0) {
          combinedStream = new MediaStream([
            ...canvasStream.getVideoTracks(),
            ...audioStream.getAudioTracks()
          ]);
        }
      }

      try {
        const mediaRecorder = new MediaRecorder(combinedStream, { mimeType: 'video/webm;codecs=vp9' });
        
        mediaRecorder.ondataavailable = (e) => {
          if (e.data.size > 0) {
            recordedChunksRef.current.push(e.data);
          }
        };

        mediaRecorder.start();
        mediaRecorderRef.current = mediaRecorder;
      } catch (e) {
        console.error("Failed to start MediaRecorder", e);
        // Fallback to default mime type
        const mediaRecorder = new MediaRecorder(combinedStream);
        mediaRecorder.ondataavailable = (e) => {
          if (e.data.size > 0) {
            recordedChunksRef.current.push(e.data);
          }
        };
        mediaRecorder.start();
        mediaRecorderRef.current = mediaRecorder;
      }
    },
    stopRecording: () => {
      return new Promise((resolve) => {
        const mediaRecorder = mediaRecorderRef.current;
        if (!mediaRecorder || mediaRecorder.state === 'inactive') {
          resolve(new Blob(recordedChunksRef.current, { type: 'video/webm' }));
          return;
        }

        mediaRecorder.onstop = () => {
          const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
          resolve(blob);
        };

        mediaRecorder.stop();
      });
    },
    getSnapshot: () => {
      const canvas = canvasRef.current;
      return canvas ? canvas.toDataURL('image/png') : null;
    }
  }));

  // Helper to convert hex to RGB
  const hexToRgb = (hex: string) => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : { r: 0, g: 255, b: 0 };
  };

  const getTransitionState = (layer: Layer, currentTime: number) => {
    const timeInLayer = currentTime - layer.startTime;
    let opacityMultiplier = 1;
    let offsetX = 0;
    let offsetY = 0;
    let scale = 1;

    const applyEasing = (t: number, easing: string) => {
      switch (easing) {
        case 'ease-in': return t * t;
        case 'ease-out': return t * (2 - t);
        case 'ease-in-out': return t < .5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
        default: return t;
      }
    };

    // Transition In
    if (layer.transitionIn && layer.transitionIn.type !== 'none' && timeInLayer < layer.transitionIn.duration) {
      const progress = timeInLayer / layer.transitionIn.duration;
      const easedProgress = applyEasing(progress, layer.transitionIn.easing);
      
      switch (layer.transitionIn.type) {
        case 'fade': opacityMultiplier = easedProgress; break;
        case 'slide-left': offsetX = (1 - easedProgress) * dimensions.width; break;
        case 'slide-right': offsetX = -(1 - easedProgress) * dimensions.width; break;
        case 'slide-up': offsetY = (1 - easedProgress) * dimensions.height; break;
        case 'slide-down': offsetY = -(1 - easedProgress) * dimensions.height; break;
        case 'zoom-in': scale = easedProgress; break;
        case 'zoom-out': scale = 2 - easedProgress; opacityMultiplier = easedProgress; break;
      }
    }

    // Transition Out
    const timeRemaining = layer.duration - timeInLayer;
    if (layer.transitionOut && layer.transitionOut.type !== 'none' && timeRemaining < layer.transitionOut.duration) {
      const progress = 1 - (timeRemaining / layer.transitionOut.duration);
      const easedProgress = applyEasing(progress, layer.transitionOut.easing);
      
      switch (layer.transitionOut.type) {
        case 'fade': opacityMultiplier *= (1 - easedProgress); break;
        case 'slide-left': offsetX = -easedProgress * dimensions.width; break;
        case 'slide-right': offsetX = easedProgress * dimensions.width; break;
        case 'slide-up': offsetY = -easedProgress * dimensions.height; break;
        case 'slide-down': offsetY = easedProgress * dimensions.height; break;
        case 'zoom-in': scale *= (1 + easedProgress); opacityMultiplier *= (1 - easedProgress); break;
        case 'zoom-out': scale *= (1 - easedProgress); break;
      }
    }

    return { opacityMultiplier, offsetX, offsetY, scale };
  };

  const drawFrame = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Auto-Ducking Analysis
    if (voiceAnalyserRef.current && isPlaying) {
      const dataArray = new Uint8Array(voiceAnalyserRef.current.frequencyBinCount);
      voiceAnalyserRef.current.getByteTimeDomainData(dataArray);
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) {
        const val = (dataArray[i] - 128) / 128.0;
        sum += val * val;
      }
      const rms = Math.sqrt(sum / dataArray.length);
      
      const isVoiceActive = rms > 0.02; // Threshold for voice activity
      const targetMultiplier = isVoiceActive ? 0.15 : 1.0; // Duck to 15%
      
      duckingMultiplierRef.current += (targetMultiplier - duckingMultiplierRef.current) * 0.1;
    } else if (!isPlaying) {
      duckingMultiplierRef.current = 1.0;
    }

    // Sort layers by some z-index (assuming order in array is z-index, bottom to top)
    const activeLayers = layers.filter(
      (layer) => currentTime >= layer.startTime && currentTime < layer.startTime + layer.duration
    );

    activeLayers.forEach((layer) => {
      const asset = assets.find((a) => a.id === layer.assetId);
      if (!asset) return;

      // Apply ducking to audio nodes dynamically during playback
      if (layer.autoDucking && (asset.type === 'video' || asset.type === 'audio')) {
        const nodes = audioNodesRef.current.get(layer.assetId);
        if (nodes) {
          const baseVolume = layer.muted ? 0 : layer.volume;
          nodes.gain.gain.value = baseVolume * duckingMultiplierRef.current;
        }
      }

      const { opacityMultiplier, offsetX, offsetY, scale } = getTransitionState(layer, currentTime);

      if (asset.type === 'video' || asset.type === 'image') {
        const element = asset.element as HTMLVideoElement | HTMLImageElement;
        
        ctx.save();
        
        const centerX = layer.x + layer.width / 2;
        const centerY = layer.y + layer.height / 2;
        ctx.translate(centerX + offsetX, centerY + offsetY);
        ctx.scale(scale, scale);
        ctx.translate(-centerX, -centerY);

        ctx.globalAlpha = layer.opacity * opacityMultiplier;

        // Apply filters
        const presetFilter = FILTER_PRESETS[layer.filterPreset] || '';
        ctx.filter = `${presetFilter} brightness(${layer.brightness}) contrast(${layer.contrast}) saturate(${layer.saturation}) blur(${layer.blur}px)`;

        // If chroma key is enabled, we need to draw to an offscreen canvas first, process it, then draw to main
        if (layer.chromaKeyEnabled) {
          const offCanvas = offscreenCanvasRef.current;
          if (offCanvas.width !== layer.width || offCanvas.height !== layer.height) {
            offCanvas.width = layer.width;
            offCanvas.height = layer.height;
          }
          const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });
          
          if (offCtx) {
            offCtx.clearRect(0, 0, layer.width, layer.height);
            // Apply filters to offscreen canvas too so chroma key works on filtered pixels
            offCtx.filter = ctx.filter;
            offCtx.drawImage(element, 0, 0, layer.width, layer.height);
            offCtx.filter = 'none'; // Reset offscreen filter
            
            const imageData = offCtx.getImageData(0, 0, layer.width, layer.height);
            const data = imageData.data;

            
            const targetColor = hexToRgb(layer.chromaColor);
            const maxDistance = 441.67; // Math.sqrt(255^2 * 3)
            const similarity = layer.chromaSimilarity * maxDistance; 
            const smoothness = layer.chromaSmoothness * maxDistance;

            for (let i = 0; i < data.length; i += 4) {
              const r = data[i];
              const g = data[i + 1];
              const b = data[i + 2];

              const distance = Math.sqrt(
                Math.pow(r - targetColor.r, 2) +
                Math.pow(g - targetColor.g, 2) +
                Math.pow(b - targetColor.b, 2)
              );

              if (distance < similarity) {
                data[i + 3] = 0;
              } else if (distance < similarity + smoothness && smoothness > 0) {
                const alpha = (distance - similarity) / smoothness;
                data[i + 3] = data[i + 3] * alpha;
              }
            }
            offCtx.putImageData(imageData, 0, 0);
            // Draw without filter on main canvas since it's already applied on offscreen
            ctx.filter = 'none'; 
            ctx.drawImage(offCanvas, layer.x, layer.y, layer.width, layer.height);
          }
        } else {
          ctx.drawImage(element, layer.x, layer.y, layer.width, layer.height);
        }

        // Apply vignette
        if (layer.vignette > 0) {
          const centerX = layer.x + layer.width / 2;
          const centerY = layer.y + layer.height / 2;
          const radius = Math.sqrt(Math.pow(layer.width / 2, 2) + Math.pow(layer.height / 2, 2));
          const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
          gradient.addColorStop(0.5, 'transparent');
          gradient.addColorStop(1, `rgba(0,0,0,${layer.vignette})`);
          ctx.fillStyle = gradient;
          ctx.fillRect(layer.x, layer.y, layer.width, layer.height);
        }
        
        ctx.globalAlpha = 1.0;
        ctx.filter = 'none'; // Reset filter

        // Draw selection outline
        if (selectedLayerIds.includes(layer.id)) {
          ctx.strokeStyle = '#10b981'; // emerald-500
          ctx.lineWidth = 4;
          ctx.strokeRect(layer.x, layer.y, layer.width, layer.height);
        }
        
        ctx.restore();
      } else if (asset.type === 'text' && layer.text) {
        ctx.save();
        
        const centerX = layer.x;
        const centerY = layer.y;
        ctx.translate(centerX + offsetX, centerY + offsetY);
        ctx.scale(scale, scale);
        ctx.translate(-centerX, -centerY);

        ctx.globalAlpha = layer.opacity * opacityMultiplier;
        ctx.font = `bold ${layer.fontSize}px ${layer.fontFamily || 'Inter, sans-serif'}`;
        ctx.fillStyle = layer.color || '#ffffff';
        ctx.textAlign = layer.textAlign || 'center';
        ctx.textBaseline = 'middle';
        
        // Add a subtle text shadow for better visibility
        ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 2;

        ctx.fillText(layer.text, layer.x, layer.y);
        
        // Reset shadow
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
        ctx.globalAlpha = 1.0;

        // Draw selection outline for text
        if (selectedLayerIds.includes(layer.id)) {
          const metrics = ctx.measureText(layer.text);
          const height = layer.fontSize || 120;
          let textX = layer.x;
          
          if (layer.textAlign === 'center') {
            textX = layer.x - metrics.width / 2;
          } else if (layer.textAlign === 'right') {
            textX = layer.x - metrics.width;
          }

          ctx.strokeStyle = '#10b981';
          ctx.lineWidth = 4;
          // Add some padding around the text selection box
          ctx.strokeRect(textX - 10, layer.y - height / 2 - 10, metrics.width + 20, height + 20);
        }
        
        ctx.restore();
      }
    });
  };

  // Sync video elements to current time
  useEffect(() => {
    // Initialize AudioContext on first user interaction (play)
    if (isPlaying && !audioContextRef.current) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        audioContextRef.current = new AudioContextClass();
      }
    }

    const ctx = audioContextRef.current;
    if (isPlaying && ctx && ctx.state === 'suspended') {
      ctx.resume();
    }

    if (!voiceAnalyserRef.current && ctx) {
      voiceAnalyserRef.current = ctx.createAnalyser();
      voiceAnalyserRef.current.fftSize = 256;
    }

    assets.forEach((asset) => {
      if (asset.type === 'video' || asset.type === 'audio') {
        const media = asset.element as HTMLMediaElement;
        const activeLayer = layers.find(l => l.assetId === asset.id && currentTime >= l.startTime && currentTime < l.startTime + l.duration);
        
        // Setup audio graph if context exists
        if (ctx && !audioNodesRef.current.has(asset.id)) {
          try {
            const source = ctx.createMediaElementSource(media);
            const highpass = ctx.createBiquadFilter();
            highpass.type = 'highpass';
            const lowpass = ctx.createBiquadFilter();
            lowpass.type = 'lowpass';
            const compressor = ctx.createDynamicsCompressor();
            const gain = ctx.createGain();
            const voiceSend = ctx.createGain();

            source.connect(highpass);
            highpass.connect(lowpass);
            lowpass.connect(compressor);
            compressor.connect(gain);
            gain.connect(ctx.destination); // For playback
            
            gain.connect(voiceSend);
            if (voiceAnalyserRef.current) {
              voiceSend.connect(voiceAnalyserRef.current);
            }

            audioNodesRef.current.set(asset.id, { source, highpass, lowpass, compressor, gain, voiceSend });
          } catch (e) {
            console.warn("Audio source already created for", asset.id);
          }
        }

        const nodes = audioNodesRef.current.get(asset.id);

        if (activeLayer) {
          const mediaTime = (currentTime - activeLayer.startTime) * (activeLayer.playbackRate || 1) + activeLayer.offset;
          media.playbackRate = activeLayer.playbackRate || 1;
          // Only seek if we are off by more than 0.1s to avoid stuttering while playing
          if (Math.abs(media.currentTime - mediaTime) > 0.1 && !isPlaying) {
            media.currentTime = mediaTime;
          }
          
          if (nodes) {
            // Ensure native volume is maxed and unmuted so Web Audio API can control it
            media.volume = 1;
            media.muted = false;

            // Apply Noise Reduction (0 to 1)
            const nr = activeLayer.noiseReduction || 0;
            
            // Highpass: 20Hz (off) to 200Hz (max NR) - removes rumble
            nodes.highpass.frequency.value = 20 + (nr * 180);
            
            // Lowpass: 20000Hz (off) to 6000Hz (max NR) - removes hiss
            nodes.lowpass.frequency.value = 20000 - (nr * 14000);
            
            // Compressor: more compression as NR increases to boost voice
            nodes.compressor.threshold.value = -24 * nr; // 0 to -24dB
            nodes.compressor.ratio.value = 1 + (nr * 11); // 1 to 12

            // AI Vocal Isolation Simulation (using extreme EQ for demo purposes)
            if (activeLayer.vocalIsolation) {
              // Human voice is typically between 300Hz and 3000Hz
              nodes.highpass.frequency.value = Math.max(nodes.highpass.frequency.value, 300);
              nodes.lowpass.frequency.value = Math.min(nodes.lowpass.frequency.value, 3000);
              nodes.compressor.threshold.value = -30;
              nodes.compressor.ratio.value = 20;
            }
            
            // Auto-Ducking Routing
            // Only non-ducking tracks feed the voice analyser
            nodes.voiceSend.gain.value = activeLayer.autoDucking ? 0 : 1;

            // Volume
            let baseVolume = activeLayer.muted ? 0 : activeLayer.volume;

            // Selective Muting Logic
            if (activeLayer.audioAnalysis && activeLayer.mutedSoundCategories && activeLayer.mutedSoundCategories.length > 0) {
              const mediaTime = (currentTime - activeLayer.startTime) + activeLayer.offset;
              const isMutedByCategory = activeLayer.audioAnalysis.events.some(event => 
                activeLayer.mutedSoundCategories?.includes(event.label) &&
                mediaTime >= event.start && 
                mediaTime <= event.end
              );
              
              if (isMutedByCategory) {
                baseVolume = 0;
              }
            }

            if (!activeLayer.autoDucking) {
              nodes.gain.gain.value = baseVolume;
            } else {
              // If it's ducking, the render loop will handle it, but we set an initial value here
              nodes.gain.gain.value = baseVolume * duckingMultiplierRef.current;
            }
          } else {
            // Fallback if no audio context
            let baseVolume = activeLayer.muted ? 0 : activeLayer.volume;

            // Selective Muting Logic (Fallback)
            if (activeLayer.audioAnalysis && activeLayer.mutedSoundCategories && activeLayer.mutedSoundCategories.length > 0) {
              const mediaTime = (currentTime - activeLayer.startTime) + activeLayer.offset;
              const isMutedByCategory = activeLayer.audioAnalysis.events.some(event => 
                activeLayer.mutedSoundCategories?.includes(event.label) &&
                mediaTime >= event.start && 
                mediaTime <= event.end
              );
              
              if (isMutedByCategory) {
                baseVolume = 0;
              }
            }

            media.volume = baseVolume;
            media.muted = false;
          }
          
          if (isPlaying && media.paused) {
            media.play().catch(e => console.error("Playback failed", e));
          } else if (!isPlaying && !media.paused) {
            media.pause();
          }
        } else {
          if (nodes) {
            nodes.gain.gain.value = 0;
            nodes.voiceSend.gain.value = 0;
            media.volume = 1;
          } else {
            media.volume = 0;
          }
          if (!media.paused) media.pause();
        }
      }
    });
    
    // Draw frame when time changes or layers change
    if (!isPlaying) {
      // Small delay to allow videos to seek before drawing
      setTimeout(drawFrame, 50);
    }
  }, [currentTime, layers, assets, isPlaying, selectedLayerIds]);

  // Render loop for playing
  useEffect(() => {
    let animationFrameId: number;
    
    const renderLoop = () => {
      if (isPlaying) {
        drawFrame();
        animationFrameId = requestAnimationFrame(renderLoop);
      }
    };

    if (isPlaying) {
      renderLoop();
    }

    return () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
    };
  }, [isPlaying, layers, assets, currentTime, selectedLayerIds]);

  // Handle canvas click for selection
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    // Resume audio context on user interaction
    if (audioContextRef.current && audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    // Find clicked layer (top-most first)
    const activeLayers = layers.filter(
      (layer) => currentTime >= layer.startTime && currentTime < layer.startTime + layer.duration
    ).reverse();

    const clickedLayer = activeLayers.find(layer => {
      if (layer.type === 'text' && layer.text) {
        // Approximate text bounding box
        const ctx = canvas.getContext('2d');
        if (!ctx) return false;
        ctx.font = `bold ${layer.fontSize}px ${layer.fontFamily || 'Inter, sans-serif'}`;
        const metrics = ctx.measureText(layer.text);
        const height = layer.fontSize || 120;
        let textX = layer.x;
        
        if (layer.textAlign === 'center') {
          textX = layer.x - metrics.width / 2;
        } else if (layer.textAlign === 'right') {
          textX = layer.x - metrics.width;
        }

        return x >= textX - 10 && x <= textX + metrics.width + 10 &&
               y >= layer.y - height / 2 - 10 && y <= layer.y + height / 2 + 10;
      } else {
        return x >= layer.x && x <= layer.x + layer.width &&
               y >= layer.y && y <= layer.y + layer.height;
      }
    });

    if (clickedLayer) {
      if (e.shiftKey) {
        const newIds = selectedLayerIds.includes(clickedLayer.id)
          ? selectedLayerIds.filter(id => id !== clickedLayer.id)
          : [...selectedLayerIds, clickedLayer.id];
        onSelectLayer(newIds);
      } else {
        onSelectLayer([clickedLayer.id]);
      }
    } else {
      onSelectLayer([]);
    }
  };

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-2" ref={containerRef}>
      <div className="relative aspect-video w-full max-w-4xl bg-black rounded-lg overflow-hidden shadow-2xl border border-neutral-800">
        <canvas
          ref={canvasRef}
          width={dimensions.width}
          height={dimensions.height}
          className="w-full h-full object-contain cursor-crosshair"
          onClick={handleCanvasClick}
        />
        
        {/* Selective Muting Indicator */}
        {(() => {
          const activeMediaLayer = layers.find(l => (l.type === 'video' || l.type === 'audio') && currentTime >= l.startTime && currentTime < l.startTime + l.duration);
          if (activeMediaLayer?.audioAnalysis && activeMediaLayer.mutedSoundCategories && activeMediaLayer.mutedSoundCategories.length > 0) {
            const mediaTime = (currentTime - activeMediaLayer.startTime) + activeMediaLayer.offset;
            const mutedEvent = activeMediaLayer.audioAnalysis.events.find(event => 
              activeMediaLayer.mutedSoundCategories?.includes(event.label) &&
              mediaTime >= event.start && 
              mediaTime <= event.end
            );
            
            if (mutedEvent) {
              return (
                <div className="absolute top-4 right-4 bg-red-600/90 backdrop-blur-sm text-white px-3 py-1.5 rounded-full text-[10px] font-bold flex items-center gap-2 shadow-lg animate-pulse z-20">
                  <VolumeX size={12} />
                  <span>تم كتم صوت: {
                    mutedEvent.label === 'people' ? 'الأشخاص' : 
                    mutedEvent.label === 'animals' ? 'الحيوانات' : 
                    mutedEvent.label === 'vehicles' ? 'المركبات' : 'أصوات أخرى'
                  }</span>
                </div>
              );
            }
          }
          return null;
        })()}
      </div>
      
      {/* Playback Controls Overlay (Optional, can be moved to Timeline) */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-4 bg-neutral-900/80 backdrop-blur-md px-6 py-3 rounded-full border border-neutral-700/50 shadow-xl">
        <div className="text-emerald-400 font-mono text-lg tracking-wider w-24 text-center">
          {currentTime.toFixed(2)}ث
        </div>
      </div>
    </div>
  );
});

export default Preview;
