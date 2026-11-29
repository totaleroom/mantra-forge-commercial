'use client';

import { cn, formatRelativeTime } from '@/lib/utils';

type Message = {
  id: string;
  direction: string;
  senderType: string;
  body: string;
  status: string;
  createdAt: string;
};

export function MessageBubble({ message }: { message: Message }) {
  const isOutbound = message.direction === 'outbound';
  const isHuman = message.senderType === 'human';
  const isAi = message.senderType === 'ai';

  return (
    <div className={cn('flex', isOutbound ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[85%] md:max-w-[75%] rounded-2xl px-3 py-2 text-sm',
          isOutbound
            ? isHuman
              ? 'forge-chat-outbound rounded-br-md'
              : isAi
                ? 'forge-chat-ai rounded-br-md'
                : 'forge-chat-outbound rounded-br-md'
            : 'forge-chat-inbound rounded-bl-md'
        )}
      >
        {isOutbound && (
          <p className="text-[10px] uppercase tracking-wide opacity-70 mb-1 font-[family-name:var(--font-mono)]">
            {isHuman ? 'Anda' : isAi ? 'AI' : 'Bot'}
          </p>
        )}
        <p className="whitespace-pre-wrap break-words">{message.body}</p>
        <p className="text-[10px] opacity-60 mt-1 text-right">
          {formatRelativeTime(message.createdAt)}
          {message.status === 'failed' && ' · gagal'}
        </p>
      </div>
    </div>
  );
}
