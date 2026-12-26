import React, { useEffect, useState } from 'react';

export const pictureUrl = (id: string) => `/images/dreams/${id}.webp`;

const RETRY_MS = 3_000;
const MAX_TRIES = 4;

/** Fills its box. Until the file is there, or if it never comes, a quiet moon hangs in its place. */
const LoadingPicture: React.FC<{ id: string; className?: string }> = ({ id, className = '' }) => {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(1);
  useEffect(() => {
    if (!failed || tries >= MAX_TRIES) return;
    const timer = setTimeout(() => {
      setFailed(false);
      setTries(tries + 1);
    }, RETRY_MS);
    return () => clearTimeout(timer);
  }, [failed, tries]);

  return (
    <span className={`relative block aspect-[3/4] overflow-hidden bg-panel-raised ${className}`}>
      {!loaded && <Moon />}
      <img
        key={tries}
        src={pictureUrl(id)}
        alt=""
        draggable={false}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ${loaded ? '' : 'opacity-0'}`}
      />
    </span>
  );
};

export const Picture: React.FC<{ id: string; className?: string }> = (props) => <LoadingPicture key={props.id} {...props} />;

const Moon: React.FC = () => (
  <svg viewBox="0 0 90 120" aria-hidden className="absolute inset-0 h-full w-full text-gold/30">
    <path d="M52 40a21 21 0 1 0 12 34 17 17 0 0 1-12-34Z" fill="currentColor" />
    <path d="M16 96h58M24 103h42" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);
