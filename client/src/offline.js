import { openDB } from "idb";

const DB_NAME = "ashaassist-offline";

function getDB() {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      db.createObjectStore("cache");
      db.createObjectStore("pending", { keyPath: "id" });
      db.createObjectStore("saved");
    },
  });
}

export async function getCached(key) {
  return (await getDB()).get("cache", key);
}

export async function setCached(key, value) {
  await (await getDB()).put("cache", value, key);
}

export async function queueMutation(mutation) {
  const db = await getDB();
  await db.put("pending", {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    createdAt: new Date().toISOString(),
    attempts: 0,
    ...mutation,
  });
}

export async function getPendingCount() {
  return (await getDB()).count("pending");
}

export async function syncPending(apiUrl = "http://localhost:5001/api") {
  if (!navigator.onLine) return { synced: 0, remaining: await getPendingCount() };

  const db = await getDB();
  const pending = await db.getAll("pending");
  let synced = 0;

  for (const item of pending) {
    try {
      const response = await fetch(`${apiUrl}${item.url}`, {
        method: item.method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("asha_token") || ""}`,
        },
        body: item.body ? JSON.stringify(item.body) : undefined,
      });
      if (!response.ok) throw new Error(`Sync failed with status ${response.status}`);
      await db.delete("pending", item.id);
      synced += 1;
    } catch {
      await db.put("pending", { ...item, attempts: item.attempts + 1 });
    }
  }

  return { synced, remaining: await db.count("pending") };
}

export async function getSavedTopics() {
  const db = await getDB();
  const values = await db.getAllKeys("saved");
  return values.map(String);
}

export async function setTopicSaved(topicId, saved) {
  const db = await getDB();
  if (saved) await db.put("saved", true, topicId);
  else await db.delete("saved", topicId);
}
