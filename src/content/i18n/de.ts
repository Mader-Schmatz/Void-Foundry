export const de = {
  "app.title": "Void Foundry",
  "resource.ore": "Erz",
  "resource.computeCores": "Rechenkerne",
  "generator.miningDrone": "Minen-Drohne",
  "generator.owned": "Besitz: {count}",
  "generator.buy": "Kaufen ({cost} Erz)",
  "rate.perSecond": "{value}/s",
  "claude.boost": "+{value} % Produktion heute",
  "offline.title": "Während du weg warst …",
  "offline.body": "{duration} lang wurde weiter abgebaut: +{ore} Erz.",
  "offline.ok": "Einsammeln",
  "save.restoredBackup": "Der Spielstand war beschädigt. Ein Backup wurde geladen.",
} as const;

export type I18nKey = keyof typeof de;
