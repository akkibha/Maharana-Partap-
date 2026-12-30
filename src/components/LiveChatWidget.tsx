import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import {
  addDoc,
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  doc,
  where,
  increment,
} from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { safeTimeLabel, type CarListing, type ChatMessage, type ChatThread } from '../lib/types';

interface LiveChatWidgetProps {
  open: boolean;
  onToggle: (next: boolean) => void;
  contextCar: CarListing | null;
  onClearContext: () => void;
}

export function LiveChatWidget({ open, onToggle, contextCar, onClearContext }: LiveChatWidgetProps) {
  const { user, authReady, signInWithGoogle } = useAuth();
  const [role, setRole] = useState<'buyer' | 'seller'>('buyer');
  const [thread, setThread] = useState<ChatThread | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingThread, setLoadingThread] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const uid = user?.uid;

  // Load user's active thread when drawer opens
  useEffect(() => {
    if (!open || !authReady || !uid) return;
    setLoadingThread(true);
    const q = query(
      collection(db, 'chats'),
      where('userId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(1),
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        if (!snap.empty) {
          const d = snap.docs[0];
          setThread({ id: d.id, ...(d.data() as Omit<ChatThread, 'id'>) });
        } else {
          setThread(null);
        }
        setLoadingThread(false);
      },
      (err) => {
        setLoadingThread(false);
        handleFirestoreError(err, OperationType.LIST, 'chats');
      },
    );
    return unsubscribe;
  }, [open, authReady, uid]);

  // Listen to messages inside active thread
  const threadId = thread?.id;
  useEffect(() => {
    if (!open || !authReady || !uid || !threadId) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, 'chats', threadId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(80),
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ChatMessage, 'id'>),
        }));
        setMessages(rows);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, `chats/${threadId}/messages`);
      },
    );
    return unsubscribe;
  }, [open, authReady, uid, threadId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, open]);

  // Prefill helpful context prompt if user opened chat from a car detail modal
  useEffect(() => {
    if (open && contextCar && !draft) {
      setRole('buyer');
      setDraft(`Hi Rajwat desk, I have a question about the ${contextCar.title} (${contextCar.regNumber}).`);
    }
  }, [open, contextCar, draft]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !draft.trim() || sending) return;
    const text = draft.trim().slice(0, 1000);
    setSending(true);
    try {
      let activeChatId = thread?.id;
      if (!activeChatId) {
        const chatRef = await addDoc(collection(db, 'chats'), {
          userId: user.uid,
          userName: (user.displayName || user.email?.split('@')[0] || 'Customer').slice(0, 100),
          userEmail: (user.email || '').slice(0, 160),
          userPhoto: (user.photoURL || '').slice(0, 500),
          participantRole: role,
          carId: contextCar?.id || '',
          carTitle: contextCar?.title?.slice(0, 120) || '',
          lastMessage: text.slice(0, 300),
          status: 'open',
          unreadByAdmin: 1,
          unreadByUser: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        activeChatId = chatRef.id;
      } else {
        await updateDoc(doc(db, 'chats', activeChatId), {
          lastMessage: text.slice(0, 300),
          unreadByAdmin: increment(1),
          unreadByUser: 0,
          updatedAt: serverTimestamp(),
        });
      }

      await addDoc(collection(db, 'chats', activeChatId, 'messages'), {
        senderId: user.uid,
        senderName: (user.displayName || user.email?.split('@')[0] || 'Customer').slice(0, 100),
        senderRole: 'user',
        text,
        createdAt: serverTimestamp(),
      });

      setDraft('');
      if (contextCar) onClearContext();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'chats');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {!open ? (
        <button
          type="button"
          onClick={() => onToggle(true)}
          className="h-11 px-4 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold shadow-lg flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <MessageSquare className="w-4 h-4 text-[#d9531e]" />
          <span>Live Support</span>
        </button>
      ) : (
        <div className="w-[340px] sm:w-[370px] h-[490px] max-h-[82vh] bg-white border border-slate-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-3.5 bg-slate-900 text-white flex items-center justify-between shrink-0">
            <div>
              <p className="text-sm font-bold leading-tight">Rajwat Live Support</p>
              <p className="text-xs text-slate-300 mt-0.5">Buyer & Seller Desk · Mohit Rajawat</p>
            </div>
            <button
              type="button"
              onClick={() => onToggle(false)}
              aria-label="Close live support chat"
              className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {!user ? (
            <div className="flex-1 p-6 flex flex-col items-center justify-center text-center gap-4">
              <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">Start a live conversation</h3>
                <p className="text-sm text-slate-600 mt-1">
                  Sign in with Google so our Noida desk can reply directly and save your chat history.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="px-5 py-2.5 rounded-lg bg-[#d9531e] hover:bg-[#be4416] text-white text-sm font-semibold cursor-pointer"
              >
                Sign In with Google
              </button>
            </div>
          ) : (
            <>
              {!thread && (
                <div className="px-4 pt-3 pb-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
                  <span className="text-xs font-medium text-slate-600">I am reaching out as a:</span>
                  <div className="flex items-center gap-1 p-0.5 bg-slate-200 rounded-md">
                    <button
                      type="button"
                      onClick={() => setRole('buyer')}
                      className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                        role === 'buyer' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      Buyer
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole('seller')}
                      className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                        role === 'seller' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      Seller
                    </button>
                  </div>
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50">
                {loadingThread && (
                  <p className="text-xs text-slate-500 text-center py-4">Loading conversation...</p>
                )}

                {!loadingThread && messages.length === 0 && (
                  <div className="text-sm text-slate-600 bg-white border border-slate-200 rounded-xl p-4">
                    <p className="font-semibold text-slate-900">Welcome to Rajwat Desk</p>
                    <p className="mt-1 text-xs leading-relaxed">
                      Ask about car availability, inspection reports, gatecodes, or financing. Our team responds right here in real time.
                    </p>
                  </div>
                )}

                {messages.map((msg) => {
                  const mine = msg.senderRole === 'user';
                  return (
                    <div key={msg.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                      <div
                        className={`max-w-[82%] px-3.5 py-2 rounded-2xl text-sm leading-relaxed ${
                          mine
                            ? 'bg-slate-900 text-white rounded-br-sm'
                            : 'bg-white border border-slate-200 text-slate-900 rounded-bl-sm'
                        }`}
                      >
                        {!mine && (
                          <p className="text-[11px] font-semibold text-[#d9531e] mb-0.5">
                            {msg.senderName} · Rajwat Desk
                          </p>
                        )}
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                      </div>
                      <span className="text-[10px] text-slate-400 mt-1 px-1 tabular-nums">
                        {safeTimeLabel(msg.createdAt)}
                      </span>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              <form onSubmit={(e) => void handleSend(e)} className="p-3 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0">
                <input
                  type="text"
                  maxLength={1000}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Write your message..."
                  className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  aria-label="Send message"
                  className="p-2.5 rounded-lg bg-[#d9531e] hover:bg-[#be4416] disabled:opacity-40 text-white cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}
