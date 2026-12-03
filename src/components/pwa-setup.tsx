"use client";

import { useEffect } from "react";
import { startInstallCapture } from "@/lib/install-prompt";

export function PwaSetup() {
  useEffect(() => {
    startInstallCapture();
  }, []);

  return null;
}