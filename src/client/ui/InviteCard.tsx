import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useI18n } from '../i18n/useI18n.js';
import { QrImage, useJoinLink } from './JoinCode.js';

/** navigator.clipboard needs HTTPS, which a LAN address does not have. */
async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to the old way
    }
  }
  const field = document.createElement('textarea');
  field.value = text;
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.append(field);
  field.select();
  const ok = document.execCommand('copy');
  field.remove();
  return ok;
}

export const InviteCard: React.FC<{ roomCode: string; big?: boolean }> = ({ roomCode, big }) => {
  const { t } = useI18n();
  const link = useJoinLink(roomCode);
  const [copied, setCopied] = useState(false);

  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <div>
        <div className="text-2xs tracking-widest text-slate-400">{t('roomCode')}</div>
        <div
          className={`font-mono font-black tracking-[0.18em] text-gold-soft ${big ? 'text-6xl' : 'text-4xl'}`}
        >
          {roomCode}
        </div>
      </div>
      <QrImage qr={link.qr} className={big ? 'w-72' : 'w-52'} />
      <p className={`font-bold text-ivory ${big ? 'text-lg' : 'text-sm'}`}>{t('scanToJoin')}</p>
      <p className="max-w-full font-mono text-xs break-all text-slate-400">{link.url}</p>
      {link.unreachable && (
        <p className="rounded-xl bg-amber-500/15 px-3 py-2 text-xs text-amber-200">
          {t('localhostWarning')}
        </p>
      )}
      <button
        type="button"
        onClick={async () => {
          if (!(await copyText(link.url))) return;
          setCopied(true);
          setTimeout(() => setCopied(false), 1_800);
        }}
        className="btn-ghost inline-flex min-h-11 items-center gap-2 px-5 text-xs"
      >
        {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
        {copied ? t('copied') : t('copyLink')}
      </button>
      {link.network && link.network.addresses.length > 1 && (
        <label className="w-full text-left text-2xs text-slate-400">
          {t('selectLanIp')}
          <select
            value={link.origin}
            onChange={(e) => link.setOrigin(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-ink px-3 py-2.5 text-sm text-slate-200"
          >
            {!link.network.addresses.some((a) => a.url === link.origin) && (
              <option value={link.origin}>{link.origin}</option>
            )}
            {link.network.addresses.map((a) => (
              <option key={a.url} value={a.url}>
                {a.url.replace('http://', '')} ({a.name})
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
};
