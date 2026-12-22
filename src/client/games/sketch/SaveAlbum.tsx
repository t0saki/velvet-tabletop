import React, { useState } from 'react';
import { Download } from 'lucide-react';
import type { SketchBook } from '../../../shared/types/sketch.js';
import { soundEngine } from '../../audio/soundEngine.js';
import { useI18n } from '../../i18n/useI18n.js';
import { Sheet } from '../../ui/Sheet.js';
import { albumPng } from './albumPng.js';
import { T } from './text.js';

/**
 * Shows the finished picture instead of only downloading it: on a phone, and in browsers
 * inside chat apps, pressing on the picture is what puts it into the photo album.
 */
export const SaveAlbum: React.FC<{ book: SketchBook; nameOf: (id: string) => string }> = ({ book, nameOf }) => {
  const { pick } = useI18n();
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const make = async () => {
    setBusy(true);
    try {
      setUrl(await albumPng(book, nameOf, pick));
      soundEngine.playSfx('shutterClick');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => void make()}
        className="btn-ghost inline-flex min-h-11 items-center gap-2 px-4 text-sm"
      >
        <Download className="h-4 w-4" />
        {pick(T.save)}
      </button>
      <Sheet
        open={url !== null}
        onClose={() => setUrl(null)}
        title={pick(T.album(nameOf(book.ownerId)))}
        footer={
          <a
            href={url ?? ''}
            download={`sketch-${book.ownerId}.png`}
            className="btn-gold flex h-12 items-center justify-center text-base"
          >
            {pick(T.download)}
          </a>
        }
      >
        <p className="mb-3 text-center text-sm text-slate-300">{pick(T.saveHint)}</p>
        {url && <img src={url} alt={pick(T.album(nameOf(book.ownerId)))} className="mx-auto w-full max-w-sm rounded-xl" />}
      </Sheet>
    </>
  );
};
