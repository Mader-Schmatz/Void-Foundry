import { useEffect, useRef } from "react";
import type { SystemDef } from "../../core";
import { rules } from "../../content/rules";
import { useGame } from "../store";
import { SolarSystemMap } from "./SolarSystemMap";

interface Props {
  system: SystemDef;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}

/** Full-screen canvas. The Pixi scene is created once per system and kept outside React's render cycle. */
export function MapView({ system, selectedId, onSelect }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<SolarSystemMap | null>(null);
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    if (!host.current) return;
    const m = new SolarSystemMap(system, rules.fields, rules.structures, () => useGame.getState().state, { onSelect: (id) => onSelectRef.current(id), onCloseUp: (target) => useGame.getState().setCloseUp(target) });
    map.current = m;
    m.setMode(useGame.getState().windowMode);
    const settings = useGame.getState().state?.settings;
    if (settings) {
      m.setFps(settings.maxFps, settings.throttleBackground);
      m.setQuality(settings.textureQuality);
    }
    void m.mount(host.current);
    return () => {
      m.destroy();
      map.current = null;
    };
  }, [system]);

  useEffect(() => {
    map.current?.select(selectedId);
  }, [selectedId]);

  useEffect(
    () =>
      useGame.subscribe((s, prev) => {
        if (s.windowMode !== prev.windowMode) map.current?.setMode(s.windowMode);
        if (s.closeUp !== prev.closeUp) map.current?.setSuspended(s.closeUp !== null);
        const a = s.state?.settings;
        const b = prev.state?.settings;
        if (a && (a.maxFps !== b?.maxFps || a.throttleBackground !== b?.throttleBackground)) map.current?.setFps(a.maxFps, a.throttleBackground);
        if (a && a.textureQuality !== b?.textureQuality) map.current?.setQuality(a.textureQuality);
      }),
    [],
  );

  return <div ref={host} className="map" />;
}
