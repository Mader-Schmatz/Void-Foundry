import { useEffect, useState } from "react";
import { characterDef, dealsToNext, trustLevel, sellCredits, canTakeEvent, dismissEvent, eventDef, formatNumber, slotBonusTargets, takeEvent, type EventChoice, type GameState, type InboxItem } from "../core";
import { rules } from "../content/rules";
import { t } from "../content/i18n";
import { locationName } from "./travel";
import { useGame } from "./store";
import { Portrait } from "./Portrait";

const update = (fn: (s: GameState) => GameState) => {
  const s = useGame.getState().state;
  if (s) useGame.setState({ state: fn(s) });
};

/** Open events and waiting results. Nothing here punishes; offers simply leave after their time. */
export function InboxWindow({ state, onClose }: { state: GameState; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const items = state.inbox.items;
  const [tab, setTab] = useState<"offers" | "contacts">("offers");
  const trader = rules.vessel.traderCharacter ? characterDef(rules, rules.vessel.traderCharacter) : undefined;
  return (
    <div className="modal" role="dialog" onClick={onClose}>
      <div className="settings-window jump-window inbox-window" onClick={(e) => e.stopPropagation()}>
        <header className="settings-title">
          <span>{t("inbox.title")}</span>
          <div className="segmented">
            {(["offers", "contacts"] as const).map((x) => (
              <button key={x} className={tab === x ? "active" : ""} onClick={() => setTab(x)}>
                {t(`inbox.tab.${x}`)}
              </button>
            ))}
          </div>
          <button className="link" onClick={onClose} aria-label={t("menu.close")}>
            ×
          </button>
        </header>
        {tab === "contacts" ? (
          <Contacts state={state} />
        ) : (
        <div className="jump-body">
          <p className="hint">{t("inbox.help", { max: rules.inbox.maxOpen })}</p>
          {state.vessel.trader && (
            <div className="settings-row inbox-entry">
              {trader && <Who id={trader.id} state={state} />}
              <span className="inbox-text">{t("trader.waiting")}</span>
              <button onClick={() => useGame.getState().setShipWindow("modules")}>{t("inbox.openTrader")}</button>
            </div>
          )}
          {state.inbox.buffs.map((b, i) => (
            <div key={i} className="settings-row hint">
              <span>{t(`inbox.buff.${b.kind}`, { factor: b.factor, place: b.target ? locationName(state, b.target) : "" })}</span>
              <span>{t("inbox.left", { minutes: Math.ceil(b.leftMs / 60_000) })}</span>
            </div>
          ))}
          {items.length === 0 && !state.vessel.trader && <p>{t("inbox.empty")}</p>}
          {items.map((item) => (
            <Entry key={item.id} item={item} state={state} />
          ))}
        </div>
        )}
      </div>
    </div>
  );
}

/** Portrait and name of the person behind an offer. */
function Who({ id, state }: { id: string; state: GameState }) {
  const def = characterDef(rules, id);
  if (!def) return null;
  return (
    <div className="inbox-who">
      <Portrait def={def} size={44} />
      <span>
        <strong>{t(def.nameKey)}</strong>
        <small>{t("contacts.trust", { level: trustLevel(state, rules, id) })}</small>
      </span>
    </div>
  );
}

/** Everyone met so far: portrait, trust, what it brings, and their stories (M12). */
function Contacts({ state }: { state: GameState }) {
  const met = rules.characters.filter((c) => state.meta.characters[c.id]);
  const unknown = rules.characters.length - met.length;
  return (
    <div className="jump-body contacts">
      <p className="hint">{t("contacts.help")}</p>
      {met.length === 0 && <p>{t("contacts.empty")}</p>}
      {met.map((c) => {
        const level = trustLevel(state, rules, c.id);
        const deals = state.meta.characters[c.id]!.deals;
        const next = dealsToNext(state, rules, c.id);
        return (
          <article key={c.id} className={`contact faction-${c.faction}`}>
            <Portrait def={c} size={88} />
            <div className="contact-text">
              <div className="contact-head">
                <strong>{t(c.nameKey)}</strong>
                <span className="hint">
                  {t(c.roleKey)} · {t(`faction.${c.faction}`)}
                </span>
              </div>
              <p>{t(c.bioKey)}</p>
              <div className="trust">
                {[1, 2, 3, 4, 5].map((n) => (
                  <i key={n} className={n <= level ? "on" : ""} />
                ))}
                <span className="hint">
                  {t("contacts.trust", { level })} · {t("contacts.deals", { deals })} · {next === null ? t("contacts.max") : t("contacts.next", { deals: next })}
                </span>
              </div>
              {c.perks.length > 0 && (
                <ul className="contact-perks">
                  {c.perks.map((p, i) => (
                    <li key={i} className={p.trust <= level ? "on" : ""}>
                      {t(`contacts.perk.${p.kind}`, { trust: p.trust, value: Math.round(p.value * 100) })}
                    </li>
                  ))}
                </ul>
              )}
              <details>
                <summary>{t("contacts.stories")}</summary>
                {c.story.map((st) => {
                  const e = rules.story.find((x) => x.id === st.entry);
                  const open = state.story.log.some((l) => l.id === st.entry);
                  return e && open ? (
                    <div key={st.entry} className="contact-story">
                      <strong>{t(e.titleKey)}</strong>
                      <p>{t(e.bodyKey)}</p>
                    </div>
                  ) : (
                    <div key={st.entry} className="contact-story locked hint">
                      {t("contacts.storyLocked", { level: st.trust })}
                    </div>
                  );
                })}
              </details>
            </div>
          </article>
        );
      })}
      {unknown > 0 && met.length > 0 && <p className="hint">{t("contacts.unknown", { count: unknown })}</p>}
    </div>
  );
}

function Loot({ item }: { item: InboxItem }) {
  const loot = item.loot!;
  const mission = rules.missions.find((m) => m.id === loot.mission);
  const what = [
    ...Object.entries(loot.resources).map(([k, v]) => `${formatNumber(v)} ${t(`resource.${k}`)}`),
    ...loot.modules.map((m) => `${t(`module.${m.category}`)} (${t(`rarity.${m.rarity}`)})`),
    loot.stardust > 0 && `${loot.stardust} ${t("stardust.name")}`,
    loot.probeDiscount > 0 && t("loot.probe", { value: Math.round(loot.probeDiscount * 100) }),
    loot.buff && t(`inbox.buff.${loot.buff.kind}`, { factor: loot.buff.factor, place: "" }),
    loot.story && t("loot.story"),
  ].filter(Boolean).join(", ");
  return (
    <div className="settings-row inbox-entry">
      <div>
        <strong>{mission ? t(mission.nameKey) : t("expedition.title")}</strong>
        <div className="hint">{t("inbox.loot", { what })}</div>
      </div>
      <button onClick={() => update((s) => takeEvent(s, rules, item.id, {}, s.lastTickAt))}>{t("inbox.take.loot")}</button>
    </div>
  );
}

function Entry({ item, state }: { item: InboxItem; state: GameState }) {
  if (item.loot) return <Loot item={item} />;
  const def = eventDef(rules, item);
  if (!def) return null;
  const e = def.effect;
  const now = state.lastTickAt;
  const take = (choice: EventChoice = {}) => update((s) => takeEvent(s, rules, item.id, choice, s.lastTickAt));
  const can = (choice: EventChoice = {}) => canTakeEvent(state, rules, item.id, choice);
  const hours = item.expiresAt === null ? null : Math.max(0, (item.expiresAt - now) / 3_600_000);
  let actions: React.ReactNode;
  if (e.kind === "sellOre") {
    actions = [0.25, 0.5, 1].map((share) => (
      <button key={share} disabled={!can({ share })} onClick={() => take({ share })}>
        {t("inbox.sell", { share: Math.round(share * 100), credits: formatNumber(sellCredits(state, rules, def, state.resources[e.resource ?? "ore"].toNumber() * share)) })}
      </button>
    ));
  } else if (e.kind === "buy") {
    actions = [0.25, 0.5, 1].map((share) => (
      <button key={share} disabled={!can({ share })} onClick={() => take({ share })}>
        {t("inbox.buy", { share: Math.round(share * 100), credits: formatNumber(e.amount * share * e.price) })}
      </button>
    ));
  } else if (e.kind === "buff" && e.buff === "field") {
    const fields = [...new Set(Object.values(state.bays).flatMap((b) => (b.target ? [b.target] : [])))];
    actions = fields.map((f) => (
      <button key={f} disabled={!can({ target: f })} onClick={() => take({ target: f })}>
        {locationName(state, f)}
      </button>
    ));
  } else if (e.kind === "slotBonus") {
    actions = slotBonusTargets(state, rules).map((k) => (
      <button key={k} disabled={!can({ target: k })} onClick={() => take({ target: k })}>
        {t("inbox.slot", { kind: t(`generator.${state.bays[k]!.kind}`), slot: k.startsWith("ship:") ? t("inbox.ship") : k.split(":")[0]!.toUpperCase(), n: Number(k.split(":")[2]) + 1 })}
      </button>
    ));
  } else {
    actions = (
      <button disabled={!can()} onClick={() => take()}>
        {t(`inbox.take.${e.kind}`, { amount: formatNumber(item.amount) })}
      </button>
    );
  }
  return (
    <div className="settings-row inbox-entry">
      {def.character && <Who id={def.character} state={state} />}
      <div className="inbox-text">
        <strong>{t(def.titleKey)}</strong>
        <div className="hint">{t(def.bodyKey, { amount: formatNumber(item.amount) })}</div>
        {hours !== null && <div className="hint">{t("inbox.expires", { hours: hours < 1 ? "<1" : Math.floor(hours) })}</div>}
      </div>
      <div className="row">
        {actions}
        <button className="link" onClick={() => update((s) => dismissEvent(s, item.id))}>
          {t("inbox.dismiss")}
        </button>
      </div>
    </div>
  );
}
