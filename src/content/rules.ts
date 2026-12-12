import type { GameRules } from "../core/types";
import { claudeBalance } from "./balance";
import { fields } from "./fields";
import { generators } from "./generators";
import { story } from "./story";

export const rules: GameRules = { generators, fields, story, claude: claudeBalance };
