// El aviso sólo contiene la versión. Cada puesto solicita su propia vista autorizada.
export function createEventStream(store, sessions) {
  const clients = new Map();
  function broadcast(version) {
    for (const [response, token] of clients) {
      const session = sessions.get(token);
      if (!session || session.expires <= Date.now()) {
        response.end();
        clients.delete(response);
      } else if (version === undefined) {
        response.write(": conexión activa\n\n");
      } else {
        sendVersion(response, version);
      }
    }
  }
  function sendVersion(response, version) {
    response.write(`id: ${version}\nevent: change\ndata: ${JSON.stringify({ version })}\n\n`);
  }
  store.changes.on("change", broadcast);
  const heartbeat = setInterval(broadcast, 20000);
  heartbeat.unref();
  return {
    open(response, token) {
      response.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      });
      clients.set(response, token);
      response.on("close", () => clients.delete(response));
      response.write("retry: 2000\n\n");
      sendVersion(response, store.version);
    },
    logout(token) {
      for (const [response, clientToken] of clients) {
        if (clientToken === token) {
          clients.delete(response);
          response.end();
        }
      }
    },
    close() {
      clearInterval(heartbeat);
      store.changes.off("change", broadcast);
      for (const response of clients.keys()) response.end();
      clients.clear();
    },
  };
}
