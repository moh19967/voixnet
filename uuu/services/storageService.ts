import { AudioRecord, UserProfile, DatabaseSchema } from "../types";

const DB_KEY = 'natiq_db_v1';

const defaultDB: DatabaseSchema = {
  history: [],
  favorites: [],
  user: {
    name: "مستخدم تجريبي",
    email: "user@example.com",
    subscriptionPlan: "pro",
    creditsUsed: 1240,
    creditsLimit: 5000
  }
};

// Helper to load DB
const loadDB = (): DatabaseSchema => {
  const stored = localStorage.getItem(DB_KEY);
  return stored ? JSON.parse(stored) : defaultDB;
};

// Helper to save DB
const saveDB = (db: DatabaseSchema) => {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
};

// --- Mock API Methods ---

export const getUserProfile = async (): Promise<UserProfile> => {
  // Simulate network delay
  await new Promise(r => setTimeout(r, 500));
  return loadDB().user;
};

export const getHistory = async (): Promise<AudioRecord[]> => {
  return loadDB().history.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
};

export const saveToHistory = async (record: AudioRecord) => {
  const db = loadDB();
  // We don't save the BLOB to localstorage to avoid quota limits, 
  // in a real app this saves metadata + S3 path.
  // For this demo, we'll strip the blob before saving to LS
  const { blob, ...metaData } = record; 
  db.history.unshift(metaData);
  saveDB(db);
};

export const toggleFavorite = async (id: string) => {
  const db = loadDB();
  const idx = db.favorites.indexOf(id);
  if (idx > -1) {
    db.favorites.splice(idx, 1);
  } else {
    db.favorites.push(id);
  }
  saveDB(db);
};

export const getFavorites = async (): Promise<string[]> => {
  return loadDB().favorites;
};