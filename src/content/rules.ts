import type { GameRules } from "../core/types";
import { bays, cargo, claudeBalance, difficulty, layout, mass, start, station, storage, vessel } from "./balance";
import { colonies } from "./colonies";
import { fields, surveySeconds } from "./fields";
import { generators } from "./generators";
import { story } from "./story";
import { probeSeconds, tech } from "./tech";
import { structures, upgrades } from "./structures";

export const rules: GameRules = { generators, fields, story, structures, upgrades, colonies, tech, probeSeconds, surveySeconds, claude: claudeBalance, difficulty, storage, layout, bays, station, vessel, cargo, mass, start };
