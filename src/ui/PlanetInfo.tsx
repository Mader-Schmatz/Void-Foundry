import type { PlanetDef } from "../core";
import { t } from "../content/i18n";

export function PlanetInfo({ planet, onClose }: { planet: PlanetDef; onClose: () => void }) {
  const hours = planet.periodMin / 60;
  return (
    <section className="planet-info">
      <div className="planet-head">
        <strong>{planet.name}</strong>
        <button className="link" onClick={onClose} aria-label={t("menu.close")}>
          ×
        </button>
      </div>
      <div>{t(`planet.kind.${planet.kind}`)}</div>
      <div className="hint">{t("planet.orbit", { value: hours >= 1 ? `${hours.toFixed(1).replace(".", ",")} h` : `${Math.round(planet.periodMin)} min` })}</div>
      {planet.moons > 0 && <div className="hint">{t("planet.moons", { count: planet.moons })}</div>}
      <p className="hint">{t("planet.locked")}</p>
    </section>
  );
}
