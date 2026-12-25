import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send, Smile, X } from 'lucide-react';
import { QUICK_CHAT_EMOJIS } from '../lib/constants';
import { soundEngine } from '../lib/sound';
import {
  emitOnlineChat,
  emitOnlineEmoji,
  getMpSocket,
  getMultiplayerClientId,
  type MpChatPayload,
  type MpEmojiPayload,
} from '../lib/multiplayer';

export interface InMatchChatMessage {
  id: string;
  sender: string;
  text: string;
  time: string;
  isMine: boolean;
}

const QUICK_PHRASES = [
  'Nice move!',
  'Good luck!',
  'Wait bro!',
  'OP roll! 🔥',
  'Rematch?',
  'Haha 😂',
];

interface QuickChatProps {
  onSendEmoji: (emoji: string) => void;
  disabled?: boolean;
  placement?: 'top' | 'bottom';
  compact?: boolean;
  senderName?: string;
  roomCode?: string;
  onlineSync?: boolean;
  seatIndex?: number;
}

function formatNowTime(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function QuickChat({
  onSendEmoji,
  disabled,
  placement = 'bottom',
  compact = false,
  senderName = 'You',
  roomCode = 'local_match',
  onlineSync = false,
  seatIndex = 0,
}: QuickChatProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'chat' | 'emoji'>('chat');
  const [draft, setDraft] = useState('');
  const [unread, setUnread] = useState(0);
  const [toastMsg, setToastMsg] = useState<InMatchChatMessage | null>(null);
  const [messages, setMessages] = useState<InMatchChatMessage[]>([]);

  const channelRef = useRef<BroadcastChannel | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const openRef = useRef(open);
  openRef.current = open;
  const onSendEmojiRef = useRef(onSendEmoji);
  onSendEmojiRef.current = onSendEmoji;

  const showToastPreview = (msg: InMatchChatMessage) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 3200);
  };

  // Real-time Socket.IO sync when inside an online multiplayer room
  useEffect(() => {
    if (!onlineSync || !roomCode) return;
    const socket = getMpSocket();
    const myId = getMultiplayerClientId();

    const handleChat = (payload: MpChatPayload) => {
      if (!payload?.id || seenIdsRef.current.has(payload.id)) return;
      seenIdsRef.current.add(payload.id);
      const isMine = payload.senderClientId === myId;
      const incoming: InMatchChatMessage = {
        id: payload.id,
        sender: payload.senderName || 'Friend',
        text: payload.text,
        time: payload.time || formatNowTime(),
        isMine,
      };
      setMessages((prev) => [...prev.slice(-60), incoming]);
      soundEngine.chatPing();
      if (!isMine && !openRef.current) {
        setUnread((u) => u + 1);
        showToastPreview(incoming);
      }
    };

    const handleEmoji = (payload: MpEmojiPayload) => {
      if (!payload?.emoji || payload.clientId === myId) return;
      soundEngine.emojiPop();
      onSendEmojiRef.current(payload.emoji);
    };

    socket.on('chat:message', handleChat);
    socket.on('emoji:burst', handleEmoji);
    return () => {
      socket.off('chat:message', handleChat);
      socket.off('emoji:burst', handleEmoji);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [onlineSync, roomCode]);

  // Fallback BroadcastChannel sync across local tabs/windows
  useEffect(() => {
    if (onlineSync) return;
    if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;
    const safeRoom = (roomCode || 'local_match').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'local_match';
    const ch = new BroadcastChannel(`jl_match_chat_${safeRoom}`);
    channelRef.current = ch;

    ch.onmessage = (event) => {
      const data = event.data as { type?: string; id?: string; sender?: string; text?: string; emoji?: string; time?: string };
      if (!data) return;
      if (data.type === 'emoji' && data.emoji) {
        soundEngine.emojiPop();
        onSendEmojiRef.current(data.emoji);
        return;
      }
      if (data.type === 'msg' && data.text && data.id) {
        if (seenIdsRef.current.has(data.id)) return;
        seenIdsRef.current.add(data.id);
        const incoming: InMatchChatMessage = {
          id: data.id,
          sender: data.sender || 'Friend',
          text: data.text,
          time: data.time || formatNowTime(),
          isMine: false,
        };
        setMessages((prev) => [...prev.slice(-60), incoming]);
        soundEngine.chatPing();
        if (!openRef.current) {
          setUnread((u) => u + 1);
          showToastPreview(incoming);
        }
      }
    };

    return () => {
      ch.close();
      channelRef.current = null;
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [onlineSync, roomCode]);

  useEffect(() => {
    if (open) {
      setUnread(0);
      setToastMsg(null);
      window.setTimeout(() => {
        listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 30);
    }
  }, [open, messages.length, tab]);

  const sendTextMessage = (rawText: string) => {
    const clean = rawText.trim().slice(0, 120);
    if (!clean) return;
    setDraft('');
    if (onlineSync) {
      emitOnlineChat(roomCode, senderName || 'You', clean);
      return;
    }
    const msg: InMatchChatMessage = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sender: senderName || 'You',
      text: clean,
      time: formatNowTime(),
      isMine: true,
    };
    seenIdsRef.current.add(msg.id);
    setMessages((prev) => [...prev.slice(-60), msg]);
    soundEngine.chatPing();
    channelRef.current?.postMessage({
      type: 'msg',
      id: msg.id,
      sender: msg.sender,
      text: msg.text,
      time: msg.time,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendTextMessage(draft);
  };

  const handlePickEmoji = (emoji: string) => {
    soundEngine.emojiPop();
    onSendEmoji(emoji);
    if (onlineSync) {
      emitOnlineEmoji(roomCode, seatIndex, emoji);
    } else {
      channelRef.current?.postMessage({ type: 'emoji', emoji });
    }
    setOpen(false);
  };

  return (
    <div className="relative">
      {/* Live floating toast preview when a friend sends a message while chat is closed */}
      {toastMsg && !open && (
        <button
          type="button"
          onClick={() => {
            setTab('chat');
            setOpen(true);
          }}
          className="absolute top-12 right-0 z-40 max-w-[230px] text-left rounded-2xl bg-[#13121a]/95 border border-amber-400/55 px-3 py-2 shadow-xl animate-page-enter cursor-pointer"
        >
          <p className="text-[10px] font-bold text-amber-300 truncate">{toastMsg.sender}</p>
          <p className="text-xs text-white truncate">{toastMsg.text}</p>
        </button>
      )}

      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={`relative btn-3d-blue ${compact ? 'w-10 h-10 rounded-xl' : 'w-11 h-11 rounded-2xl'} inline-flex items-center justify-center cursor-pointer`}
        aria-label="Friend Chat and Emojis"
        title="Chat with Friends"
      >
        {open ? <X className="w-4 h-4" /> : <MessageCircle className="w-4 h-4" />}
        {!open && unread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white font-mono text-[10px] font-bold flex items-center justify-center border border-black">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          className={`absolute ${
            placement === 'bottom' ? 'top-12 right-0' : 'bottom-14 left-0'
          } z-50 w-[290px] sm:w-[320px] rounded-2xl bg-gradient-to-b from-[#17151f] to-[#08080c] border border-amber-400/55 shadow-[0_18px_42px_rgba(0,0,0,0.82),0_0_24px_rgba(245,184,46,0.22)] animate-page-enter overflow-hidden`}
          role="dialog"
          aria-label="In-Match Friend Chat"
        >
          {/* Header + Tabs */}
          <div className="px-3.5 py-2.5 border-b border-amber-400/20 flex items-center justify-between gap-2">
            <div className="inline-flex p-0.5 rounded-lg bg-black/50 border border-white/10">
              <button
                type="button"
                onClick={() => setTab('chat')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                  tab === 'chat' ? 'bg-amber-400 text-black' : 'text-slate-300 hover:text-white'
                }`}
              >
                <MessageCircle className="w-3 h-3" />
                Chat
              </button>
              <button
                type="button"
                onClick={() => setTab('emoji')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                  tab === 'emoji' ? 'bg-amber-400 text-black' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Smile className="w-3 h-3" />
                Emoji
              </button>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-slate-300 hover:text-amber-200 p-1 cursor-pointer"
              aria-label="Close chat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {tab === 'emoji' ? (
            <div className="p-3.5 grid grid-cols-6 gap-1.5">
              {QUICK_CHAT_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handlePickEmoji(emoji)}
                  className="h-9 w-9 rounded-lg hover:bg-amber-400/15 active:scale-90 transition-transform text-xl flex items-center justify-center cursor-pointer"
                  aria-label={`React with ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-col">
              {/* Message Feed */}
              <div className="h-44 overflow-y-auto p-3 space-y-2">
                {messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center px-3">
                    <MessageCircle className="w-6 h-6 text-amber-400/50 mb-1.5" />
                    <p className="text-xs text-slate-300 font-medium">Start chatting while you play!</p>
                    <p className="text-[10.5px] text-slate-500 mt-0.5">
                      Room: <span className="font-mono text-amber-300/80">{roomCode}</span>
                    </p>
                  </div>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex flex-col ${m.isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-3 py-1.5 text-xs break-words ${
                          m.isMine
                            ? 'bg-amber-400 text-black font-medium rounded-br-sm'
                            : 'bg-white/10 text-slate-100 rounded-bl-sm'
                        }`}
                      >
                        {!m.isMine && (
                          <p className="text-[9.5px] font-bold text-emerald-300 mb-0.5">{m.sender}</p>
                        )}
                        <p>{m.text}</p>
                      </div>
                      <span className="text-[9px] text-slate-500 font-mono mt-0.5 px-1">{m.time}</span>
                    </div>
                  ))
                )}
                <div ref={listEndRef} />
              </div>

              {/* Quick Tap Replies */}
              <div className="px-2.5 pb-2 flex gap-1.5 overflow-x-auto no-scrollbar">
                {QUICK_PHRASES.map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => sendTextMessage(phrase)}
                    className="shrink-0 px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-amber-400/20 border border-white/10 text-[10.5px] text-amber-100 whitespace-nowrap cursor-pointer"
                  >
                    {phrase}
                  </button>
                ))}
              </div>

              {/* Input Row */}
              <form
                onSubmit={handleSubmit}
                className="p-2.5 border-t border-white/10 flex items-center gap-2 bg-black/30"
              >
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={120}
                  placeholder="Type a message..."
                  className="flex-1 min-w-0 bg-[#0c0b10] border border-amber-400/25 focus:border-amber-400 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 outline-none"
                />
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  aria-label="Send message"
                  className="btn-3d-gold w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
