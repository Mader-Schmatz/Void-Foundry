import { useEffect, useRef, useState } from "react";
import type { SystemDef } from "../../core";
import { rules } from "../../content/rules";
import { t } from "../../content/i18n";
import type { CloseTarget } from "../map/SolarSystemMap";
import { useGame } from "../store";
import type { CloseScene } from "./CloseScene";

function title(target: CloseTarget, system: SystemDef): string {
  switch (target.kind) {
    case "ship":
      return t("close.ship");
    case "access":
      return t("close.access");
    case "field":
      return t(rules.fields.find((f) => f.id === target.id)?.nameKey ?? target.id);
    case "station":
      return target.id === "trade" ? t("trade.title") : t("station.short", { n: target.id.slice(1) });
    case "planet":
      return system.planets.find((p) => p.id === target.id)?.name ?? target.id;
  }
}

/** 3D close-up over the map. three.js is loaded only when this opens, and released when it closes. */
export function CloseView({ target, system }: { target: CloseTarget; system: SystemDef }) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<CloseScene | null>(null);
  const [failed, setFailed] = useState(false);
  const close = () => useGame.getState().setCloseUp(null);
  const quality = useGame((s) => s.state?.settings.textureQuality ?? "medium");

  useEffect(() => {
    let disposed = false;
    void import("./CloseScene")
      .then(({ CloseScene }) => {
        if (disposed || !host.current) return;
        scene.current = new CloseScene(host.current, target, {
          system,
          structures: rules.structures,
          rules,
          getState: () => useGame.getState().state,
          onExit: () => useGame.getState().setCloseUp(null),
          maxFps: useGame.getState().state?.settings.maxFps ?? 60,
          throttleBackground: useGame.getState().state?.settings.throttleBackground ?? true,
          quality,
        });
      })
      .catch((e: unknown) => {
        console.error("3D view failed", e);
        setFailed(true);
      });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") useGame.getState().setCloseUp(null);
    };
    window.addEventListener("keydown", onKey);
    const unsub = useGame.subscribe((s, prev) => {
      const a = s.state?.settings;
      const b = prev.state?.settings;
      if (a && (a.maxFps !== b?.maxFps || a.throttleBackground !== b?.throttleBackground)) scene.current?.setFps(a.maxFps, a.throttleBackground);
    });
    return () => {
      disposed = true;
      window.removeEventListener("keydown", onKey);
      unsub();
      scene.current?.dispose();
      scene.current = null;
    };
  }, [target, system, quality]);

  return (
    <div className="closeup">
      <div ref={host} className="closeup-canvas" />
      <div className="closeup-bar">
        <strong>{title(target, system)}</strong>
        <span className="hint">{failed ? "3D nicht verfügbar" : t("close.hint")}</span>
        <button onClick={close}>{t("close.back")}</button>
      </div>
    </div>
  );
}
