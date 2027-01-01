import {useEffect, useRef} from 'react';
import {Volume2} from 'lucide-react';
import type {ChatMessage} from '../types';

interface ChatFeedProps {
  messages: ChatMessage[];
  isThinking: boolean;
  onReplay: (msg: ChatMessage) => void;
  buddyName?: string;
  username?: string;
}

export function ChatFeed({
  messages,
  isThinking,
  onReplay,
  buddyName = 'Smiley',
  username,
}: ChatFeedProps) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({behavior: 'smooth', block: 'end'});
  }, [messages.length, isThinking]);

  return (
    <div className="space-y-4 pb-2">
      {messages.map((msg) => {
        const isUser = msg.role === 'user';
        const tags: string[] = [];
        if (msg.didDisagree) tags.push('Disagreed');
        if (msg.didObviousLie) tags.push('Obvious lie');
        if (msg.source === 'screen') tags.push('Saw screen');
        if (msg.source === 'camera') tags.push('Saw camera');
        if (msg.source === 'upload') tags.push('Saw photo');
        if (msg.source === 'voice') tags.push('Voice');

        return (
          <div
            key={msg.id}
            className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm sm:text-[15px] leading-relaxed ${
                isUser
                  ? 'bg-[#0D2532] text-white rounded-br-md'
                  : 'bg-white text-[#0D2532] border border-[#DDEAF2] rounded-bl-md'
              }`}
            >
              {msg.imagePreview && (
                <img
                  src={msg.imagePreview}
                  alt="Shared with Smiley"
                  referrerPolicy="no-referrer"
                  className="mb-2.5 w-full max-w-[260px] rounded-xl object-cover max-h-44"
                />
              )}
              <p className="whitespace-pre-wrap break-words">{msg.text}</p>
            </div>

            <div className="mt-1.5 px-1 flex items-center gap-2 text-xs text-[#607E8D] tabular-nums">
              <span className="font-bold text-[#3C5C6C]">
                {isUser
                  ? username
                    ? `${buddyName} / ${username}`
                    : buddyName
                  : buddyName}
              </span>
              <span aria-hidden="true">·</span>
              <span>{msg.timestamp}</span>
              {tags.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#007D95]">{tags.join(' · ')}</span>
                </>
              )}
              {!isUser && (
                <button
                  type="button"
                  onClick={() => onReplay(msg)}
                  aria-label={`Replay ${buddyName} voice`}
                  className="ml-1 inline-flex items-center gap-1 text-[#00859E] hover:text-[#005E70] font-medium cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Play</span>
                </button>
              )}
            </div>
          </div>
        );
      })}

      {isThinking && (
        <div className="flex items-start">
          <div className="rounded-2xl rounded-bl-md bg-white border border-[#DDEAF2] px-4 py-3 text-sm text-[#4F7080]">
            {buddyName} is thinking up something goofy...
          </div>
        </div>
      )}

      <div ref={endRef} />
    </div>
  );
}
