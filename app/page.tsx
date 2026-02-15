'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Play, 
  Pause, 
  SkipForward, 
  SkipBack, 
  Image as ImageIcon, 
  Volume2, 
  VolumeX,
  Wand2, 
  Loader2, 
  AlertCircle,
  ChevronRight,
  Sparkles,
  Video,
  X
} from 'lucide-react';
import clsx from 'clsx';

interface Scene {
  id: number;
  description: string;
  narration: string;
  imageUrl: string | null;
  audioUrl: string | null;
  isGeneratingImage: boolean;
  isGeneratingAudio: boolean;
  error: string | null;
}

export default function PromptToVideoApp() {
  const [prompt, setPrompt] = useState('');
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [currentSceneIndex, setCurrentSceneIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortControllersRef = useRef<AbortController[]>([]);

  // Clean up function to cancel ongoing operations
  const cancelAllOperations = useCallback(() => {
    abortControllersRef.current.forEach(controller => controller.abort());
    abortControllersRef.current = [];
    setIsGenerating(false);
    setIsPlaying(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, []);

  // Generate scenes from prompt
  const generateScenes = async () => {
    if (!prompt.trim()) return;

    cancelAllOperations();
    setIsGenerating(true);
    setGenerationProgress(0);
    setScenes([]);
    setCurrentSceneIndex(0);

    const sceneCount = 3;
    const scenePrompts: string[] = [];
    const narrations: string[] = [];

    const sentences = prompt.split(/[.!?]+/).filter(s => s.trim());
    
    for (let i = 0; i < sceneCount; i++) {
      if (sentences[i]) {
        scenePrompts.push(sentences[i].trim());
        narrations.push(sentences[i].trim());
      } else {
        scenePrompts.push(`${prompt} - Scene ${i + 1}`);
        narrations.push(`Scene ${i + 1} of ${prompt}`);
      }
    }

    const newScenes: Scene[] = scenePrompts.map((desc, index) => ({
      id: index,
      description: desc,
      narration: narrations[index] || desc,
      imageUrl: null,
      audioUrl: null,
      isGeneratingImage: true,
      isGeneratingAudio: true,
      error: null,
    }));

    setScenes(newScenes);

    for (let i = 0; i < newScenes.length; i++) {
      const controller = new AbortController();
      abortControllersRef.current.push(controller);

      try {
        // Generate image
        const imageRes = await fetch('/api/generate-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: scenePrompts[i] }),
          signal: controller.signal,
        });

        if (!imageRes.ok) throw new Error('Failed to generate image');
        const imageData = await imageRes.json();

        setScenes(prev => prev.map((s, idx) => 
          idx === i ? { ...s, imageUrl: imageData.url, isGeneratingImage: false } : s
        ));

        // Generate audio
        const audioRes = await fetch('/api/text-to-speech', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: narrations[i] || scenePrompts[i] }),
          signal: controller.signal,
        });

        if (audioRes.ok && audioRes.headers.get('content-type')?.includes('audio')) {
          const audioBlob = await audioRes.blob();
          const audioUrl = URL.createObjectURL(audioBlob);
          setScenes(prev => prev.map((s, idx) => 
            idx === i ? { ...s, audioUrl, isGeneratingAudio: false } : s
          ));
        } else {
          setScenes(prev => prev.map((s, idx) => 
            idx === i ? { ...s, isGeneratingAudio: false, error: 'Audio generation unavailable' } : s
          ));
        }

        setGenerationProgress(((i + 1) / sceneCount) * 100);
      } catch (err: unknown) {
        if (err instanceof Error && err.name !== 'AbortError') {
          setScenes(prev => prev.map((s, idx) => 
            idx === i ? { 
              ...s, 
              isGeneratingImage: false, 
              isGeneratingAudio: false,
              error: err.message || 'Generation failed' 
            } : s
          ));
        }
      }
    }

    setIsGenerating(false);
  };

  // Handle scene navigation
  const goToScene = useCallback((index: number) => {
    if (index >= 0 && index < scenes.length) {
      setCurrentSceneIndex(index);
      setIsPlaying(false);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
    }
  }, [scenes.length]);

  // Play narration for current scene
  useEffect(() => {
    if (isPlaying && scenes[currentSceneIndex]?.audioUrl && audioRef.current) {
      audioRef.current.src = scenes[currentSceneIndex].audioUrl!;
      audioRef.current.muted = isMuted;
      audioRef.current.play().catch(console.error);
    } else {
      audioRef.current?.pause();
    }
  }, [isPlaying, currentSceneIndex, scenes, isMuted]);

  // Auto-advance to next scene when audio ends
  const handleAudioEnded = useCallback(() => {
    if (currentSceneIndex < scenes.length - 1) {
      goToScene(currentSceneIndex + 1);
      // Auto-play next scene
      if (scenes[currentSceneIndex + 1]?.audioUrl) {
        setTimeout(() => {
          setIsPlaying(true);
        }, 100);
      }
    } else {
      setIsPlaying(false);
    }
  }, [currentSceneIndex, scenes.length, goToScene, scenes]);

  const togglePlayPause = () => {
    if (!scenes[currentSceneIndex]?.audioUrl) return;
    setIsPlaying(!isPlaying);
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
    if (audioRef.current) {
      audioRef.current.muted = !isMuted;
    }
  };

  const currentScene = scenes[currentSceneIndex];

  return (
    <div className="min-h-screen bg-neutral-950 text-white">
      {/* Hidden audio element */}
      <audio 
        ref={audioRef} 
        onEnded={handleAudioEnded}
        className="hidden"
      />

      {/* Header */}
      <header className="border-b border-neutral-800 bg-neutral-900/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center">
                <Video className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold bg-gradient-to-r from-violet-400 to-indigo-400 bg-clip-text text-transparent">
                  SceneForge
                </h1>
                <p className="text-xs text-neutral-500">AI Video Generator</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm text-neutral-400">
              <Sparkles className="w-4 h-4 text-violet-400" />
              <span>Powered by Cloudflare AI</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Input Section */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="bg-neutral-900/50 rounded-2xl border border-neutral-800 p-6">
            <label className="block text-sm font-medium text-neutral-300 mb-3">
              Describe your video story
            </label>
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1 relative">
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="A lonely astronaut discovers a mysterious alien artifact on Mars. The artifact begins to glow with an otherworldly light, revealing secrets of an ancient civilization..."
                  className="w-full h-32 bg-neutral-950 border border-neutral-700 rounded-xl px-4 py-3 text-neutral-200 placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent resize-none"
                />
              </div>
              <motion.button
                onClick={generateScenes}
                disabled={isGenerating || !prompt.trim()}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className={clsx(
                  'px-6 py-3 rounded-xl font-medium flex items-center justify-center gap-2 transition-all min-w-[140px]',
                  isGenerating || !prompt.trim()
                    ? 'bg-neutral-800 text-neutral-500 cursor-not-allowed'
                    : 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white hover:from-violet-500 hover:to-indigo-500 shadow-lg shadow-violet-600/25'
                )}
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Generating...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="w-5 h-5" />
                    <span>Generate</span>
                  </>
                )}
              </motion.button>
            </div>

            {/* Progress Bar */}
            {isGenerating && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="mt-4"
              >
                <div className="flex items-center justify-between text-sm text-neutral-400 mb-2">
                  <span>Generating scenes...</span>
                  <span>{Math.round(generationProgress)}%</span>
                </div>
                <div className="h-2 bg-neutral-800 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-gradient-to-r from-violet-500 to-indigo-500"
                    initial={{ width: 0 }}
                    animate={{ width: `${generationProgress}%` }}
                  />
                </div>
              </motion.div>
            )}
          </div>
        </motion.div>

        {/* Scenes Display */}
        {scenes.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {/* Scene Navigation */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h2 className="text-lg font-semibold text-neutral-200">
                Generated Scenes
              </h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => goToScene(currentSceneIndex - 1)}
                  disabled={currentSceneIndex === 0}
                  className="p-2 rounded-lg bg-neutral-800 text-neutral-400 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  aria-label="Previous scene"
                >
                  <SkipBack className="w-5 h-5" />
                </button>
                <span className="text-sm text-neutral-400 min-w-[60px] text-center">
                  {currentSceneIndex + 1} / {scenes.length}
                </span>
                <button
                  onClick={() => goToScene(currentSceneIndex + 1)}
                  disabled={currentSceneIndex === scenes.length - 1}
                  className="p-2 rounded-lg bg-neutral-800 text-neutral-400 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  aria-label="Next scene"
                >
                  <SkipForward className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Current Scene Display */}
            <div className="grid lg:grid-cols-2 gap-6">
              {/* Image/Video Preview */}
              <motion.div
                key={currentScene?.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="aspect-video bg-neutral-900 rounded-2xl border border-neutral-800 overflow-hidden relative flex items-center justify-center"
              >
                {currentScene?.isGeneratingImage ? (
                  <div className="flex flex-col items-center gap-3 text-neutral-400">
                    <Loader2 className="w-10 h-10 animate-spin text-violet-500" />
                    <span className="text-sm">Generating image...</span>
                  </div>
                ) : currentScene?.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img 
                    src={currentScene.imageUrl} 
                    alt={currentScene.description}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-3 text-neutral-500">
                    <ImageIcon className="w-16 h-16" />
                    <span className="text-sm">No image generated</span>
                  </div>
                )}

                {/* Error overlay */}
                {currentScene?.error && (
                  <div className="absolute inset-0 bg-red-900/80 flex items-center justify-center p-4">
                    <div className="flex items-center gap-2 text-red-200">
                      <AlertCircle className="w-5 h-5" />
                      <span className="text-sm">{currentScene.error}</span>
                    </div>
                  </div>
                )}
              </motion.div>

              {/* Scene Details & Controls */}
              <div className="space-y-4">
                {/* Scene Description */}
                <div className="bg-neutral-900/50 rounded-xl border border-neutral-800 p-4">
                  <h3 className="text-sm font-medium text-neutral-400 mb-2">Scene Description</h3>
                  <p className="text-neutral-200">{currentScene?.description}</p>
                </div>

                {/* Narration */}
                <div className="bg-neutral-900/50 rounded-xl border border-neutral-800 p-4">
                  <h3 className="text-sm font-medium text-neutral-400 mb-2">Narration</h3>
                  <p className="text-neutral-200">{currentScene?.narration}</p>
                  {currentScene?.isGeneratingAudio && (
                    <div className="flex items-center gap-2 mt-3 text-neutral-400">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="text-sm">Generating audio...</span>
                    </div>
                  )}
                </div>

                {/* Playback Controls */}
                <div className="flex items-center justify-between bg-neutral-900/50 rounded-xl border border-neutral-800 p-4">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={togglePlayPause}
                      disabled={!currentScene?.audioUrl || currentScene?.isGeneratingAudio}
                      className="p-3 rounded-full bg-violet-600 text-white hover:bg-violet-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      aria-label={isPlaying ? "Pause" : "Play"}
                    >
                      {isPlaying ? (
                        <Pause className="w-5 h-5" />
                      ) : (
                        <Play className="w-5 h-5" />
                      )}
                    </button>
                    <button
                      onClick={toggleMute}
                      disabled={!currentScene?.audioUrl}
                      className="p-2 rounded-lg bg-neutral-800 text-neutral-400 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      aria-label={isMuted ? "Unmute" : "Mute"}
                    >
                      {isMuted ? (
                        <VolumeX className="w-5 h-5" />
                      ) : (
                        <Volume2 className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                  <div className="text-sm text-neutral-400">
                    {currentScene?.audioUrl ? (
                      <span className="flex items-center gap-2">
                        <Volume2 className="w-4 h-4" />
                        Audio ready
                      </span>
                    ) : (
                      <span>No audio</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Scene Thumbnails */}
            <div className="flex flex-col sm:flex-row gap-3 overflow-x-auto pb-2">
              {scenes.map((scene, index) => (
                <button
                  key={scene.id}
                  onClick={() => goToScene(index)}
                  className={clsx(
                    'flex-shrink-0 p-3 rounded-xl border transition-all text-left min-w-[200px]',
                    index === currentSceneIndex
                      ? 'bg-violet-600/20 border-violet-500'
                      : 'bg-neutral-900/50 border-neutral-800 hover:border-neutral-700'
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-16 h-12 rounded-lg bg-neutral-800 overflow-hidden flex-shrink-0 flex items-center justify-center">
                      {scene.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img 
                          src={scene.imageUrl} 
                          alt="" 
                          className="w-full h-full object-cover"
                        />
                      ) : scene.isGeneratingImage ? (
                        <Loader2 className="w-4 h-4 animate-spin text-neutral-500" />
                      ) : (
                        <ImageIcon className="w-4 h-4 text-neutral-500" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-neutral-200 truncate">
                        Scene {index + 1}
                      </p>
                      <p className="text-xs text-neutral-500 truncate">
                        {scene.isGeneratingImage || scene.isGeneratingAudio ? 'Generating...' : 'Ready'}
                      </p>
                    </div>
                    {scene.error && (
                      <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                    )}
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        )}

        {/* Empty State */}
        {scenes.length === 0 && !isGenerating && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-16"
          >
            <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-center">
              <Wand2 className="w-10 h-10 text-neutral-500" />
            </div>
            <h3 className="text-lg font-medium text-neutral-300 mb-2">
              Create your first video
            </h3>
            <p className="text-neutral-500 max-w-md mx-auto">
              Enter a description above and click Generate to create an AI-powered video story with images and narration.
            </p>
          </motion.div>
        )}
      </main>
    </div>
  );
}