import { io, type Socket } from "socket.io-client";
import type { ApiSuccess } from "@agentflow/shared";
import api from "./api";

const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL ?? "http://localhost:3010";
const AUTH_ERRORS = ["Token expired", "Not authenticated"];

let socket: Socket | null = null;
let refreshedSinceConnect = false;

// the server checks the access cookie only at connect, so a refused connect gets one token refresh and one retry
async function refreshAndReconnect(current: Socket): Promise<void> {
  refreshedSinceConnect = true;
  try {
    await api.post("/auth/rotate");
    current.connect();
  } catch {
    current.disconnect();
  }
}

// runs before every connect and reconnect: the login cookie can't reach a socket server on another site,
// so a fresh short-lived token is fetched same-origin (the api client refreshes the login if it expired)
function sendSocketToken(send: (data: { token?: string }) => void): void {
  api
    .post<ApiSuccess<{ token: string }>>("/auth/socket-token")
    .then((res) => send({ token: res.data.data.token }))
    .catch(() => send({}));
}

export function getSocket(): Socket {
  if (socket) return socket;

  const created = io(SOCKET_URL, { withCredentials: true, auth: sendSocketToken });
  created.on("connect", () => {
    refreshedSinceConnect = false;
  });
  created.on("connect_error", (error) => {
    if (AUTH_ERRORS.includes(error.message) && !refreshedSinceConnect) void refreshAndReconnect(created);
  });

  socket = created;
  return created;
}
