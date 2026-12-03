import { useSyncExternalStore } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type InstallState =
  | "unknown"
  | "installed"
  | "available"
  | "ios-manual"
  | "unavailable";

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let isCapturing = false;
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) {
    listener();
  }
}

function isInstallPromptEvent(event: Event): event is BeforeInstallPromptEvent {
  return "prompt" in event && typeof event.prompt === "function";
}

export function startInstallCapture(): void {
  if (isCapturing) return;
  isCapturing = true;

  window.addEventListener("beforeinstallprompt", (event) => {
    if (!isInstallPromptEvent(event)) return;
    event.preventDefault();
    deferredPrompt = event;
    notify();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    notify();
  });
}

function isStandalone(): boolean {
  if (window.matchMedia("(display-mode: standalone)").matches) return true;
  return "standalone" in navigator && navigator.standalone === true;
}

function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): InstallState {
  if (isStandalone()) return "installed";
  if (deferredPrompt) return "available";
  if (isIos()) return "ios-manual";
  return "unavailable";
}

function getServerSnapshot(): InstallState {
  return "unknown";
}

async function promptInstall(): Promise<void> {
  const event = deferredPrompt;
  if (!event) return;

  deferredPrompt = null;
  notify();

  await event.prompt();
  await event.userChoice;
}

export function useInstallState() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return { state, install: promptInstall };
}