'use client';

import { ITEMS, canBuy, isUnlocked, type HamsterItem, type Wallet } from '@/lib/demo2/hamster';
import Hamster from './Hamster';

const SLOT_LABELS: Record<HamsterItem['slot'], string> = {
  fur: 'Blană',
  hat: 'Cap',
  eyes: 'Ochi',
  ears: 'Urechi',
  neck: 'Gât',
  badge: 'Insignă',
};

export default function Shop({ wallet, onBuy, onToggle }: { wallet: Wallet; onBuy: (i: HamsterItem) => void; onToggle: (i: HamsterItem) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {ITEMS.map((item) => {
        const owned = wallet.owned.includes(item.id) || (item.unlockHint !== undefined && isUnlocked(wallet, item));
        const worn = wallet.equipped[item.slot] === item.id;
        const preview = { ...wallet.equipped, [item.slot]: item.id };
        return (
          <div key={item.id} className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-center ${worn ? 'border-green-600 bg-green-50' : 'border-foreground/10'}`}>
            <Hamster look={preview} size={64} title={item.name} />
            <span className="text-xs font-medium leading-tight">{item.name}</span>
            <span className="text-[10px] uppercase tracking-wide text-foreground/50">{SLOT_LABELS[item.slot]}</span>
            {owned ? (
              <button type="button" onClick={() => onToggle(item)} className="w-full rounded-full border border-foreground/15 px-2 py-1 text-xs font-semibold hover:bg-foreground/5">
                {worn ? (item.slot === 'fur' ? 'Purtat' : 'Scoate') : 'Poartă'}
              </button>
            ) : item.unlockHint ? (
              <span className="text-[11px] text-foreground/60">🔒 {item.unlockHint}</span>
            ) : (
              <button
                type="button"
                onClick={() => onBuy(item)}
                disabled={!canBuy(wallet, item)}
                className="w-full rounded-full bg-green-700 px-2 py-1 text-xs font-semibold text-white hover:bg-green-800 disabled:bg-foreground/20"
              >
                🌰 {item.price}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
