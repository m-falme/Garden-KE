"use client";

import { useEffect } from "react";
import { startInstallCapture } from "@/lib/install-prompt";
import {
  registerServiceWorker,
  removeServiceWorkers,
} from "@/lib/service-worker";

export function PwaSetup() {
  useEffect(() => {
    startInstallCapture();

    if (process.env.NODE_ENV === "production") {
      void registerServiceWorker();
    } else {
      void removeServiceWorkers();
    }
  }, []);

  return null;
}