import type { GameRules } from "../core/types";
import { bays, cargo, claudeBalance, difficulty, layout, mass, prestige, generations, start, station, storage, vessel } from "./balance";
import { colonies } from "./colonies";
import { achievements } from "./achievements";
import { characters } from "./characters";
import { fieldBalance, fields, surveySeconds } from "./fields";
import { generators } from "./generators";
import { story } from "./story";
import { goals } from "./goals";
import { gate } from "./gate";
import { events, inbox } from "./events";
import { expedition, missions, shuttle } from "./expeditions";
import { systems } from "./systems";
import { perks, shop } from "./prestige";
import { paints } from "./paints";
import { probeBoost, probeSeconds, tech } from "./tech";
import { structures, upgrades } from "./structures";

export const rules: GameRules = { generators, fields, story, goals, structures, upgrades, colonies, tech, probeSeconds, probeBoost, surveySeconds, fieldBalance, claude: claudeBalance, difficulty, storage, layout, bays, station, vessel, cargo, mass, start, prestige, gate, systems, perks, shop, paints, generations, events, inbox, missions, expedition, shuttle, achievements, characters };
