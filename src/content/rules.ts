import type { GameRules } from "../core/types";
import { claudeBalance, difficulty, storage } from "./balance";
import { colonies } from "./colonies";
import { fields } from "./fields";
import { generators } from "./generators";
import { story } from "./story";
import { probeSeconds, tech } from "./tech";
import { structures, upgrades } from "./structures";

export const rules: GameRules = { generators, fields, story, structures, upgrades, colonies, tech, probeSeconds, claude: claudeBalance, difficulty, storage };
