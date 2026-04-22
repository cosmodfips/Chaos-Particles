import React, { Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { AudioVisualizer } from '../components/AudioVisualizer';
import { ControlPanel } from '../components/ControlPanel';
import { EmotionPanel } from '../components/EmotionPanel';
import { ParticleConfigPanel } from '../components/ParticleConfigPanel';
import { MusicPlayer } from '../components/MusicPlayer';
import { VideoExpressionPanel } from '../components/VideoExpressionPanel';

export const Home = () => {
  const [emotionPanelOpen, setEmotionPanelOpen] = useState(false);

  return (
    <div className="w-screen h-screen bg-black overflow-hidden relative font-sans">
      <Canvas camera={{ position: [0, 0, 10], fov: 60 }} gl={{ antialias: false }}>
        <Suspense fallback={null}>
          <AudioVisualizer />
        </Suspense>
      </Canvas>
      <ControlPanel onOpenEmotionPanel={() => setEmotionPanelOpen(true)} />
      <EmotionPanel isOpen={emotionPanelOpen} onClose={() => setEmotionPanelOpen(false)} />
      <ParticleConfigPanel />
      <MusicPlayer />
      <VideoExpressionPanel />
    </div>
  );
};
