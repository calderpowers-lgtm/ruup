import { supabaseConfigured } from "../config";
import { SqliteStore } from "./sqlite";
import { SupabaseStore } from "./supabase";
import type { RuupStore } from "./types";

declare global {
  var __ruupStore: RuupStore | undefined;
}

export function createStore(): RuupStore {
  if (supabaseConfigured()) {
    return new SupabaseStore();
  }
  return new SqliteStore();
}

export function getStore(): RuupStore {
  if (!globalThis.__ruupStore) {
    globalThis.__ruupStore = createStore();
  }
  return globalThis.__ruupStore;
}

export function setStoreForTests(store: RuupStore | undefined) {
  globalThis.__ruupStore = store;
}

export type { RuupStore } from "./types";
