import { useEffect, useState } from 'react';
import { useProfileStore } from '@/features/onboarding/profileStore';
import { DEFAULT_VOICES, fetchServerVoices, speak } from '../audio/TextToSpeech';
import { COMPANION_VOICES, DEFAULT_NARRATOR, NARRATOR_VOICES, REGIONS, groupVoices, type Gender, type Region, type VoiceOption } from '../audio/voices';
import { MASCOT_NAMES, type MascotId } from '@/shared/lib/assets';
import { SPEECH, fill } from '@/features/companion/speech';

/** Voices the TTS server really has; null while loading, [] when it cannot be reached. */
function useServerVoices() {
  const [voices, setVoices] = useState<string[] | null>(null);
  useEffect(() => {
    fetchServerVoices().then(setVoices, () => setVoices([]));
  }, []);
  return voices;
}

/** A <select> with the voices grouped by region (Miền Bắc, Trung, Nam), women first; a voice picked earlier that is no longer offered stays selectable. */
function GroupedSelect({ label, value, options, available, onPick }: { label: string; value: string; options: VoiceOption[]; available: string[]; onPick: (name: string) => void }) {
  const groups = groupVoices(options, available);
  const offered = groups.some((g) => g.voices.some((v) => v.name === value));
  return (
    <select aria-label={label} value={value} onChange={(e) => onPick(e.target.value)} style={{ fontSize: 18, padding: 8, borderRadius: 12 }}>
      {!offered && <option value={value}>{value} (đã chọn trước)</option>}
      {groups.map((g) => (
        <optgroup key={g.region} label={`Miền ${g.region}`}>
          {g.voices.map((v) => (
            <option key={v.name} value={v.name}>{v.name} — {v.gender}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

const rowStyle = { display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' } as const;

/** Voice chooser for one mascot: Bắc / Trung / Nam, nữ and nam. */
export function VoiceSelect({ mascot, name }: { mascot: MascotId; name: string }) {
  const { settings, updateSettings } = useProfileStore();
  const voices = useServerVoices();
  const label = MASCOT_NAMES[mascot];
  if (voices === null) return <p className="subtitle">Đang tải danh sách giọng…</p>;
  if (voices.length === 0) return <p className="subtitle">Chưa kết nối server giọng nói — chạy <code>npm run tts:vps</code> (hoặc <code>npm run tts</code>) để chọn giọng.</p>;
  const cur = settings.voices?.[mascot] ?? DEFAULT_VOICES[mascot];
  return (
    <div style={rowStyle}>
      <strong style={{ fontSize: 20 }}>Giọng của {label}</strong>
      <GroupedSelect label={`Giọng của ${label}`} value={cur} options={COMPANION_VOICES} available={voices} onPick={(v) => updateSettings({ voices: { ...settings.voices, [mascot]: v } })} />
      <button type="button" className="btn ghost" style={{ minHeight: 48, fontSize: 18 }} onClick={() => speak(fill(SPEECH.onboarding.voicePreview, { name }), { voice: cur })}>🔊 Nghe thử giọng</button>
    </div>
  );
}

const GENDERS: Gender[] = ['Nữ', 'Nam'];
const chipStyle = (on: boolean) => ({ outline: on ? '5px solid var(--sun-deep)' : 'none' });

/** Voice chooser shown right after a mascot is picked: giọng nữ / nam, then miền Bắc / Trung / Nam. */
export function MascotVoicePicker({ mascot }: { mascot: MascotId }) {
  const { settings, updateSettings } = useProfileStore();
  const voices = useServerVoices();
  if (voices === null) return <p className="subtitle">Đang tải danh sách giọng…</p>;
  if (voices.length === 0) return <p className="subtitle">Chưa kết nối server giọng nói — chạy <code>npm run tts:vps</code> (hoặc <code>npm run tts</code>) để chọn giọng.</p>;
  const label = MASCOT_NAMES[mascot];
  const cur = settings.voices?.[mascot] ?? DEFAULT_VOICES[mascot];
  const curOption = COMPANION_VOICES.find((v) => v.name === cur) ?? COMPANION_VOICES[0];
  const find = (gender: Gender, region: Region) => COMPANION_VOICES.find((v) => v.gender === gender && v.region === region && voices.includes(v.name));
  const pick = (v: VoiceOption) => updateSettings({ voices: { ...settings.voices, [mascot]: v.name } });
  return (
    <div style={{ display: 'grid', gap: 10, justifyItems: 'center' }}>
      <strong style={{ fontSize: 20 }}>Chọn giọng của {label}</strong>
      <div style={rowStyle} role="radiogroup" aria-label={`Giọng của ${label}: nam hay nữ`}>
        {GENDERS.map((g) => {
          const target = find(g, curOption.region) ?? COMPANION_VOICES.find((v) => v.gender === g && voices.includes(v.name));
          return (
            <button key={g} type="button" role="radio" aria-checked={curOption.gender === g} disabled={!target} className="btn chip sky" style={chipStyle(curOption.gender === g)} onClick={() => target && pick(target)}>
              Giọng {g.toLowerCase()}
            </button>
          );
        })}
      </div>
      <div style={rowStyle} role="radiogroup" aria-label={`Giọng của ${label}: vùng miền`}>
        {REGIONS.map((r) => {
          const target = find(curOption.gender, r);
          return (
            <button key={r} type="button" role="radio" aria-checked={curOption.region === r} disabled={!target} className="btn chip lilac" style={chipStyle(curOption.region === r)} onClick={() => target && pick(target)}>
              Miền {r}
            </button>
          );
        })}
      </div>
      <button type="button" className="btn chip sun" onClick={() => speak(fill(SPEECH.onboarding.voicePreview, { name: 'bé' }), { voice: cur })}>🔊 Nghe thử giọng</button>
    </div>
  );
}

/** Voice chooser for reading stories and đồng dao aloud. */
export function NarratorVoiceSelect() {
  const { settings, updateSettings } = useProfileStore();
  const voices = useServerVoices();
  if (voices === null) return <p className="subtitle">Đang tải danh sách giọng…</p>;
  if (voices.length === 0) return <p className="subtitle">Chưa kết nối server giọng nói — chạy <code>npm run tts:vps</code> (hoặc <code>npm run tts</code>) để chọn giọng.</p>;
  const cur = settings.narratorVoice ?? DEFAULT_NARRATOR;
  return (
    <div style={rowStyle}>
      <strong style={{ fontSize: 20 }}>Giọng đọc truyện và đồng dao</strong>
      <GroupedSelect label="Giọng đọc truyện và đồng dao" value={cur} options={NARRATOR_VOICES} available={voices} onPick={(v) => updateSettings({ narratorVoice: v })} />
      <button type="button" className="btn ghost" style={{ minHeight: 48, fontSize: 18 }} onClick={() => speak('Dung dăng dung dẻ, dắt trẻ đi chơi. Đến cửa nhà trời, lạy cậu lạy mợ.', { voice: cur })}>🔊 Nghe thử giọng</button>
    </div>
  );
}
