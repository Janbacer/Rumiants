import { LLEIDA_CENTRE, ZONES, diagnosiGeneral, type EstatCiutat, type Lloc, type ZoneId } from "@mangala/engine";
import mapboxgl from "mapbox-gl";
import maplibregl, { type GeoJSONSource, type Map as MLMap } from "maplibre-gl";
import { useEffect, useRef } from "react";
import { menysMoviment, surt } from "../anim";
import { colorConflicte, colorDelta, colorSatisfaccio } from "../colors";

/**
 * Mapa 3D de Lleida per barris (vista general, sense dia/nit).
 *
 * - "satisfaccio": cada barri pintat per la satisfacció mitjana.
 * - "conflicte": per la distància entre el col·lectiu més i menys satisfet.
 * - "comparacio": per la diferència amb la ciutat de referència (la real).
 *
 * Amb MAPBOX_TOKEN fa servir Mapbox Standard; si no, MapLibre + OpenFreeMap (gratuït).
 */
export const MAPBOX_TOKEN: string | undefined = import.meta.env.MAPBOX_TOKEN || undefined;
const AMB_MAPBOX = Boolean(MAPBOX_TOKEN);

export type VistaMapa = "satisfaccio" | "conflicte" | "comparacio";

const LIMITS: [[number, number], [number, number]] = [
  [0.58, 41.585],
  [0.665, 41.648],
];
const ESTIL_LLIURE = "https://tiles.openfreemap.org/styles/positron";

/** Barris amb el centre molt a prop: separem les etiquetes perquè no se solapin. */
const ANCORA_ETIQUETA: Partial<Record<ZoneId, "left" | "right" | "top" | "bottom">> = {
  universitat: "right",
  centre_historic: "top",
  rambla_ferran_estacio: "left",
};

function colorBarri(estat: EstatCiutat, id: ZoneId, vista: VistaMapa, ref?: EstatCiutat): string {
  const d = diagnosiGeneral(estat, id);
  if (vista === "conflicte") return colorConflicte(d.conflicte);
  if (vista === "comparacio" && ref) return colorDelta(d.satisfaccio - diagnosiGeneral(ref, id).satisfaccio);
  return colorSatisfaccio(d.satisfaccio);
}

function geojsonBarris(
  estat: EstatCiutat,
  sel: ZoneId | null,
  vista: VistaMapa,
  ref?: EstatCiutat,
): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: ZONES.map((id) => ({
      type: "Feature",
      id: ZONES.indexOf(id),
      properties: { id, color: colorBarri(estat, id, vista, ref), sel: id === sel ? 1 : 0 },
      geometry: { type: "Polygon", coordinates: [estat.zones[id].poligon] },
    })),
  };
}

type RGB = [number, number, number];
const llegeixRGB = (c: string): RGB | null => {
  const m = c.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
};
const barreja = (a: RGB, b: RGB, k: number) =>
  `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * k)).join(", ")})`;

function afegeixCapes(map: MLMap, dades: GeoJSON.FeatureCollection) {
  const slot = AMB_MAPBOX ? { slot: "middle" } : {};
  const brillaFons = AMB_MAPBOX ? { "fill-emissive-strength": 1 } : {};
  const brillaVora = AMB_MAPBOX ? { "line-emissive-strength": 1 } : {};
  if (!AMB_MAPBOX && !map.getLayer("edificis-3d")) {
    const primeraEtiqueta = map.getStyle().layers.find((l) => l.type === "symbol")?.id;
    map.addLayer(
      {
        id: "edificis-3d",
        type: "fill-extrusion",
        source: "openmaptiles",
        "source-layer": "building",
        minzoom: 13,
        paint: {
          "fill-extrusion-color": "#d9dde3",
          "fill-extrusion-height": ["coalesce", ["get", "render_height"], 10],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
          "fill-extrusion-opacity": 0.85,
        },
      },
      primeraEtiqueta,
    );
  }
  if (map.getSource("barris")) return;
  map.addSource("barris", { type: "geojson", data: dades });
  map.addLayer({
    id: "barris-fons",
    type: "fill",
    source: "barris",
    ...slot,
    paint: {
      "fill-color": ["get", "color"],
      "fill-opacity": ["case", ["==", ["get", "sel"], 1], 0.62, 0.46],
      ...brillaFons,
    },
  } as maplibregl.FillLayerSpecification);
  map.addLayer({
    id: "barris-vora",
    type: "line",
    source: "barris",
    ...slot,
    paint: {
      "line-color": ["case", ["==", ["get", "sel"], 1], "#ffffff", ["get", "color"]],
      "line-width": ["case", ["==", ["get", "sel"], 1], 4, 1.5],
      "line-opacity": 0.95,
      ...brillaVora,
    },
  } as maplibregl.LineLayerSpecification);
}

export function Mapa(props: {
  estat: EstatCiutat;
  /** Ciutat amb què es compara (vista "comparacio"). */
  referencia?: EstatCiutat;
  vista: VistaMapa;
  zonaSel: ZoneId | null;
  lloc: Lloc | null;
  onZona: (z: ZoneId) => void;
  /** Mapa decoratiu de fons (portada): sense interacció i girant a poc a poc. */
  fons?: boolean;
}) {
  const contenidor = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const etiquetes = useRef<Record<string, HTMLDivElement>>({});
  const xinxeta = useRef<maplibregl.Marker | null>(null);
  const darrer = useRef(props);
  darrer.current = props;
  const Lib = (AMB_MAPBOX ? mapboxgl : maplibregl) as unknown as typeof maplibregl;

  useEffect(() => {
    const comu = {
      container: contenidor.current!,
      center: LLEIDA_CENTRE,
      zoom: 14,
      pitch: 45,
      bearing: -10,
      maxBounds: LIMITS,
      interactive: !props.fons,
    };
    let map: MLMap;
    if (AMB_MAPBOX) {
      mapboxgl.accessToken = MAPBOX_TOKEN!;
      const mb = new mapboxgl.Map({ ...comu, style: "mapbox://styles/mapbox/standard", antialias: true });
      mb.on("style.load", () => {
        mb.setConfigProperty("basemap", "lightPreset", "day");
        mb.setConfigProperty("basemap", "showPointOfInterestLabels", false);
        mb.setConfigProperty("basemap", "showTransitLabels", false);
      });
      map = mb as unknown as MLMap;
    } else {
      map = new maplibregl.Map({ ...comu, style: ESTIL_LLIURE, maxPitch: 75 });
    }
    mapRef.current = map;
    if (import.meta.env.DEV) (window as unknown as { __mapa: MLMap }).__mapa = map;
    if (!props.fons) map.addControl(new Lib.NavigationControl({ visualizePitch: true }), "bottom-right");
    map.on("style.load", () => {
      const d = darrer.current;
      afegeixCapes(map, geojsonBarris(d.estat, d.zonaSel, d.vista, d.referencia));
    });
    map.once("load", () => {
      if (props.fons) {
        // Portada: a prop dels barris i amb molta perspectiva; gir lent i continu.
        map.jumpTo({ center: LLEIDA_CENTRE, zoom: 14.2, pitch: 62, bearing: -10 });
        const gira = () => map.easeTo({ bearing: map.getBearing() + 20, duration: 20000, easing: (t) => t });
        map.on("moveend", gira);
        gira();
        return;
      }
      const punts = ZONES.flatMap((z) => props.estat.zones[z].poligon);
      map.fitBounds(
        [
          [Math.min(...punts.map((p) => p[0])), Math.min(...punts.map((p) => p[1]))],
          [Math.max(...punts.map((p) => p[0])), Math.max(...punts.map((p) => p[1]))],
        ],
        {
          padding: { left: 380, right: 10, top: 60, bottom: 10 },
          pitch: 45,
          bearing: -10,
          duration: 0,
        },
      );
      // Si ja hi ha un barri triat en obrir (p. ex. el teu barri), hi anem.
      const sel = darrer.current.zonaSel;
      if (sel)
        map.flyTo({
          center: darrer.current.estat.zones[sel].coordenades,
          zoom: 14.6,
          pitch: 50,
          duration: 1800,
          padding: { left: 360, right: 0, top: 60, bottom: 0 },
        });
    });
    map.on("click", "barris-fons", (e) => {
      const id = e.features?.[0]?.properties?.id as ZoneId | undefined;
      if (id) darrer.current.onZona(id);
    });
    map.on("mouseenter", "barris-fons", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "barris-fons", () => (map.getCanvas().style.cursor = ""));

    // Al mapa de fons de la portada no hi posem els noms dels barris.
    for (const id of props.fons ? [] : ZONES) {
      const el = document.createElement("div");
      el.className = "zona-etiqueta";
      el.textContent = props.estat.zones[id].nom;
      el.onclick = () => darrer.current.onZona(id);
      etiquetes.current[id] = el;
      new Lib.Marker({ element: el, anchor: ANCORA_ETIQUETA[id] ?? "center" })
        .setLngLat(props.estat.zones[id].coordenades)
        .addTo(map);
    }
    return () => map.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Repinta quan canvia la ciutat, la vista, la referència o la selecció (p. ex. en simular).
  // Els colors passen suaument de l'anterior al nou, i els barris que canvien fan un pols.
  const colorsAnteriors = useRef<Record<string, RGB>>({});
  const vistaAnterior = useRef(props.vista);
  useEffect(() => {
    // Canviar de capa (satisfacció ↔ desigualtat) fa la transició de color, però sense pols.
    const nomesVista = vistaAnterior.current !== props.vista;
    vistaAnterior.current = props.vista;
    const src = mapRef.current?.getSource("barris") as GeoJSONSource | undefined;
    const nou = geojsonBarris(props.estat, props.zonaSel, props.vista, props.referencia);
    const desti: Record<string, RGB> = {};
    for (const f of nou.features) {
      const c = llegeixRGB(f.properties!.color as string);
      if (c) desti[f.properties!.id as string] = c;
    }
    const origen = colorsAnteriors.current;
    colorsAnteriors.current = desti;
    if (!src) return;
    const canviats = Object.keys(desti).filter(
      (id) => origen[id] && desti[id]!.some((v, i) => Math.abs(v - origen[id]![i]!) > 8),
    );
    if (!canviats.length || menysMoviment()) {
      src.setData(nou);
      return;
    }
    for (const id of nomesVista ? [] : canviats) {
      const el = etiquetes.current[id];
      if (!el) continue;
      el.classList.remove("canviat");
      void el.offsetWidth; // reinicia l'animació
      el.classList.add("canviat");
      setTimeout(() => el.classList.remove("canviat"), 2300);
    }
    const t0 = performance.now();
    let id = 0;
    const pas = (t: number) => {
      const k = surt(Math.min(1, (t - t0) / 900));
      src.setData({
        ...nou,
        features: nou.features.map((f) => {
          const zid = f.properties!.id as string;
          const a = origen[zid];
          const b = desti[zid];
          return a && b ? { ...f, properties: { ...f.properties, color: barreja(a, b, k) } } : f;
        }),
      });
      if (k < 1) id = requestAnimationFrame(pas);
    };
    id = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(id);
  }, [props.estat, props.zonaSel, props.vista, props.referencia]);

  useEffect(() => {
    const map = mapRef.current;
    xinxeta.current?.remove();
    xinxeta.current = null;
    if (!map || !props.lloc) return;
    const el = document.createElement("div");
    el.className = "xinxeta";
    el.innerHTML = `<span>📍</span><b>${props.lloc.nom}</b>`;
    xinxeta.current = new Lib.Marker({ element: el, anchor: "bottom" }).setLngLat(props.lloc.coordenades).addTo(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.lloc]);

  useEffect(() => {
    for (const [id, el] of Object.entries(etiquetes.current)) el.dataset.actiu = id === props.zonaSel ? "1" : "0";
    const map = mapRef.current;
    if (!map || !props.zonaSel) return;
    map.flyTo({
      center: props.lloc?.coordenades ?? props.estat.zones[props.zonaSel].coordenades,
      zoom: 14.6,
      pitch: 50,
      duration: 1800,
      essential: true,
      padding: { left: 360, right: 420, top: 60, bottom: 0 },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.zonaSel, props.lloc]);

  return (
    <div className="absolute inset-0">
      <div ref={contenidor} className="h-full w-full" />
    </div>
  );
}
