import type { GameRules } from "../core/types";
import { claudeBalance } from "./balance";
import { colonies } from "./colonies";
import { fields } from "./fields";
import { generators } from "./generators";
import { story } from "./story";
import { structures, upgrades } from "./structures";

export const rules: GameRules = { generators, fields, story, structures, upgrades, colonies, claude: claudeBalance };
