import { useEffect, useState } from "react";

export interface SystemLogEntry {
  id: string;
  time: string;
  text: string;
  level: "ok" | "info" | "warn";
}

const MAX_LOGS = 12;
const LOG_EVENT = "fv-system-log-updated";

function formatClock(): string {
  try {
    return new Date().toLocaleTimeString("en-IN", {
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return "00:00:00";
  }
}

let logBuffer: SystemLogEntry[] = [
  { id: "boot-1", time: formatClock(), text: "Neural core active · v4.2 Ultra", level: "ok" },
  { id: "boot-2", time: formatClock(), text: "Triple Voice Engine ready", level: "info" },
  { id: "boot-3", time: formatClock(), text: "Memory Vault & 15 Agents synced", level: "ok" },
];

export function pushSystemLog(text: string, level: SystemLogEntry["level"] = "info"): void {
  const clean = String(text || "").trim().slice(0, 120);
  if (!clean) return;
  const entry: SystemLogEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    time: formatClock(),
    text: clean,
    level,
  };
  logBuffer = [entry, ...logBuffer].slice(0, MAX_LOGS);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(LOG_EVENT));
  }
}

export function getSystemLogs(): SystemLogEntry[] {
  return logBuffer;
}

export function useSystemLogs(): SystemLogEntry[] {
  const [logs, setLogs] = useState<SystemLogEntry[]>(() => logBuffer);
  useEffect(() => {
    const sync = () => setLogs([...logBuffer]);
    window.addEventListener(LOG_EVENT, sync);
    return () => window.removeEventListener(LOG_EVENT, sync);
  }, []);
  return logs;
}
