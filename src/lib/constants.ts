// Client-safe shared constants (no server-only imports).

import { Settings } from "./types";

/** Manager-controlled defaults for a fresh install (editable in Settings). */
export const DEFAULT_SETTINGS: Settings = {
  businessName: "OMNI EXPRESS",
  omniNumber: "",
  flatFee: 2,
  branchCap: 8000,
  flagThreshold: 2000,
  flagPhone: "",
  setupComplete: false,
};
