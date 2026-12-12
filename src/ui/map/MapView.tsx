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
    const m = new SolarSystemMap(system, rules.fields, rules.structures, () => useGame.getState().state, { onSelect: (id) => onSelectRef.current(id) });
    map.current = m;
    m.setMode(useGame.getState().windowMode);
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
      }),
    [],
  );

  return <div ref={host} className="map" />;
}
