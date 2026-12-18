// Lớp hiệu ứng Remotion phủ lên video tool đã dựng. Mọi hình vẽ nằm ở mép khung hoặc chỉ loé thoáng qua
// để không che mặt, chữ và phụ đề; khung dọc, vuông, ngang đều dùng chung.
import React from 'react';
import {AbsoluteFill, Composition, OffthreadVideo, Sequence, Solid, interpolate, registerRoot, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {noise2D} from '@remotion/noise';
import {Star, Circle, Triangle} from '@remotion/shapes';
import {evolvePath} from '@remotion/paths';
import {lightLeak} from '@remotion/effects/light-leak';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'};

// loé sáng điện ảnh tại điểm chuyển cảnh
const Leak = ({seed, length}) => {
  const f = useCurrentFrame();
  const {width, height} = useVideoConfig();
  return (
    <AbsoluteFill style={{mixBlendMode: 'screen', opacity: interpolate(f, [0, length * 0.4, length], [0, 0.75, 0], clamp)}}>
      <Solid width={width} height={height} effects={[lightLeak({seed, hueShift: 10, progress: interpolate(f, [0, length], [0.15, 0.85], clamp)})]} />
    </AbsoluteFill>
  );
};

// chùm hình bắn từ hai mép khi nói tới từ nặng
const Burst = ({accent, seed}) => {
  const f = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const s = spring({frame: f, fps, config: {damping: 14, stiffness: 120}});
  const u = Math.min(width, height) / 1080;
  return (
    <AbsoluteFill style={{opacity: interpolate(f, [14, 26], [1, 0], clamp)}}>
      {Array.from({length: 12}, (_, i) => {
        const left = i % 2 === 0;
        const x = left ? s * (30 + ((i * 47 + seed * 13) % 110)) * u : width - s * (30 + ((i * 59 + seed * 7) % 110)) * u;
        const y = height * (0.12 + 0.065 * i) + noise2D('b' + seed, i, f / 12) * 30 * u;
        const size = (16 + ((i * 7 + seed) % 5) * 6) * u * s;
        const Shape = [Star, Circle, Triangle][(i + seed) % 3];
        const props = Shape === Star ? {points: 5, innerRadius: size * 0.45, outerRadius: size} : Shape === Circle ? {radius: size * 0.6} : {length: size * 1.4, direction: 'up'};
        return (
          <div key={i} style={{position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) rotate(${f * (left ? 9 : -9)}deg)`, filter: `drop-shadow(0 0 ${10 * u}px ${accent})`}}>
            <Shape {...props} fill={i % 3 === 0 ? '#ffffff' : accent} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// viền khung tự vẽ: ở tiêu đề mở đầu và mỗi khi sang mục mới
const Frame = ({accent, length}) => {
  const f = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const m = 18, r = 44;
  const d = `M ${m + r} ${m} H ${width - m - r} Q ${width - m} ${m} ${width - m} ${m + r} V ${height - m - r} Q ${width - m} ${height - m} ${width - m - r} ${height - m} H ${m + r} Q ${m} ${height - m} ${m} ${height - m - r} V ${m + r} Q ${m} ${m} ${m + r} ${m} Z`;
  const line = evolvePath(interpolate(f, [0, 22], [0, 1], clamp), d);
  return (
    <svg width={width} height={height} style={{position: 'absolute', opacity: interpolate(f, [length - 12, length], [1, 0], clamp)}}>
      <path d={d} fill="none" stroke={accent} strokeWidth={10} strokeLinecap="round" style={{filter: `drop-shadow(0 0 14px ${accent})`}} {...line} />
    </svg>
  );
};

// bụi sáng trôi nhẹ sát hai mép suốt video
const Dust = ({accent}) => {
  const f = useCurrentFrame();
  const {width, height} = useVideoConfig();
  return (
    <AbsoluteFill style={{mixBlendMode: 'screen'}}>
      {Array.from({length: 26}, (_, i) => {
        const side = i % 2 === 0 ? 0 : 1;
        const x = (side ? 0.86 : 0.02) * width + ((noise2D('x', i, f / 90) + 1) / 2) * width * 0.12;
        const y = (((i * 0.137 - f / (420 + (i % 5) * 60)) % 1) + 1) % 1 * height;
        const size = 4 + (i % 6) * 3;
        return <div key={i} style={{position: 'absolute', left: x, top: y, width: size, height: size, borderRadius: size, background: accent, opacity: 0.25 + ((noise2D('o', i, f / 30) + 1) / 2) * 0.45, filter: 'blur(1.5px)'}} />;
      })}
    </AbsoluteFill>
  );
};

const ReelFx = ({video, accent, cuts, punches, marks, layers = ['leak', 'burst', 'frame', 'dust']}) => (
  <AbsoluteFill style={{background: '#000'}}>
    <OffthreadVideo src={staticFile(video)} />
    {layers.includes('dust') && <Dust accent={accent} />}
    {layers.includes('leak') && cuts.map((at, i) => (
      <Sequence key={'c' + i} from={Math.max(0, at - 6)} durationInFrames={18}><Leak seed={i + 2} length={18} /></Sequence>
    ))}
    {layers.includes('burst') && punches.map((at, i) => (
      <Sequence key={'p' + i} from={at} durationInFrames={28}><Burst accent={accent} seed={i + 1} /></Sequence>
    ))}
    {layers.includes('frame') && marks.map((m, i) => (
      <Sequence key={'m' + i} from={m.from} durationInFrames={m.length}><Frame accent={accent} length={m.length} /></Sequence>
    ))}
  </AbsoluteFill>
);

const defaults = {video: 'base.mp4', width: 1080, height: 1920, fps: 30, frames: 90, accent: '#E8A92E', cuts: [], punches: [], marks: []};
registerRoot(() => (
  <Composition id="ReelFx" component={ReelFx} durationInFrames={90} fps={30} width={1080} height={1920} defaultProps={defaults}
    calculateMetadata={({props}) => ({durationInFrames: props.frames, fps: props.fps, width: props.width, height: props.height})} />
));
