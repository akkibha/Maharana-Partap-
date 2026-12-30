import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type { GameSaveData } from './types';

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  photoURL: string;
  totalScore: number;
  highestLevel: number;
  totalStars: number;
  chauparWins: number;
  totalMohurs: number;
}

export interface ChauparRoomDoc {
  code: string;
  hostUid: string;
  hostName: string;
  guestUid: string;
  guestName: string;
  status: 'waiting' | 'playing' | 'finished';
  turn: 'host' | 'guest';
  phase: 'ROLL' | 'MOVE';
  hostPawns: number[];
  guestPawns: number[];
  shells: boolean[];
  lastRoll: number;
  lastMessage: string;
  winnerUid: string;
  winnerName: string;
  moveCount: number;
}

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_ALPHABET[Math.floor(Math.random() * ROOM_ALPHABET.length)];
  }
  return code;
}

export async function syncCloudSaveAndLeaderboard(
  uid: string,
  displayName: string,
  photoURL: string,
  save: GameSaveData,
): Promise<void> {
  const safeName = (displayName || 'Mewar Warrior').trim().slice(0, 60);
  const safePhoto = (photoURL || '').slice(0, 500);
  const totalStars = Object.values(save.levelStars).reduce((s, n) => s + (Number(n) || 0), 0);

  const saveRef = doc(db, 'game_saves', uid);
  try {
    await setDoc(saveRef, {
      uid,
      highestUnlocked: Math.min(260, Math.max(1, Math.round(save.highestUnlocked))),
      totalMohurs: Math.min(50000000, Math.max(0, Math.round(save.totalMohurs))),
      totalScore: Math.min(50000000, Math.max(0, Math.round(save.totalScore))),
      chauparWins: Math.min(100000, Math.max(0, Math.round(save.chauparWins))),
      chauparMatches: Math.min(100000, Math.max(0, Math.round(save.chauparMatches))),
      upgrades: {
        talwar: Math.min(10, Math.max(1, Math.round(save.upgrades.talwar))),
        bhala: Math.min(10, Math.max(1, Math.round(save.upgrades.bhala))),
        katar: Math.min(10, Math.max(1, Math.round(save.upgrades.katar))),
        dhal: Math.min(10, Math.max(1, Math.round(save.upgrades.dhal))),
        chetak: Math.min(10, Math.max(1, Math.round(save.upgrades.chetak))),
      },
      levelStars: Object.fromEntries(
        Object.entries(save.levelStars)
          .slice(0, 260)
          .map(([k, v]) => [k, Math.min(3, Math.max(1, Math.round(Number(v) || 1)))]),
      ),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `game_saves/${uid}`);
  }

  const lbRef = doc(db, 'game_leaderboard', uid);
  try {
    await setDoc(lbRef, {
      uid,
      displayName: safeName,
      photoURL: safePhoto,
      totalScore: Math.min(50000000, Math.max(0, Math.round(save.totalScore))),
      highestLevel: Math.min(260, Math.max(1, Math.round(save.highestUnlocked))),
      totalStars: Math.min(780, Math.max(0, Math.round(totalStars))),
      chauparWins: Math.min(100000, Math.max(0, Math.round(save.chauparWins))),
      totalMohurs: Math.min(50000000, Math.max(0, Math.round(save.totalMohurs))),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `game_leaderboard/${uid}`);
  }
}

export async function fetchCloudSave(uid: string): Promise<Partial<GameSaveData> | null> {
  const path = `game_saves/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'game_saves', uid));
    if (!snap.exists()) return null;
    return snap.data() as Partial<GameSaveData>;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  try {
    const q = query(collection(db, 'game_leaderboard'), orderBy('totalScore', 'desc'), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LeaderboardEntry);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'game_leaderboard');
  }
}

export function subscribeWaitingRooms(
  onUpdate: (rooms: ChauparRoomDoc[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'chaupar_rooms'),
    where('status', '==', 'waiting'),
    limit(20),
  );
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => d.data() as ChauparRoomDoc));
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.LIST, 'chaupar_rooms');
    },
  );
}

export function subscribeRoom(
  code: string,
  onUpdate: (room: ChauparRoomDoc | null) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const roomRef = doc(db, 'chaupar_rooms', code);
  return onSnapshot(
    roomRef,
    (snap) => {
      onUpdate(snap.exists() ? (snap.data() as ChauparRoomDoc) : null);
    },
    (err) => {
      if (onError) onError(err);
      else handleFirestoreError(err, OperationType.GET, `chaupar_rooms/${code}`);
    },
  );
}

export async function createOnlineRoom(hostUid: string, hostName: string): Promise<string> {
  const code = generateRoomCode();
  const safeName = (hostName || 'Mewar Warrior').trim().slice(0, 60);
  const path = `chaupar_rooms/${code}`;
  try {
    await setDoc(doc(db, 'chaupar_rooms', code), {
      code,
      hostUid,
      hostName: safeName,
      guestUid: '',
      guestName: '',
      status: 'waiting',
      turn: 'host',
      phase: 'ROLL',
      hostPawns: [0, 0, 0, 0],
      guestPawns: [0, 0, 0, 0],
      shells: [true, false, true, false, true, false],
      lastRoll: 0,
      lastMessage: `${safeName} created room ${code}. Waiting for opponent...`,
      winnerUid: '',
      winnerName: '',
      moveCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return code;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function joinOnlineRoom(
  rawCode: string,
  guestUid: string,
  guestName: string,
): Promise<ChauparRoomDoc> {
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 4 || code.length > 12) {
    throw new Error('Enter a valid room code.');
  }
  const path = `chaupar_rooms/${code}`;
  const roomRef = doc(db, 'chaupar_rooms', code);
  try {
    const snap = await getDoc(roomRef);
    if (!snap.exists()) {
      throw new Error(`Room "${code}" not found.`);
    }
    const existing = snap.data() as ChauparRoomDoc;
    if (existing.hostUid === guestUid || existing.guestUid === guestUid) {
      return existing;
    }
    if (existing.status !== 'waiting' || existing.guestUid !== '') {
      throw new Error('This room is already full or finished.');
    }
    const safeName = (guestName || 'Chittor Challenger').trim().slice(0, 60);
    await updateDoc(roomRef, {
      guestUid,
      guestName: safeName,
      status: 'playing',
      lastMessage: `${safeName} joined! ${existing.hostName} rolls first.`,
      updatedAt: serverTimestamp(),
    });
    return {
      ...existing,
      guestUid,
      guestName: safeName,
      status: 'playing',
    };
  } catch (err) {
    if (err instanceof Error && (err.message.includes('not found') || err.message.includes('already full') || err.message.includes('valid room'))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function submitRoomMove(
  code: string,
  patch: Partial<Pick<ChauparRoomDoc, 'turn' | 'phase' | 'hostPawns' | 'guestPawns' | 'shells' | 'lastRoll' | 'lastMessage' | 'status' | 'winnerUid' | 'winnerName' | 'moveCount'>>,
): Promise<void> {
  const path = `chaupar_rooms/${code}`;
  try {
    await updateDoc(doc(db, 'chaupar_rooms', code), {
      ...patch,
      lastMessage: (patch.lastMessage || '').slice(0, 180),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function rematchOnlineRoom(code: string, hostName: string): Promise<void> {
  const path = `chaupar_rooms/${code}`;
  try {
    await updateDoc(doc(db, 'chaupar_rooms', code), {
      turn: 'host',
      phase: 'ROLL',
      hostPawns: [0, 0, 0, 0],
      guestPawns: [0, 0, 0, 0],
      shells: [true, false, true, false, true, false],
      lastRoll: 0,
      lastMessage: `Rematch started! ${hostName.slice(0, 40)} rolls first.`,
      status: 'playing',
      winnerUid: '',
      winnerName: '',
      moveCount: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteOnlineRoom(code: string): Promise<void> {
  const path = `chaupar_rooms/${code}`;
  try {
    await deleteDoc(doc(db, 'chaupar_rooms', code));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
