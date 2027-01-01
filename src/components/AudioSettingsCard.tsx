import { useState } from 'react';
import { Moon, Music, Sun, Volume2, VolumeX } from 'lucide-react';
import { sound } from '../game/audio';
import { loadPrefs, savePrefs } from '../game/storage';
import { Lang } from '../game/types';

interface AudioSettingsCardProps {
  lang: Lang;
  nightMode: boolean;
  onToggleNight: () => void;
}

export function AudioSettingsCard({ lang, nightMode, onToggleNight }: AudioSettingsCardProps) {
  const initial = loadPrefs();
  const [musicEnabled, setMusicEnabled] = useState(initial.musicEnabled ?? true);
  const [musicVol, setMusicVol] = useState(initial.musicVolume ?? 0.45);
  const [sfxVol, setSfxVol] = useState(initial.sfxVolume ?? 0.85);

  const updateMusicEnabled = () => {
    sound.unlock();
    const next = !musicEnabled;
    setMusicEnabled(next);
    sound.configure({ musicEnabled: next });
    savePrefs({ musicEnabled: next });
    if (next) sound.startMusic();
  };

  const updateMusicVol = (v: number) => {
    sound.unlock();
    setMusicVol(v);
    sound.configure({ musicVolume: v });
    savePrefs({ musicVolume: v });
  };

  const updateSfxVol = (v: number) => {
    sound.unlock();
    setSfxVol(v);
    sound.configure({ sfxVolume: v });
    savePrefs({ sfxVolume: v });
  };

  return (
    <div className="p-3 rounded-xl bg-[#120e30]/95 border border-indigo-400/25 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] font-black text-sky-200 flex items-center gap-1.5">
          <Volume2 className="w-3.5 h-3.5" />
          {lang === 'uz' ? 'Ovoz, Musiqa va Rejim' : 'Audio, Music & Mode'}
        </div>
        <button
          type="button"
          onClick={onToggleNight}
          className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-black cursor-pointer transition-colors ${
            nightMode
              ? 'bg-indigo-500/35 text-amber-200 border border-amber-300/40'
              : 'bg-sky-500/20 text-sky-100 border border-sky-400/30'
          }`}
        >
          {nightMode ? <Moon className="w-3 h-3" /> : <Sun className="w-3 h-3 text-amber-300" />}
          {nightMode ? (lang === 'uz' ? 'Tun' : 'Night') : lang === 'uz' ? 'Kun' : 'Day'}
        </button>
      </div>

      {/* Music toggle + slider */}
      <div className="flex items-center gap-2 text-[11px]">
        <button
          type="button"
          onClick={updateMusicEnabled}
          className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer shrink-0 ${
            musicEnabled ? 'bg-teal-500/25 text-teal-200' : 'bg-white/5 text-slate-400'
          }`}
          aria-label="Toggle music"
        >
          <Music className="w-3.5 h-3.5" />
        </button>
        <span className="w-16 font-bold text-slate-200 truncate">
          {lang === 'uz' ? 'Musiqa' : 'Music'}
        </span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={musicVol}
          onChange={(e) => updateMusicVol(parseFloat(e.target.value))}
          className="flex-1 accent-teal-400 cursor-pointer h-1.5"
        />
        <span className="w-8 text-right font-mono text-[10px] text-slate-300">
          {Math.round(musicVol * 100)}%
        </span>
      </div>

      {/* SFX slider */}
      <div className="flex items-center gap-2 text-[11px]">
        <button
          type="button"
          onClick={() => updateSfxVol(sfxVol > 0 ? 0 : 0.85)}
          className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer shrink-0 ${
            sfxVol > 0 ? 'bg-amber-400/25 text-amber-200' : 'bg-white/5 text-slate-400'
          }`}
          aria-label="Toggle SFX"
        >
          {sfxVol > 0 ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
        </button>
        <span className="w-16 font-bold text-slate-200 truncate">
          {lang === 'uz' ? 'Effekt' : 'SFX'}
        </span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={sfxVol}
          onChange={(e) => updateSfxVol(parseFloat(e.target.value))}
          className="flex-1 accent-amber-400 cursor-pointer h-1.5"
        />
        <span className="w-8 text-right font-mono text-[10px] text-slate-300">
          {Math.round(sfxVol * 100)}%
        </span>
      </div>
    </div>
  );
}
