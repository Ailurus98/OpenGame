import type { DataConnection, Peer } from "peerjs";

const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const validCode = (s: string) => /^[A-HJ-NP-Z2-9]{8}$/.test(s);
export function newCode() {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(8)),
    (b) => alphabet[b % 32],
  ).join("");
}

// Only the lookup prefix goes to the signalling service. Check the entire
// code over the data channel before opening a guest socket.
const peerId = (code: string) => "opengame-v1-" + code.slice(0, 5);
// PeerJS's bundled TURN endpoints have been retired. A host may supply
// its own relay without embedding its credentials in the guest download.
const options = (relay?: RTCIceServer) => ({
  secure: true,
  config: {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      ...(relay ? [relay] : []),
    ],
  },
});
export const localSocket = () => new WebSocket("ws://" + location.host + "/ws");
export type Link = { send(data: string): void; close(): void };
export type Status = "starting" | "ready" | "retrying" | "failed" | "taken";

// One ordinary, unprivileged Rust session per guest. Never forward a
// guest-supplied first message verbatim or share the host's own socket.
function bridge(
  channel: DataConnection,
  code: string,
  room: string,
  done: () => void,
) {
  let ws: WebSocket | undefined;
  let closed = false;
  let denied = false;
  const timeout = window.setTimeout(close, 20000);
  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(timeout);
    ws?.close();
    channel.close();
    done();
  }
  channel.on("close", close);
  channel.on("error", close);
  channel.on("data", (raw) => {
    if (closed || denied || typeof raw !== "string" || raw.length > 4096)
      return close();
    if (ws) {
      if (ws.readyState !== WebSocket.OPEN) return close();
      ws.send(raw);
      return;
    }
    try {
      const hello = JSON.parse(raw);
      if (hello.room !== code) {
        denied = true;
        channel.send(JSON.stringify({ denied: "Check the online code." }));
        window.setTimeout(close, 500);
        return;
      }
      const socket = (ws = localSocket());
      socket.onopen = () => {
        clearTimeout(timeout);
        socket.send(
          JSON.stringify({
            room,
            online: true,
            name: hello.name,
            token: hello.token,
          }),
        );
      };
      socket.onmessage = ({ data }) => {
        if (closed) return;
        const msg = JSON.parse(data);
        if (msg.state) msg.state.code = code;
        channel.send(JSON.stringify(msg));
      };
      // Allow the final denial or replacement message to arrive first.
      socket.onclose = () => window.setTimeout(close, 500);
    } catch {
      close();
    }
  });
  return close;
}

export function hostOnline(
  room: string,
  code: string,
  relay: RTCIceServer | undefined,
  status: (s: Status) => void,
) {
  const guests = new Set<() => void>();
  let peer: Peer | undefined,
    stopped = false,
    timer = 0,
    attempts = 0;
  function stop() {
    stopped = true;
    clearTimeout(timer);
    guests.forEach((close) => close());
    peer?.destroy();
  }
  function fail(reason: Status = "failed") {
    if (stopped) return;
    stop();
    status(reason);
  }
  async function start() {
    timer = window.setTimeout(() => fail(), 18000);
    try {
      const { Peer } = await import("peerjs");
      if (stopped) return;
      const p = (peer = new Peer(peerId(code), options(relay)));
      p.on("open", () => {
        clearTimeout(timer);
        attempts = 0;
        status("ready");
      });
      p.on("connection", (c) => {
        if (stopped || guests.size >= 16) return c.close();
        const close = bridge(c, code, room, () => guests.delete(close));
        guests.add(close);
      });
      p.on("error", (err) => {
        if (err.type === "unavailable-id") fail("taken");
        else if (
          err.type !== "peer-unavailable" &&
          err.type !== "webrtc" &&
          !p.open &&
          !attempts
        )
          fail();
      });
      p.on("disconnected", () => {
        if (stopped) return;
        clearTimeout(timer);
        status("retrying");
        function retry() {
          if (stopped || p.open) return;
          if (p.destroyed || (++attempts > 5 && !guests.size)) return fail();
          timer = window.setTimeout(retry, 6000);
          if (p.disconnected) p.reconnect();
        }
        timer = window.setTimeout(retry, 1500);
      });
    } catch {
      fail();
    }
  }
  void start();
  return stop;
}

export function joinOnline(
  code: string,
  hello: string,
  receive: (raw: string) => void,
  lost: (message: string) => void,
): Link {
  let peer: Peer | undefined,
    channel: DataConnection | undefined,
    closed = false;
  const timeout = window.setTimeout(
    () =>
      fail(
        "Couldn’t connect. Check the code and try a different network. Some networks need a TURN relay.",
      ),
    20000,
  );
  function close() {
    closed = true;
    clearTimeout(timeout);
    peer?.destroy();
  }
  function fail(
    message = "Connection lost. Check your internet and try again.",
  ) {
    if (closed) return;
    close();
    lost(message);
  }
  async function start() {
    try {
      const { Peer } = await import("peerjs");
      if (closed) return;
      const p = (peer = new Peer(
        "opengame-guest-" + newCode() + newCode(),
        options(),
      ));
      p.on("error", (err) => {
        if (channel?.open) return;
        if (err.type === "peer-unavailable")
          fail(
            "Room not found. Check the code and ask the host to enable online play.",
          );
        else fail();
      });
      p.once("open", () => {
        const c = (channel = p.connect(peerId(code), { reliable: true }));
        c.on("open", () => c.send(hello));
        c.on("close", () => fail());
        c.on("error", () => fail());
        c.on("data", (raw) => {
          if (closed || typeof raw !== "string") return;
          clearTimeout(timeout);
          try {
            receive(raw);
          } catch {
            fail("Incompatible room. Check that both apps are up to date.");
          }
        });
      });
    } catch {
      fail(
        "Online play needs a browser with WebRTC and an internet connection.",
      );
    }
  }
  void start();
  return { send: (data) => channel?.send(data), close };
}
