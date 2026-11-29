import { describe, expect, it } from "vitest";
import {
  ACCIONS,
  PERFILS,
  PERFILS_DATA,
  SITUACIONS,
  ZONES,
  avancaTorn,
  estatInicial,
  satisfaccio,
  simula,
  type Proposta,
} from "../src";

const concertNit: Proposta = {
  titol: "Concert a Ricard Vinyes",
  zonaId: "universitat",
  franja: "nit",
  accions: [{ accioId: "concert", intensitat: 1 }],
};

describe("motor de convivència", () => {
  it("és determinista", () => {
    const a = simula(estatInicial(), concertNit).informe;
    const b = simula(estatInicial(), concertNit).informe;
    expect(a).toEqual(b);
  });

  it("no modifica l'estat d'entrada", () => {
    const e = estatInicial();
    const copia = structuredClone(e);
    simula(e, concertNit);
    expect(e).toEqual(copia);
  });

  it("una mateixa decisió afecta de manera desigual: el concert agrada als joves i molesta la gent gran", () => {
    const { impactes } = simula(estatInicial(), concertNit).informe;
    const joves = impactes.find((i) => i.perfilId === "joves")!;
    const grans = impactes.find((i) => i.perfilId === "gent_gran")!;
    expect(joves.delta).toBeGreaterThan(0);
    expect(grans.delta).toBeLessThan(0);
    expect(grans.motius[0]?.font).toBe("soroll");
  });

  it("la satisfacció sempre és entre 0 i 100", () => {
    const extrem = { soroll: 100, neteja: 0, seguretat: 0, activitat: 0, accessibilitat: 0, comerc: 0 };
    for (const p of PERFILS) {
      const s = satisfaccio(p, extrem, -500);
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(100);
    }
  });

  it("limita la intensitat que proposi la IA", () => {
    const { informe } = simula(estatInicial(), {
      ...concertNit,
      accions: [{ accioId: "concert", intensitat: 9 }],
    });
    expect(informe.proposta.accions[0]?.intensitat).toBe(1.5);
    expect(informe.avisos.length).toBeGreaterThan(0);
  });

  it("ignora accions desconegudes en lloc de petar", () => {
    const { informe } = simula(estatInicial(), {
      ...concertNit,
      accions: [{ accioId: "aeroport", intensitat: 1 }],
    });
    expect(informe.proposta.accions).toHaveLength(0);
    expect(informe.avisos[0]).toMatch(/desconeguda/);
  });

  it("tancar terrasses desplaça l'activitat a la zona veïna el torn següent", () => {
    const e0 = estatInicial();
    const { estat: e1, informe } = simula(e0, SITUACIONS[0]!.opcions[0]!);
    expect(informe.efectesRetardats).toHaveLength(1);
    const desti = informe.efectesRetardats[0]!.zonaId;
    expect(desti).toBe("cappont");

    const sorollAbans = e1.zones[desti].indicadors.nit.soroll;
    const { estat: e2, aplicats } = avancaTorn(e1);
    expect(aplicats).toHaveLength(1);
    expect(e2.zones[desti].indicadors.nit.soroll).toBeGreaterThan(sorollAbans);
    expect(e2.pendents).toHaveLength(0);
  });

  it("els motius expliquen el canvi de satisfacció", () => {
    const { impactes } = simula(estatInicial(), concertNit).informe;
    for (const i of impactes) {
      const suma = i.motius.reduce((a, m) => a + m.punts, 0);
      expect(Math.abs(suma - i.delta)).toBeLessThan(1);
    }
  });

  it("cap opció preparada és gratis i bona per a tothom (no hi ha resposta perfecta)", () => {
    for (const s of SITUACIONS) {
      for (const o of s.opcions) {
        const { impactes, cost } = simula(estatInicial(), o).informe;
        const algunPerd = impactes.some((i) => i.delta < 0);
        // Si ningú hi perd, el preu és el pressupost que no es gasta en una altra cosa.
        expect(algunPerd || cost >= 50, `${s.id} / ${o.titol}`).toBe(true);
      }
    }
  });

  it("acceptar depèn del canvi, no del nivell absolut", () => {
    // Als Camps Elisis de nit la Laia parteix d'una seguretat baixa; si millora, ha d'acceptar.
    const { impactes } = simula(estatInicial(), {
      titol: "Llum",
      zonaId: "cappont",
      franja: "nit",
      accions: [{ accioId: "il_luminacio", intensitat: 1 }],
    }).informe;
    const laia = impactes.find((i) => i.perfilId === "dones")!;
    expect(laia.delta).toBeGreaterThan(0);
    expect(laia.accepta).toBe(true);
  });

  it("retirar bancs tranquil·litza alguns veïns però expulsa qui no té on anar i qui necessita seure", () => {
    const { impactes } = simula(estatInicial(), {
      titol: "Bancs antiacampada",
      zonaId: "rambla_ferran_estacio",
      franja: "sempre",
      accions: [{ accioId: "retirar_bancs", intensitat: 1 }],
    }).informe;
    const delta = (id: string) => impactes.find((i) => i.perfilId === id)!.delta;
    expect(delta("sense_llar")).toBeLessThan(-5);
    expect(delta("gent_gran")).toBeLessThan(0);
    expect(delta("sense_llar")).toBeLessThan(delta("veinat"));
  });

  it("tots els col·lectius tenen persona, interessos que defensen i presència a cada barri", () => {
    for (const p of PERFILS) {
      const d = PERFILS_DATA[p];
      expect(d.defensa.length).toBeGreaterThan(0);
      expect(d.persona.matisos.length).toBeGreaterThan(0);
      for (const z of ZONES) {
        expect(estatInicial().zones[z].presencia.dia[p]).toBeGreaterThanOrEqual(0);
        expect(estatInicial().zones[z].presencia.nit[p]).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("totes les accions del catàleg tenen algun efecte i cost positiu", () => {
    for (const a of ACCIONS) {
      expect(a.cost).toBeGreaterThan(0);
      expect(Object.keys(a.efectes).length + Object.keys(a.modificadorsPerfil ?? {}).length).toBeGreaterThan(0);
    }
  });

  it("totes les zones tenen dades completes", () => {
    const e = estatInicial();
    for (const z of ZONES) {
      for (const p of PERFILS) {
        expect(e.zones[z].presencia.dia[p]).toBeTypeOf("number");
        expect(e.zones[z].presencia.nit[p]).toBeTypeOf("number");
      }
    }
  });
});

describe("mediació", () => {
  it("aplica canvis i ignora accions desconegudes", async () => {
    const { aplicaCanvis } = await import("../src");
    const p = aplicaCanvis(concertNit, [
      { tipus: "ajustar", accioId: "concert", intensitat: 0.6 },
      { tipus: "afegir", accioId: "neteja_intensiva" },
      { tipus: "afegir", accioId: "inventada" },
    ]);
    expect(p.accions).toEqual([
      { accioId: "concert", intensitat: 0.6 },
      { accioId: "neteja_intensiva", intensitat: 1 },
    ]);
    expect(aplicaCanvis(p, [{ tipus: "treure", accioId: "concert" }]).accions).toHaveLength(1);
  });
});

describe("presentar a la Paeria", () => {
  it("tancar terrasses no té prou suport i diu a qui cal convèncer", async () => {
    const { avaluaPresentacio } = await import("../src");
    const e = estatInicial();
    const { informe } = simula(e, SITUACIONS[0]!.opcions[0]!);
    const p = avaluaPresentacio(e, informe);
    expect(p.presentable).toBe(false);
    expect(p.consensOk).toBe(false);
    expect(p.faltaConvencer[0]).toBe("joves");
  });

  it("una proposta amb prou consens i cost assumible es pot presentar", async () => {
    const { avaluaPresentacio } = await import("../src");
    const e = estatInicial();
    const { informe } = simula(e, {
      titol: "Llum als camins",
      zonaId: "cappont",
      franja: "nit",
      accions: [{ accioId: "il_luminacio", intensitat: 1 }],
    });
    const p = avaluaPresentacio(e, informe);
    expect(p).toMatchObject({ presentable: true, consensOk: true, costOk: true });
  });

  it("una proposta massa cara no es pot presentar", async () => {
    const { avaluaPresentacio } = await import("../src");
    const e = estatInicial();
    const { informe } = simula(e, {
      titol: "Tot alhora",
      zonaId: "centre_historic",
      franja: "dia",
      accions: [
        { accioId: "pacificar_transit", intensitat: 1.5 },
        { accioId: "espai_joves", intensitat: 1.5 },
      ],
    });
    expect(avaluaPresentacio(e, informe).costOk).toBe(false);
  });
});

describe("barris", () => {
  const dins = ([x, y]: [number, number], pol: [number, number][]) => {
    let c = false;
    for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
      const [xi, yi] = pol[i]!;
      const [xj, yj] = pol[j]!;
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };

  it("cada lloc conegut és dins del seu barri", async () => {
    const { LLOCS, ZONES_DATA } = await import("../src");
    for (const l of Object.values(LLOCS)) {
      expect(dins(l.coordenades, ZONES_DATA[l.zonaId].poligon), l.nom).toBe(true);
    }
  });

  it("cada barri té polígon tancat i el desplaçament apunta a un altre barri", () => {
    const e = estatInicial();
    for (const z of ZONES) {
      const p = e.zones[z].poligon;
      expect(p.length).toBeGreaterThan(3);
      expect(p[0]).toEqual(p[p.length - 1]);
      expect(e.zones[z].zonaDesplacament).not.toBe(z);
    }
  });
});

describe("diagnosi de barri", () => {
  it("de nit a Universitat hi ha conflicte: els joves bé, la gent gran malament pel soroll", async () => {
    const { diagnosiZona } = await import("../src");
    const d = diagnosiZona(estatInicial(), "universitat", "nit");
    const rosa = d.perfils.find((p) => p.perfilId === "gent_gran")!;
    const pau = d.perfils.find((p) => p.perfilId === "joves")!;
    expect(pau.satisfaccio).toBeGreaterThan(rosa.satisfaccio + 25);
    expect(rosa.preocupacions[0]).toBe("soroll");
    expect(d.conflicte).toBeGreaterThan(30);
  });

  it("un barri residencial tranquil de nit no castiga la gent gran per falta de vida al carrer", async () => {
    const { diagnosiZona } = await import("../src");
    const d = diagnosiZona(estatInicial(), "pardinyes", "nit");
    const rosa = d.perfils.find((p) => p.perfilId === "gent_gran")!;
    expect(rosa.satisfaccio).toBeGreaterThan(60);
    expect(rosa.preocupacions).not.toContain("activitat");
  });
});

describe("partida", () => {
  it("detecta alertes a partir de les dades i és determinista", async () => {
    const { detectaAlertes } = await import("../src");
    const a = detectaAlertes(estatInicial());
    expect(a.length).toBeGreaterThan(0);
    expect(detectaAlertes(estatInicial())).toEqual(a);
    expect(a.some((x) => x.id === "universitat:nit" && x.tipus === "conflicte")).toBe(true);
    expect(a.some((x) => x.zonaId === "mariola")).toBe(true);
  });

  it("els casos preparats surten primer i desapareixen quan es resolen", async () => {
    const { alertesPartida, SITUACIONS } = await import("../src");
    const a = alertesPartida(estatInicial(), []);
    expect(a.slice(0, SITUACIONS.length).every((x) => x.situacioId)).toBe(true);
    const b = alertesPartida(estatInicial(), ["universitat:nit"]);
    expect(b.some((x) => x.id === "universitat:nit")).toBe(false);
  });

  it("una bona decisió fa desaparèixer o baixar l'alerta del barri", async () => {
    const { detectaAlertes } = await import("../src");
    const abans = detectaAlertes(estatInicial()).find((x) => x.id === "cappont:nit")!;
    const { estat } = simula(estatInicial(), SITUACIONS[1]!.opcions[2]!); // llum i mediadors als Camps Elisis
    const despres = detectaAlertes(estat).find((x) => x.id === "cappont:nit");
    expect(!despres || despres.gravetat < abans.gravetat).toBe(true);
  });

  it("el balanç diu a qui has ajudat i a qui has deixat enrere", async () => {
    const { balancMandat } = await import("../src");
    const { estat } = simula(estatInicial(), SITUACIONS[0]!.opcions[0]!); // tancar terrasses
    const b = balancMandat(estatInicial(), estat);
    // Tancar terrasses: la gent gran hi guanya; el comerç i els joves hi perden.
    expect(b.perfils.find((p) => p.perfilId === b.mesOblidat)!.delta).toBeLessThan(0);
    expect(["comerciants", "joves"]).toContain(b.mesOblidat);
    expect(b.perfils.find((p) => p.perfilId === "gent_gran")!.delta).toBeGreaterThan(0);
    expect(b.perfils).toHaveLength(PERFILS.length);
  });
});

describe("varietat d'alertes", () => {
  it("entre les alertes detectades no repeteix el mateix problema i manté la més greu", async () => {
    const { alertesPartida } = await import("../src");
    const a = alertesPartida(estatInicial(), []).filter((x) => !x.situacioId);
    const tipus = a.map((x) => `${x.perfilId}:${x.preocupacio}`);
    expect(new Set(tipus).size).toBe(tipus.length);
    expect(a[0]?.id).toBe("mariola:nit");
  });
});

describe("participació i transparència", () => {
  const base = (n: number, autor = "u1") => ({
    id: `q${n}`,
    autor,
    zonaId: "universitat" as const,
    franja: "nit" as const,
    tema: "soroll" as const,
    text: "Hi ha molt soroll de les terrasses fins tard.",
    moment: 1_000_000 + n,
  });

  it("una queixa compta i mou l'indicador només una mica", async () => {
    const { registraQueixa, PES_QUEIXA } = await import("../src");
    const e = estatInicial();
    const { estat, queixa } = registraQueixa(e, [], base(1));
    expect(queixa.estat).toBe("comptada");
    expect(estat.zones.universitat.indicadors.nit.soroll).toBe(e.zones.universitat.indicadors.nit.soroll + PES_QUEIXA);
  });

  it("una persona, una veu: la mateixa queixa dues vegades no compta", async () => {
    const { registraQueixa } = await import("../src");
    const r1 = registraQueixa(estatInicial(), [], base(1));
    const r2 = registraQueixa(r1.estat, [r1.queixa], base(2));
    expect(r2.queixa.estat).toBe("repetida");
    expect(r2.estat).toEqual(r1.estat);
  });

  it("una onada de queixes iguals en poc temps queda en revisió fins que la Paeria la valida", async () => {
    const { registraQueixa, resolRevisio, ONADA_LLINDAR } = await import("../src");
    let e = estatInicial();
    const qs = [] as ReturnType<typeof registraQueixa>["queixa"][];
    for (let i = 0; i < ONADA_LLINDAR + 2; i++) {
      const r = registraQueixa(e, qs, base(i, `nou${i}`));
      e = r.estat;
      qs.push(r.queixa);
    }
    expect(qs.filter((q) => q.estat === "comptada")).toHaveLength(ONADA_LLINDAR - 1);
    const enRevisio = qs.filter((q) => q.estat === "en_revisio");
    expect(enRevisio.length).toBe(3);
    const abans = e.zones.universitat.indicadors.nit.soroll;
    const v = resolRevisio(e, enRevisio[0]!, true);
    expect(v.queixa.estat).toBe("comptada");
    expect(v.estat.zones.universitat.indicadors.nit.soroll).toBeGreaterThan(abans);
    const d = resolRevisio(e, enRevisio[1]!, false);
    expect(d.queixa.estat).toBe("descartada");
    expect(d.estat).toEqual(e);
  });

  it("amb poca gent d'un col·lectiu, les dades no es mostren", async () => {
    const { respostesSimulades, dadesSuficients } = await import("../src");
    const e = estatInicial();
    expect(dadesSuficients(respostesSimulades(e, "cappont", "nit", "joves"))).toBe(true);
    expect(dadesSuficients(respostesSimulades(e, "cappont", "nit", "comerciants"))).toBe(false);
  });

  it("el resum de queixes posa primer el tema que més pesa", async () => {
    const { resumQueixes } = await import("../src");
    const r = resumQueixes(estatInicial(), [], "universitat", "nit");
    expect(r[0]?.tema).toBe("soroll");
  });
});

describe("vista general", () => {
  it("la satisfacció d'un barri no depèn de cap botó de dia o nit", async () => {
    const { diagnosiGeneral } = await import("../src");
    const d = diagnosiGeneral(estatInicial(), "universitat");
    expect(d.satisfaccio).toBeGreaterThan(0);
    expect(d.satisfaccio).toBeLessThan(100);
  });

  it("a Universitat el conflicte principal és entre els joves i qui hi viu, pel soroll", async () => {
    const { diagnosiGeneral } = await import("../src");
    const c = diagnosiGeneral(estatInicial(), "universitat").conflictePrincipal!;
    expect(c.alt).toBe("joves");
    expect(["veinat", "gent_gran"]).toContain(c.baix);
    expect(c.tema).toBe("soroll");
  });

  it("la nota de la ciutat va de 0 a 100 i puja amb una bona proposta", async () => {
    const { notaCiutat, aplicaPropostes } = await import("../src");
    const e = estatInicial();
    const n0 = notaCiutat(e);
    expect(n0).toBeGreaterThan(0);
    expect(n0).toBeLessThan(100);
    const e1 = aplicaPropostes(e, [SITUACIONS[1]!.opcions[2]!]); // llum i mediadors als Camps Elisis
    expect(notaCiutat(e1)).toBeGreaterThan(n0);
  });

  it("activar i desactivar propostes al joc és reversible", async () => {
    const { aplicaPropostes } = await import("../src");
    const e = estatInicial();
    const p = SITUACIONS[0]!.opcions[0]!;
    expect(aplicaPropostes(e, [])).toEqual(e);
    expect(aplicaPropostes(e, [p])).not.toEqual(e);
  });

  it("els vots simulats reflecteixen el consens del motor", async () => {
    const { votsSimulats } = await import("../src");
    const llum = votsSimulats(estatInicial(), SITUACIONS[1]!.opcions[2]!);
    const terrasses = votsSimulats(estatInicial(), SITUACIONS[0]!.opcions[0]!);
    expect(llum.favor).toBeGreaterThan(llum.contra);
    expect(terrasses.contra).toBeGreaterThan(terrasses.favor);
  });
});

describe("abast de ciutat", () => {
  it("una proposta per a tota la ciutat canvia tots els barris", async () => {
    const { aplicaProposta } = await import("../src");
    const e = estatInicial();
    const p = { titol: "Més llum a tota la ciutat", zonaId: "centre_historic" as const, franja: "nit" as const, abast: "ciutat" as const, accions: [{ accioId: "il_luminacio", intensitat: 1 }] };
    const e2 = aplicaProposta(e, p);
    for (const z of ZONES) expect(e2.zones[z].indicadors.nit.seguretat).toBeGreaterThan(e.zones[z].indicadors.nit.seguretat);
  });

  it("una proposta de barri només canvia aquell barri", async () => {
    const { aplicaProposta } = await import("../src");
    const e = estatInicial();
    const e2 = aplicaProposta(e, { titol: "Llum", zonaId: "mariola", franja: "nit", accions: [{ accioId: "il_luminacio", intensitat: 1 }] });
    expect(e2.zones.cappont).toEqual(e.zones.cappont);
    expect(e2.zones.mariola).not.toEqual(e.zones.mariola);
  });
});

describe("franja sempre", () => {
  it("s'aplica de dia i de nit, i el cost es paga una vegada", async () => {
    const { simula } = await import("../src");
    const e = estatInicial();
    const p = { titol: "Neteja", zonaId: "pardinyes" as const, franja: "sempre" as const, accions: [{ accioId: "neteja_intensiva", intensitat: 1 }] };
    const { estat, informe } = simula(e, p);
    expect(estat.zones.pardinyes.indicadors.dia.neteja).toBeGreaterThan(e.zones.pardinyes.indicadors.dia.neteja);
    expect(estat.zones.pardinyes.indicadors.nit.neteja).toBeGreaterThan(e.zones.pardinyes.indicadors.nit.neteja);
    expect(estat.pressupostGastat).toBe(informe.cost);
    expect(informe.proposta.franja).toBe("sempre");
    expect(informe.consens).toBeGreaterThanOrEqual(0);
  });
});

describe("col·lectius i eixos del repte", () => {
  it("cada eix del repte té com a mínim un col·lectiu que el defensa", async () => {
    const { EIXOS, PERFILS_DATA } = await import("../src");
    for (const eix of EIXOS) {
      const qui = PERFILS.filter((p) => PERFILS_DATA[p].eixos.includes(eix));
      expect(qui.length, eix).toBeGreaterThan(0);
    }
  });

  it("cada col·lectiu té persona, matisos, què defensa i eixos", async () => {
    const { PERFILS_DATA } = await import("../src");
    for (const p of PERFILS) {
      const d = PERFILS_DATA[p];
      expect(d.persona.matisos.length, p).toBeGreaterThanOrEqual(2);
      expect(d.defensa.length, p).toBeGreaterThanOrEqual(2);
      expect(d.eixos.length, p).toBeGreaterThanOrEqual(1);
    }
  });

  it("cap col·lectiu és invisible: tots tenen prou respostes en algun barri", async () => {
    const { respostesSimulades, dadesSuficients } = await import("../src");
    const e = estatInicial();
    for (const p of PERFILS) {
      const visible = ZONES.some((z) => (["dia", "nit"] as const).some((f) => dadesSuficients(respostesSimulades(e, z, f, p))));
      expect(visible, p).toBe(true);
    }
  });

  it("una pista oberta és el que més agrada als adolescents", () => {
    const { impactes } = simula(estatInicial(), {
      titol: "Pista als Instituts",
      zonaId: "instituts",
      franja: "dia",
      accions: [{ accioId: "pista_esportiva", intensitat: 1 }],
    }).informe;
    const millor = [...impactes].sort((a, b) => b.delta - a.delta)[0]!;
    expect(millor.perfilId).toBe("adolescents");
  });

  it("el carril bici té un dilema: hi guanya qui va a peu o en bici i hi perd el comerç", () => {
    const { impactes } = simula(estatInicial(), {
      titol: "Carril bici a la Rambla Ferran",
      zonaId: "rambla_ferran_estacio",
      franja: "dia",
      accions: [{ accioId: "carril_bici_bus", intensitat: 1 }],
    }).informe;
    const d = (id: string) => impactes.find((i) => i.perfilId === id)!.delta;
    expect(d("mobilitat_activa")).toBeGreaterThan(0);
    expect(d("comerciants")).toBeLessThan(0);
  });

  it("la mediació agrada més a les entitats que la policia", () => {
    const amb = (accioId: string) =>
      simula(estatInicial(), { titol: accioId, zonaId: "universitat", franja: "nit", accions: [{ accioId, intensitat: 1 }] })
        .informe.impactes.find((i) => i.perfilId === "entitats")!.delta;
    expect(amb("taula_convivencia")).toBeGreaterThan(amb("patrulla_policial"));
  });
});
