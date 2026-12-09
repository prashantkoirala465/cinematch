type RoomEvent = "member.joined" | "match.created" | "room.updated";

export type RoomSubscriber = {
  send: (event: RoomEvent, data: unknown) => void;
};

const subscribers = new Map<string, Set<RoomSubscriber>>();

export function subscribeRoom(roomId: string, subscriber: RoomSubscriber): () => void {
  const roomSubscribers = subscribers.get(roomId) ?? new Set<RoomSubscriber>();
  roomSubscribers.add(subscriber);
  subscribers.set(roomId, roomSubscribers);

  return () => {
    roomSubscribers.delete(subscriber);
    if (roomSubscribers.size === 0) {
      subscribers.delete(roomId);
    }
  };
}

/**
 * Room events are fanned out inside the API process. That is enough for a
 * single instance; a second instance would need Postgres LISTEN/NOTIFY or a
 * broker behind the same interface.
 */
export function broadcastRoom(roomId: string, event: RoomEvent, data: unknown) {
  const roomSubscribers = subscribers.get(roomId);
  if (!roomSubscribers) return;

  for (const subscriber of roomSubscribers) {
    try {
      subscriber.send(event, data);
    } catch {
      // A dead connection is cleaned up by its own close handler.
    }
  }
}

export function roomSubscriberCount(roomId: string) {
  return subscribers.get(roomId)?.size ?? 0;
}
