// Client-safe shared constants (no server-only imports).

import { Settings } from "./types";

// Legacy label kept for older exports; new transfers render "TRANSFER → <branch>".
export const HANDOFF_LABEL = "TRANSFERRED TO GODWN BATCH";

/** Manager-controlled defaults (a fresh seed starts here). */
export const DEFAULT_SETTINGS: Settings = {
  businessName: "OMNI EXPRESS",
  omniNumber: "",
  flatFee: 2,
  branchCap: 8000,
  flagThreshold: 2000,
  flagPhone: "",
};

/** The branches OMNI runs in the seed. `clerkEmail` links the running clerk. */
export const BRANCH_SEED = [
  { id: "brn_matimbe", name: "Matimbe", code: "MTB", startingCash: 3000, clerkEmail: "agent@omni.express" },
  { id: "brn_godwin", name: "Godwin", code: "GDN", startingCash: 2000, clerkEmail: "godwin@omni.express" },
  { id: "brn_pomona", name: "Pomona", code: "PMN", startingCash: 1500, clerkEmail: "pomona@omni.express" },
] as const;

// Customer names that appear in the seed (drawn from the Matimbe batch sheet).
export const RUNNERS = [
  "Tendai Moyo",
  "Rufaro Manyama",
  "Arlene Bews",
  "Winnet Chisare",
  "Dugmore Katete",
  "Nyarai Chitsaka",
  "Bertha Mungazi",
] as const;
