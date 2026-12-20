Hier sind meine Antworten auf docs/roadmap.md: Abschnitt 1.3, Spielfluss und
alle "Offenen Fragen an Julian". Falls ein Teil davon (Abschnitt A) schon
umgesetzt ist, prüf nur, ob er so stimmt, und mach mit dem Rest weiter.

ABLAUF
1. Trag meine Entscheidungen zuerst in docs/roadmap.md ein: Markiere die offenen
   Fragen als beantwortet und passe die Roadmap-Punkte R1–R20 und die Pakete
   M7–M11 daran an.
2. Passe CLAUDE.md an, wo eine Regel durch meine Antworten nicht mehr stimmt.
3. Zeig mir einen kurzen Plan für M7 und fang erst danach an. Arbeite die
   Pakete einzeln ab, mit grünen Tests und einer eigenen Save-Migration samt
   Fixture pro Version.

Wo meine Antworten der Roadmap widersprechen, gelten MEINE Antworten.

====================================================================
A. ANTWORTEN AUF ABSCHNITT 1.3 (Regelverstöße, Design-Bugs, Architektur)

A1 Rechenkerne
- Rechenkerne verkürzen die Flugzeit der Sonde vom Schiff zum Access Point,
  beschleunigen also die Bauplan-Forschung.
- Sie bleiben ein Booster: Jeder Knoten ist auch ohne Kerne erreichbar.
  Die Verkürzung wird gedeckelt (Vorschlag: höchstens 50 % der Flugzeit).
- Kerne aus Aurex-Aufträgen dürfen nur hierfür genutzt werden, nicht für den
  Tagesboost (wie B14).

A2 Lagergröße
- EIN Container hält ca. 45 Minuten, bis er voll ist. Rechne die Werte aus der
  tatsächlichen Förderung neu und zeig mir die Rechnung.
- Die Kapazität skaliert mit der Förderung der Station, damit die 45 Minuten
  auch im Late Game ungefähr gelten.
- Ist das Lager voll, greift der Überlauf-Export (siehe C3).

A3 Events und Aufträge (ersetzt B10 und den Vorschlag "nichts verfällt")
- Neue Angebote haben eine erste Frist, in der man annimmt oder ablehnt. Die
  Frist ist großzügig, weil es ein Backseat-Game ist.
- Angenommene Aufträge laufen NIE ab.
- Ein angenommener Auftrag kann jederzeit gegen Kosten abgebrochen werden.
- Höchstens 5 Aufträge gleichzeitig.
- Regel in CLAUDE.md anpassen: "Angebote dürfen ablaufen, angenommene
  Aufträge nie."

A4 Reisekosten (ersetzt B2/R15)
- Die Forschung erhöht den Treibstoff NICHT mehr (perTech fällt weg).
- Stattdessen zählt das Schiffsgewicht: mehr Solarpaneele, Überlebensabteile,
  Miner im Hangar usw. machen das Schiff schwerer, und schwerer heißt mehr
  Treibstoff pro Reise.
- Gewicht und aktuelle Reisekosten stehen in der Schiffskonfiguration.
- Die Reisekosten wachsen langsamer als das Einkommen, damit sich Ausbau nie
  wie eine Strafe anfühlt.
- Soft-Lock-Schutz: Der Spieler darf nie an einem Feld festsitzen. Ein Ausweg
  muss immer existieren, z. B. eine langsame Notreise ohne Treibstoff.

A5 Ressourcen-Budget (ersetzt B16 und Frage 11)
- Die alte Grenze in CLAUDE.md ist veraltet. Das Spiel darf so viel RAM und
  CPU nutzen, wie es für flüssiges Spielen ohne Lags braucht.
- Der Standard bleibt bei 60 fps.
- Ist das Fenster minimiert oder nicht im Fokus, drosselt das Spiel weiter
  stark. Die 3D-Ansicht pausiert das Rendern, wenn sich nichts bewegt.
- syncWorld kommt aus dem heißen Pfad heraus (R17), weil das reine
  Verschwendung ist.

A6 Texte
- Alle veralteten Texte (1.3 Nr. 6) an die gewählte Story anpassen (siehe C1).

A7 Architektur (1.3 Nr. 7–11)
- Du darfst alle Code- und Architekturentscheidungen so treffen, wie du es für
  richtig hältst, damit ein sauberes und fehlerfreies Ergebnis entsteht.
  Größere Umbauten zeigst du vorher kurz als Plan.
- Spielstände dürfen nie kaputtgehen: immer Migration mit Fixture.

====================================================================
B. SPIELFLUSS

B1 Start-Softlock (R1) hat höchste Priorität
- Umsetzen wie in Spec 7.1: Am Access Point wird gratis getankt, dazu die
  Starthilfe von Aurex. Die Starthilfe greift nur bei 0 Drohnen und lässt
  sich nicht ausnutzen.
- Der Test über 500 Seeds × alle Schwierigkeiten × Alpha/Beta ist Pflicht.

B2 Felder (Alpha, Beta usw.)
- Zu Beginn kosten alle Felder gleich viel. Mit jedem gekauften Feld steigen
  die Kosten.
- Der Ertragswert ist nicht mehr fest, sondern wird zufällig erzeugt, in
  einem sinnvollen Bereich (Vorschlag 70–140 % des Basiswerts). Es gibt gute
  und schlechte Felder, aber keine extremen Ausreißer.
- Der Zufall ist seeded, der Wert wird im Spielstand gespeichert.
- Der Ertragswert wird erst durch die Vermessung sichtbar.
- Felder mit Kristallen oder Gefahr (Epsilon) behalten ihren Typ. Nur der
  Ertragsfaktor wird zufällig.

====================================================================
C. ANTWORTEN AUF DIE OFFENEN FRAGEN

C1 Story (Frage 1)
- Variante A "Das Echo" als Hauptbogen, dazu der trockene Bordcomputer TALLY
  aus Variante C als Stimme.
- Umsetzung über R18. Jeder Eintrag hat höchstens 50 Wörter.

C2 Reihenfolge (Frage 2)
- Ja, das Sprungtor (M5/M8) kommt vor den Expeditionen. Passe die Reihenfolge
  in CLAUDE.md an.

C3 Überlauf (Frage 3)
- Automatischer Export zu 40 % des Grundpreises, wie in Spec 7.2. Ohne
  Schalter.
- Zusammen mit A2: Der Container hält ca. 45 Minuten, danach geht der
  Überschuss in den Export. Die Drohnen pausieren nie.

C4 Sternenstaub (Frage 4): beides
- Feste Schwellen-Boni wie in Spec 7.3 (50 / 100 / 200 / 400) UND ein kleiner
  Laden, in dem man Sternenstaub für permanente Boni ausgibt.
- WICHTIG: Ausgeben darf den Produktionsbonus nicht senken. Bonus und
  Schwellen richten sich nach dem INSGESAMT verdienten Sternenstaub, der Laden
  zieht vom aktuellen Guthaben ab. So muss man sich nicht zwischen Kaufen und
  Bonus entscheiden.

C5 Was einen Sprung überlebt (Frage 5)
- Sternenstaub, Statistiken, Claude-Daten, Einstellungen
- dazu die eingebauten Schiffsmodule
- dazu Schiffsfarben und Optik

C6 Wachstum nach dem Plateau (Frage 6): beides
- Drohnen-Generationen (R6): Ein voller Slot lässt sich zu Mk II und Mk III
  aufrüsten, ebenso Raffinerien und Solarpaneele.
- Zusätzlich gibt es gelegentlich neue Slots über Forschung bzw. Prestige.
- Achte auf Zahlenexplosion (6.2): Der Faktor pro Generation bleibt moderat,
  der Sternenstaub-Bonus additiv. Der Test "10 Prestiges < 1e15/s" ist
  Pflicht.

C7 Aufräumen (Fragen 7 und 9)
- Energieverteiler umbauen wie B6: Bonus pro Einheit statt pro Slot.
- Kristalle werden hauptsächlich Forschungswährung (Bauplan-Knoten höherer
  Stufen, Sprungtor-Segmente, Mk-Aufrüstungen). Der Verkaufspreis sinkt
  deutlich. Neues Balancing mit Rechnung.
- Lagermiete und Besucher-Dienste bleiben, wie sie sind (nicht streichen).

C8 Expeditionen (Frage 8)
- Expeditionen fliegen mit einem eigenen Expeditionsschiff, das man über
  Forschung freischaltet. Das Hauptschiff baut währenddessen weiter ab.

C9 Forschung (Frage 10)
- Der Bauplan-Baum bleibt das Forschungssystem. Rechenkerne beschleunigen ihn
  (A1), Kristalle bezahlen ihn mit (C7).
- Ein zusätzliches Labor mit Prozent-Forschung (R5) erst einmal NICHT bauen.
  Schlag es später vor, falls der Baum nach M8 zu wenig Wachstum liefert.

C10 Schwierigkeit (Frage 12)
- Die Schwierigkeit wird bei jedem Sprung neu gewählt, zusammen mit der Wahl
  des Zielsystems (R20).

====================================================================
D. REIHENFOLGE

Halte dich an die Pakete aus der Roadmap, angepasst an meine Antworten:
- M7 Fundament: B1 Softlock, A4 Reisekosten, C3/A2 Lager und Export,
  R4 Zielleiste, R13 Geometrie im Core, R19 Flow-Test mit Fixtures.
  Dazu A1, A3, A5, B2 und C7 (Energieverteiler).
- M8 Sprungtor: R3 mit C4 und C5, R11-Basis, R18 Story (C1), R20 mit C10.
- M9 Wachstum: C6 (Generationen und Slots), C7 (Kristalle), R14 Komfort.
- M10 Expeditionen und Events: R8 mit A3, R9 mit C8, R16, R10.
- M11 Statistiken und Achievements: R11-Ansicht, R12.

Zeig mir vor M7 einen kurzen Plan, vor allem die Rechnung zur Lagergröße (A2),
die Formel für die Reisekosten (A4) und das neue Kristall-Balancing (C7).
