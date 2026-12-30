import {useState} from 'react';
import {Download, Plus, Trash2, MessageSquare} from 'lucide-react';
import type {ActivityItem, CompanionState} from '../types';

interface MemoryPanelProps {
  state: CompanionState;
  onAddActivity: (title: string, note: string) => void;
  onAskAboutScreens: () => void;
  onExport: () => void;
  onClearMemory: () => void;
}

export function MemoryPanel({
  state,
  onAddActivity,
  onAskAboutScreens,
  onExport,
  onClearMemory,
}: MemoryPanelProps) {
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddActivity(title.trim(), note.trim());
    setTitle('');
    setNote('');
  };

  return (
    <div className="space-y-7">
      <div className="space-y-1.5">
        <h2 className="text-xl sm:text-2xl font-bold text-[#0D2532]">
          Smiley&apos;s memory
        </h2>
        <p className="text-sm text-[#496A79]">
          Saved privately to your account. Watch movies, play games, or share screens to shape Smiley&apos;s personality.
        </p>
      </div>

      {/* Personality quirks */}
      <section className="space-y-3">
        <h3 className="text-sm font-bold text-[#0D2532]">
          Personality &amp; favorites ({state.personalityTraits.length})
        </h3>
        <ul className="space-y-2">
          {state.personalityTraits.map((trait, idx) => (
            <li
              key={`${trait}-${idx}`}
              className="text-sm text-[#244656] pb-2 border-b border-[#E5EFF4] last:border-b-0"
            >
              {trait}
            </li>
          ))}
        </ul>
      </section>

      {/* Log a shared activity */}
      <section className="space-y-3">
        <h3 className="text-sm font-bold text-[#0D2532]">
          Activities together ({state.activities.length})
        </h3>
        <form onSubmit={handleAdd} className="space-y-2">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Watched a funny movie night"
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-white border border-[#D4E4EE] text-sm focus:outline-none focus:border-[#0092AD]"
            />
            <button
              type="submit"
              disabled={!title.trim()}
              className="min-h-[44px] px-4 rounded-xl bg-[#0092AD] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#00778E] disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Log activity</span>
            </button>
          </div>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note (e.g., Smiley rated the popcorn 11/10)"
            className="w-full min-h-[40px] px-3.5 rounded-xl bg-white border border-[#DCE8F0] text-xs focus:outline-none focus:border-[#0092AD]"
          />
        </form>

        {state.activities.length === 0 ? (
          <p className="text-sm text-[#607E8D]">
            No activities logged yet. Add one above or just tell Smiley what you&apos;re doing in chat!
          </p>
        ) : (
          <ul className="space-y-2.5 pt-1">
            {state.activities
              .slice()
              .reverse()
              .map((act: ActivityItem) => (
                <li
                  key={act.id}
                  className="pb-2.5 border-b border-[#E5EFF4] last:border-b-0"
                >
                  <p className="text-sm font-semibold text-[#0D2532]">{act.title}</p>
                  <p className="text-xs text-[#607E8D] mt-0.5 tabular-nums">
                    {act.timestamp}
                    {act.note ? ` · ${act.note}` : ''}
                  </p>
                </li>
              ))}
          </ul>
        )}
      </section>

      {/* Screen observation log */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#0D2532]">
            Screen observations ({state.observations.length})
          </h3>
          {state.observations.length > 0 && (
            <button
              type="button"
              onClick={onAskAboutScreens}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#00859E] hover:underline cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Quiz Smiley</span>
            </button>
          )}
        </div>

        {state.observations.length === 0 ? (
          <p className="text-sm text-[#607E8D]">
            Nothing observed yet. Share your screen, camera, or a screenshot to save real memories.
          </p>
        ) : (
          <ul className="space-y-3">
            {state.observations
              .slice()
              .reverse()
              .map((obs) => (
                <li
                  key={obs.id}
                  className="flex items-start gap-3 pb-3 border-b border-[#E5EFF4] last:border-b-0"
                >
                  {obs.thumbnail && (
                    <img
                      src={obs.thumbnail}
                      alt="Saved screen observation"
                      referrerPolicy="no-referrer"
                      className="w-20 h-12 rounded-lg object-cover shrink-0 bg-[#E5EFF4]"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-[#0D2532] font-medium">{obs.summary}</p>
                    <p className="text-xs text-[#607E8D] mt-0.5 tabular-nums">
                      {obs.timestamp} · via {obs.source}
                    </p>
                  </div>
                </li>
              ))}
          </ul>
        )}
      </section>

      {/* Memory facts */}
      {state.memoryFacts.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="text-sm font-bold text-[#0D2532]">
            Things Smiley remembers about you ({state.memoryFacts.length})
          </h3>
          <ul className="space-y-1.5">
            {state.memoryFacts.map((fact, idx) => (
              <li
                key={`${fact}-${idx}`}
                className="text-sm text-[#244656] pb-1.5 border-b border-[#E5EFF4] last:border-b-0"
              >
                {fact}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Export / clear */}
      <div className="pt-4 border-t border-[#DCE8F0] flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onExport}
          className="min-h-[44px] px-4 rounded-xl bg-white border border-[#CFE0EA] text-sm font-semibold text-[#0D2532] inline-flex items-center gap-2 hover:border-[#0092AD] cursor-pointer"
        >
          <Download className="w-4 h-4 text-[#0092AD]" />
          <span>Export JSON</span>
        </button>

        {!confirmClear ? (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="min-h-[44px] px-4 rounded-xl text-sm font-semibold text-[#A12C2C] hover:bg-[#FDECEC] inline-flex items-center gap-2 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Reset memory</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setConfirmClear(false);
                onClearMemory();
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[#DC2626] text-white text-sm font-semibold cursor-pointer"
            >
              Confirm reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="min-h-[44px] px-3 rounded-xl text-sm font-medium text-[#496A79] hover:bg-[#E7F0F5] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
