const activeBuses = new Set();

export function broadcastBoardUpdate(boardId, payload = {}) {
  for (const bus of activeBuses) {
    bus.broadcast(boardId, payload);
  }
}

export function createBoardEventBus() {
  const subscribers = new Map();

  function subscribe(boardId, res, authorized = () => true) {
    activeBuses.add(bus);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    if (typeof res.flushHeaders === 'function') {
      res.flushHeaders();
    }

    res.isAuthorized = authorized;
    res.write(`event: connected\ndata: ${JSON.stringify({ boardId, ts: Date.now() })}\n\n`);

    if (!subscribers.has(boardId)) {
      subscribers.set(boardId, new Set());
    }
    const set = subscribers.get(boardId);
    set.add(res);

    const heartbeat = setInterval(() => {
      try {
        if (!authorized()) { res.end(); return; }
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(heartbeat);
        set.delete(res);
      }
    }, 25000);

    res.on('close', () => {
      clearInterval(heartbeat);
      set.delete(res);
      if (set.size === 0) {
        subscribers.delete(boardId);
      }
    });
  }

  function broadcast(boardId, payload = {}) {
    if (boardId !== 'workspace') broadcast('workspace', { type: 'invalidate' });
    const set = subscribers.get(boardId);
    if (!set || set.size === 0) return;
    const msg = `event: board_update\ndata: ${JSON.stringify({ ...payload, ts: Date.now() })}\n\n`;
    for (const res of set) {
      try {
        if (!res.isAuthorized()) { res.end(); set.delete(res); continue; }
        res.write(msg);
      } catch {
        set.delete(res);
      }
    }
  }

  function closeAll() {
    activeBuses.delete(bus);
    for (const set of subscribers.values()) {
      for (const res of set) {
        try {
          res.end();
        } catch {
          // ignore
        }
      }
    }
    subscribers.clear();
  }

  const bus = {
    subscribe,
    broadcast,
    broadcastBoardUpdate: broadcast,
    closeAll,
  };

  activeBuses.add(bus);
  return bus;
}
