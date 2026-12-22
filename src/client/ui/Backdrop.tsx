import React from 'react';

/**
 * Stage scenery. Only the TV runs the video: ten phones decoding a loop for two hours means
 * ten flat batteries, and they show the same scene as a still.
 */
export const Backdrop: React.FC<{ image: string; video?: string; animate: boolean }> = ({
  image,
  video,
  animate,
}) => (
  <div aria-hidden className="pointer-events-none fixed inset-0">
    <img
      key={image}
      src={image}
      alt=""
      onError={(e) => {
        e.currentTarget.style.visibility = 'hidden';
      }}
      className="absolute inset-0 h-full w-full object-cover opacity-35"
    />
    {video && animate && (
      <video
        key={video}
        autoPlay
        loop
        muted
        playsInline
        src={video}
        className="absolute inset-0 h-full w-full object-cover opacity-40 motion-reduce:hidden"
      />
    )}
    <div className="absolute inset-0 bg-gradient-to-b from-ink/60 via-ink/70 to-ink" />
  </div>
);
