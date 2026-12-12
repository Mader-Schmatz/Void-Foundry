import type { GameRules } from "../core/types";
import { claudeBalance } from "./balance";
import { generators } from "./generators";

export const rules: GameRules = { generators, claude: claudeBalance };
