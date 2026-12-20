type Listener = (payload: string) => void;

const listeners = new Map<string, Set<Listener>>();

export function subscribe(userId: string, listener: Listener): () => void {
  const set = listeners.get(userId) ?? new Set<Listener>();
  set.add(listener);
  listeners.set(userId, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(userId);
  };
}

export function publish(userId: string, event: string, data: unknown) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  const set = listeners.get(userId);
  if (!set) return;
  for (const listener of set) listener(payload);
}

export function publishMany(userIds: string[], event: string, data: unknown) {
  for (const userId of userIds) publish(userId, event, data);
}
