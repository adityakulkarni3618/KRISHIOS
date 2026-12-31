export interface OfflineQueueItem {
  id: string;
  kind: "create_farm" | "create_soil";
  payload: Record<string, any>;
  localTempId?: number;
  farmId?: number;
  createdAt: string;
}

const QUEUE_KEY = "krishios_offline_queue_v1";

export function readOfflineQueue(): OfflineQueueItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineAction(item: Omit<OfflineQueueItem, "id" | "createdAt">): OfflineQueueItem[] {
  const current = readOfflineQueue();
  const next: OfflineQueueItem[] = [
    ...current,
    {
      ...item,
      id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    },
  ];
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

export async function flushOfflineQueue(apiUrl: string, token: string): Promise<{ synced: number; remaining: number }> {
  const queue = readOfflineQueue();
  if (!queue.length) return { synced: 0, remaining: 0 };

  let farmerId: number | null = null;
  const ensureFarmerId = async (): Promise<number | null> => {
    if (farmerId !== null) return farmerId;
    const res = await fetch(`${apiUrl}/farmers/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const data = await res.json();
    farmerId = data.id;
    return farmerId;
  };

  const remaining: OfflineQueueItem[] = [];
  const tempToRealFarmId: Record<number, number> = {};
  let synced = 0;

  for (const item of queue) {
    try {
      if (item.kind === "create_farm") {
        const fid = await ensureFarmerId();
        if (!fid) {
          remaining.push(item);
          continue;
        }
        const res = await fetch(`${apiUrl}/farmers/${fid}/farms`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify(item.payload),
        });
        if (res.ok) {
          const created = await res.json();
          if (item.localTempId) tempToRealFarmId[item.localTempId] = created.id;
          synced += 1;
        } else {
          remaining.push(item);
        }
      } else if (item.kind === "create_soil") {
        const targetFarmId = (item.farmId && tempToRealFarmId[item.farmId]) || item.farmId;
        if (!targetFarmId) {
          remaining.push(item);
          continue;
        }
        const res = await fetch(`${apiUrl}/farms/${targetFarmId}/soil-tests`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify(item.payload),
        });
        if (res.ok) synced += 1;
        else remaining.push(item);
      }
    } catch {
      remaining.push(item);
    }
  }

  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  } catch {}
  return { synced, remaining: remaining.length };
}
