import { hashSeed } from "../rng";

/** Current savegame format version. Every format change bumps this and adds a migration below. */
export const SAVE_VERSION = 39;

type RawSave = Record<string, unknown>;

/**
 * migrations[n] turns a version-n save into a version-(n+1) save.
 * Each entry needs a test with an old save as fixture in tests/fixtures/saves/.
 */
export const migrations: Record<number, (save: RawSave) => RawSave> = {
  // v2: Claude-Code activity (Rechenkerne bookkeeping and coding stats).
  1: (save) => ({ ...save, claude: null }),
  // v3: player settings.
  2: (save) => ({ ...save, settings: { notifyWhenWaiting: false } }),
  // v4: procedurally generated solar system; old saves get a seed derived from their timestamp.
  3: (save) => ({ ...save, systemSeed: hashSeed(typeof save.lastTickAt === "number" ? save.lastTickAt : 0) }),
  // v5: metal and crystals, asteroid fields, story log. Old saves skip the intro.
  4: (save) => ({
    ...save,
    fields: { scouted: ["alpha"], active: "alpha", scouting: null },
    story: { introSeen: true, log: [], read: 0 },
  }),
  // v6: stations, trade (credits) and licences.
  5: (save) => ({ ...save, structures: {}, upgrades: [] }),
  // v7: planetary outposts and trade posts.
  6: (save) => ({ ...save, planets: {} }),
  // v8: performance settings.
  // v9: development tree; owned content is marked as unlocked by reconcileTech() after loading.
  8: (save) => ({ ...save, tech: { unlocked: [], probe: null } }),
  9: (save) => ({ ...save, difficulty: "normal" }),
  // The ship starts parked at the active field, so production goes on as before.
  10: (save) => {
    const fields = save.fields as { active?: unknown } | undefined;
    const active = typeof fields?.active === "string" ? fields.active : "alpha";
    return { ...save, ship: { at: `field:${active}`, travel: null }, storages: {} };
  },
  // v12: build platform; syncPlatform() puts the owned generators onto it after loading.
  11: (save) => ({ ...save, platform: { modules: {} } }),
  // v13: solar and hangar slots, Nexus containers and services; syncPlatform() fills the slots after loading.
  12: (save) => ({ ...save, bays: {}, nexusStorage: [], station: null }),
  // v14: the build platform is gone; the ship has interior slots (drone hangars become interior slots)
  // and a depot. syncBays() puts everything else into free slots after loading; what does not fit goes to the depot.
  13: (save) => {
    const { platform: _platform, ...rest } = save;
    void _platform;
    const bays: Record<string, unknown> = {};
    let slot = 0;
    const old = typeof save.bays === "object" && save.bays ? (save.bays as Record<string, unknown>) : {};
    for (const [key, bay] of Object.entries(old)) {
      if (key.startsWith("ship:hangar:")) bays[`ship:slot:${slot++}`] = bay;
      else bays[key] = bay;
    }
    return { ...rest, bays, depot: {} };
  },
  // v15: ship configuration (hull, modules, travelling traders); parseVessel() fills in a fresh ship.
  14: (save) => ({ ...save, vessel: null }),
  // v16: the Nexus becomes space station "s1" (its place is resolved by adoptLegacy() after loading), its hangars
  // interior slots of at most 10 drones, its containers the station's; the trade stations one trade station.
  // Drones no longer stay behind on their own.
  15: (save) => {
    const { nexusStorage, ...rest } = save;
    const structures = typeof save.structures === "object" && save.structures ? (save.structures as Record<string, unknown>) : {};
    const nexus = typeof structures.nexus === "number" && structures.nexus > 0;
    const old = typeof save.bays === "object" && save.bays ? (save.bays as Record<string, Record<string, unknown>>) : {};
    const bays: Record<string, unknown> = {};
    let slot = 0;
    for (const [key, bay] of Object.entries(old)) {
      const { stay: _stay, ...b } = typeof bay === "object" && bay ? bay : {};
      void _stay;
      if (key.startsWith("nexus:solar:")) bays[key.replace("nexus:", "s1:")] = b;
      else if (key.startsWith("nexus:hangar:")) {
        // Split big hangars into slots of 10; what is left over goes to the depot when the slots are synced.
        let level = typeof b.level === "number" ? b.level : 0;
        while (level > 0) {
          const n = Math.min(10, level);
          bays[`s1:slot:${slot++}`] = { ...b, level: n };
          level -= n;
        }
      } else bays[key] = b;
    }
    const trade = typeof structures.tradeMetal === "number" && structures.tradeMetal > 0 ? "station:tradeMetal" : null;
    return {
      ...rest,
      bays,
      stations: nexus ? [{ id: "s1", at: "station:nexus", containers: Array.isArray(nexusStorage) ? nexusStorage : [] }] : [],
      trade: { at: trade },
    };
  },
  // v17: safe start (Aurex start aid counter).
  16: (save) => ({ ...save, stats: { ...(typeof save.stats === "object" && save.stats ? save.stats : {}), aid: 0 } }),
  // v18: seeded field yields and one survey price for all fields. Old worlds keep the yields they had.
  17: (save) => {
    const fields = typeof save.fields === "object" && save.fields ? save.fields : {};
    return { ...save, fields: { ...fields, fixedYield: { alpha: 1, beta: 1.6, gamma: 1.2, epsilon: 3, delta: 2.4 } } };
  },
  // v19: overflow export; credits earned by it so far.
  18: (save) => ({ ...save, stats: { ...(typeof save.stats === "object" && save.stats ? save.stats : {}), exported: "0" } }),
  // v20: accepted contracts (never expire). Open offers stay offers.
  19: (save) => ({ ...save, station: { ...(typeof save.station === "object" && save.station ? save.station : {}), accepted: [] } }),
  // v21: compute cores shorten probes; a probe in flight has not been boosted yet.
  20: (save) => {
    const tech = typeof save.tech === "object" && save.tech ? (save.tech as { probe?: unknown }) : {};
    const probe = typeof tech.probe === "object" && tech.probe ? { ...tech.probe, boostMs: 0 } : null;
    return { ...save, tech: { ...tech, probe } };
  },
  // v22: goal bar. Goals already met count as done (without reward) on the first step.
  21: (save) => ({ ...save, goals: { done: [], seeded: false } }),
  // v23: counters for the stardust formula and meta (stardust, jumps). Credits earned so far are at least the
  // export plus what is in the bank; crystals at least what is held.
  22: (save) => {
    const stats = typeof save.stats === "object" && save.stats ? (save.stats as Record<string, unknown>) : {};
    const res = typeof save.resources === "object" && save.resources ? (save.resources as Record<string, unknown>) : {};
    const num = (v: unknown) => (typeof v === "string" && Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0);
    return {
      ...save,
      stats: { ...stats, earnedCredits: String(num(stats.exported) + num(res.credits)), minedCrystals: String(num(res.crystals)), playMs: 0 },
      meta: { stardust: 0, stardustTotal: 0, jumps: 0, systems: [], lifetime: { ore: "0", metal: "0", crystals: "0", credits: "0", exported: "0", playMs: 0 } },
    };
  },
  // v24: jump gate construction site at the access point (nothing built yet).
  23: (save) => ({ ...save, gate: { segment: 0, delivered: { metal: 0, crystals: 0, credits: 0 } } }),
  // v25: system modifier (R20); every system so far is the calm one.
  24: (save) => ({ ...save, modifier: "calm" }),
  // v26: stardust shop (nothing bought yet).
  25: (save) => ({ ...save, meta: { ...(typeof save.meta === "object" && save.meta ? save.meta : {}), shop: {} } }),
  // v27: Mk generations per slot (M9); every slot so far is Mk I.
  26: (save) => ({ ...save, slotMk: {} }),
  // v28: slots may fill themselves (Aurex automation, bay.auto); every slot so far is manual, nothing to change.
  27: (save) => ({ ...save }),
  // v29: event inbox (M10); the first event comes 45 min after loading.
  28: (save) => {
    const at = typeof save.lastTickAt === "number" ? save.lastTickAt : 0;
    return { ...save, inbox: { items: [], next: 1, nextAt: at + 45 * 60_000, buffs: [], feeBonus: 0, slotBonus: {}, probeDiscount: 0 } };
  },
  // v30: expedition ship (not built yet).
  29: (save) => ({ ...save, expedition: { built: false, modules: [], mission: null, next: 1 } }),
  // v31: freight shuttles per station (station.shuttle); no station has one yet, nothing to change.
  30: (save) => ({ ...save }),
  // v32: statistics (M11): daily coding history (starts empty), counters of this system and of earlier ones.
  31: (save) => {
    const claude = typeof save.claude === "object" && save.claude ? save.claude : {};
    const meta = typeof save.meta === "object" && save.meta ? (save.meta as Record<string, unknown>) : {};
    const lifetime = typeof meta.lifetime === "object" && meta.lifetime ? meta.lifetime : {};
    return {
      ...save,
      claude: { ...claude, history: [], activeDays: 0 },
      counters: { expeditions: 0, events: 0, contracts: 0, actions: 0, energyOkMs: 0, bestEnergyOkMs: 0 },
      meta: { ...meta, lifetime: { ...lifetime, counts: { expeditions: 0, events: 0, contracts: 0, visitors: 0, actions: 0 } } },
    };
  },
  // v33: achievements (M11); earned ones are found again on the first step from what the save already holds.
  32: (save) => {
    const meta = typeof save.meta === "object" && save.meta ? save.meta : {};
    return { ...save, meta: { ...meta, achievements: [], achievementsSeen: 0 } };
  },
  // v34: finished systems may carry play time, modifier and difficulty; older records stay without them.
  33: (save) => ({ ...save }),
  // v35: people (M12); nobody has been met yet.
  34: (save) => {
    const meta = typeof save.meta === "object" && save.meta ? save.meta : {};
    return { ...save, meta: { ...meta, characters: {} } };
  },
  // v36: alloy (M12), none yet.
  35: (save) => {
    const resources = typeof save.resources === "object" && save.resources ? save.resources : {};
    return { ...save, resources: { ...resources, alloy: "0" } };
  },
  // v37: ship paints (M13); everyone owns and wears the Aurex works paint.
  36: (save) => {
    const meta = typeof save.meta === "object" && save.meta ? save.meta : {};
    return { ...save, meta: { ...meta, paints: ["aurex"], paint: "aurex" } };
  },
  // v38: Aurex concessions (M14), none bought yet.
  37: (save) => ({ ...save, concessions: 0 }),
  // v39: crystal purchases at the market (M14), no demand yet.
  38: (save) => {
    const station = typeof save.station === "object" && save.station ? save.station : {};
    return { ...save, station: { ...station, crystalDemand: { value: 0, at: 0 } } };
  },
  7: (save) => ({ ...save, settings: { ...(typeof save.settings === "object" && save.settings ? save.settings : {}), maxFps: 15, throttleBackground: true } }),
};

export function migrate(save: RawSave): RawSave {
  let current = save;
  let version = current.version;
  if (typeof version !== "number" || !Number.isInteger(version) || version < 1) {
    throw new Error(`Invalid save version: ${String(version)}`);
  }
  if (version > SAVE_VERSION) {
    throw new Error(`Save version ${version} is newer than this game (${SAVE_VERSION})`);
  }
  while (version < SAVE_VERSION) {
    const fn = migrations[version];
    if (!fn) throw new Error(`Missing migration from version ${version}`);
    current = { ...fn(current), version: version + 1 };
    version += 1;
  }
  return current;
}
