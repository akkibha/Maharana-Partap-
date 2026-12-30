import React, { useEffect, useState } from 'react';
import { Send, CheckCircle2, MessageSquare } from 'lucide-react';
import {
  addDoc,
  collection,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { safeTimeLabel, type ChatMessage, type ChatThread } from '../lib/types';

export function AdminInboxTab() {
  const { user, authReady } = useAuth();
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!authReady || !user) return;
    const q = query(collection(db, 'chats'), orderBy('updatedAt', 'desc'), limit(50));
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ChatThread, 'id'>),
        }));
        setThreads(rows);
        if (!selectedId && rows.length > 0) {
          setSelectedId(rows[0].id);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'chats'),
    );
    return unsubscribe;
  }, [authReady, user, selectedId]);

  useEffect(() => {
    if (!authReady || !user || !selectedId) {
      setMessages([]);
      return;
    }
    const q = query(
      collection(db, 'chats', selectedId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100),
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        setMessages(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ChatMessage, 'id'>),
          })),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `chats/${selectedId}/messages`),
    );
    return unsubscribe;
  }, [authReady, user, selectedId]);

  const activeThread = threads.find((t) => t.id === selectedId) || null;

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeThread || !reply.trim() || sending) return;
    const text = reply.trim().slice(0, 1000);
    setSending(true);
    try {
      await addDoc(collection(db, 'chats', activeThread.id, 'messages'), {
        senderId: user.uid,
        senderName: 'Mohit Rajawat Desk',
        senderRole: 'admin',
        text,
        createdAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'chats', activeThread.id), {
        lastMessage: text.slice(0, 300),
        unreadByAdmin: 0,
        unreadByUser: increment(1),
        updatedAt: serverTimestamp(),
      });
      setReply('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `chats/${activeThread.id}`);
    } finally {
      setSending(false);
    }
  };

  const handleToggleResolved = async (thread: ChatThread) => {
    try {
      await updateDoc(doc(db, 'chats', thread.id), {
        status: thread.status === 'open' ? 'resolved' : 'open',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `chats/${thread.id}`);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Live Support Inbox</h2>
        <p className="text-sm text-slate-600">Reply to buyers and sellers in real time.</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[480px]">
        {/* Thread list */}
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
          {threads.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              <MessageSquare className="w-6 h-6 mx-auto mb-2 text-slate-400" />
              No live chats yet.
            </div>
          ) : (
            threads.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedId(t.id)}
                className={`w-full text-left p-4 transition-colors cursor-pointer ${
                  t.id === selectedId ? 'bg-slate-50' : 'hover:bg-slate-50/50'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900 truncate">{t.userName}</p>
                  <span className="text-[11px] text-slate-500 shrink-0 capitalize">{t.participantRole}</span>
                </div>
                <p className="text-xs text-slate-600 truncate mt-1">{t.lastMessage || 'New inquiry'}</p>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400">
                  <span className="capitalize">{t.status}</span>
                  {t.unreadByAdmin > 0 && (
                    <span className="text-[#d9531e] font-semibold tabular-nums">{t.unreadByAdmin} new</span>
                  )}
                </div>
              </button>
            ))
          )}
        </div>

        {/* Conversation pane */}
        <div className="lg:col-span-8 flex flex-col max-h-[480px]">
          {activeThread ? (
            <>
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">{activeThread.userName}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {activeThread.userEmail} · {activeThread.participantRole}
                    {activeThread.carTitle ? ` · ${activeThread.carTitle}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleResolved(activeThread)}
                  className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {activeThread.status === 'open' ? 'Mark Resolved' : 'Reopen'}
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50/40">
                {messages.map((m) => {
                  const isDesk = m.senderRole === 'admin';
                  return (
                    <div key={m.id} className={`flex flex-col ${isDesk ? 'items-end' : 'items-start'}`}>
                      <div
                        className={`max-w-[78%] px-3.5 py-2 rounded-2xl text-sm ${
                          isDesk
                            ? 'bg-slate-900 text-white rounded-br-sm'
                            : 'bg-white border border-slate-200 text-slate-900 rounded-bl-sm'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{m.text}</p>
                      </div>
                      <span className="text-[10px] text-slate-400 mt-1 px-1 tabular-nums">
                        {m.senderName} · {safeTimeLabel(m.createdAt)}
                      </span>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={(e) => void handleReply(e)} className="p-3.5 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0">
                <input
                  type="text"
                  maxLength={1000}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder="Send a reply as Rajwat Desk..."
                  className="flex-1 px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#d9531e]"
                />
                <button
                  type="submit"
                  disabled={!reply.trim() || sending}
                  className="px-4 py-2 rounded-lg bg-[#d9531e] hover:bg-[#be4416] disabled:opacity-40 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Reply
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-500">
              Select a conversation to respond.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
