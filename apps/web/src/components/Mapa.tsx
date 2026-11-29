import {
  LLEIDA_CENTRE,
  ZONES,
  PERFILS_DATA,
  diagnosiZona,
  type Alerta,
  type EstatCiutat,
  type Franja,
  type Lloc,
  type ZoneId,
} from "@mangala/engine";
import mapboxgl from "mapbox-gl";
import maplibregl, { type GeoJSONSource, type Map as MLMap } from "maplibre-gl";
import { useEffect, useRef } from "react";
import { colorConflicte, colorSatisfaccio } from "../colors";

/** Què pinta el mapa: com estan els barris, o on hi ha més conflicte entre col·lectius. */
export type VistaMapa = "satisfaccio" | "conflicte";

/**
 * Mapa 3D de Lleida per barris.
 *
 * - Amb MAPBOX_TOKEN: estil Mapbox Standard (edificis 3D i llum de dia/nit real).
 * - Sense token: MapLibre + OpenFreeMap, gratuït, amb edificis extruïts.
 *
 * Cada barri es pinta amb la satisfacció mitjana calculada pel motor
 * (vermell → groc → verd) o amb el conflicte entre col·lectius, segons la vista.
 * Una xinxeta marca el lloc concret de la proposta, si n'hi ha.
 */
export const MAPBOX_TOKEN: string | undefined = import.meta.env.MAPBOX_TOKEN || undefined;
const AMB_MAPBOX = Boolean(MAPBOX_TOKEN);

const LIMITS: [[number, number], [number, number]] = [
  [0.58, 41.585],
  [0.665, 41.648],
];

/** Barris amb el centre molt a prop: separem les etiquetes perquè no se solapin. */
const ANCORA_ETIQUETA: Partial<Record<ZoneId, "left" | "right" | "top" | "bottom">> = {
  universitat: "right",
  centre_historic: "top",
  rambla_ferran_estacio: "left",
};

const ESTILS_LLIURES: Record<Franja, string> = {
  dia: "https://tiles.openfreemap.org/styles/positron",
  nit: "https://tiles.openfreemap.org/styles/dark",
};
const EDIFICIS_LLIURES: Record<Franja, string> = { dia: "#d9dde3", nit: "#1e293b" };

function geojsonBarris(estat: EstatCiutat, franja: Franja, sel: ZoneId | null, vista: VistaMapa): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: ZONES.map((id) => {
      const z = estat.zones[id];
      const d = diagnosiZona(estat, id, franja);
      return {
        type: "Feature",
        id: ZONES.indexOf(id),
        properties: {
          id,
          color: vista === "satisfaccio" ? colorSatisfaccio(d.satisfaccio) : colorConflicte(d.conflicte),
          sel: id === sel ? 1 : 0,
        },
        geometry: { type: "Polygon", coordinates: [z.poligon] },
      };
    }),
  };
}

function afegeixCapes(map: MLMap, estat: EstatCiutat, franja: Franja, sel: ZoneId | null, vista: VistaMapa) {
  // Amb Mapbox Standard, "slot: middle" posa els barris sota els edificis 3D i les etiquetes.
  const slot = AMB_MAPBOX ? { slot: "middle" } : {};
  // Amb la llum de nit de Mapbox, les capes s'enfosqueixen; "emissive" fa que els colors brillin igual.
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
          "fill-extrusion-color": EDIFICIS_LLIURES[franja],
          "fill-extrusion-height": ["coalesce", ["get", "render_height"], 10],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
          "fill-extrusion-opacity": 0.85,
        },
      },
      primeraEtiqueta,
    );
  }
  if (map.getSource("barris")) return;
  map.addSource("barris", { type: "geojson", data: geojsonBarris(estat, franja, sel, vista) });
  map.addLayer({
    id: "barris-fons",
    type: "fill",
    source: "barris",
    ...slot,
    paint: {
      "fill-color": ["get", "color"],
      "fill-opacity": ["case", ["==", ["get", "sel"], 1], 0.6, 0.42],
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
      "line-opacity": 0.9,
      ...brillaVora,
    },
  } as maplibregl.LineLayerSpecification);
}

export function Mapa(props: {
  estat: EstatCiutat;
  franja: Franja;
  zonaSel: ZoneId | null;
  lloc: Lloc | null;
  vista: VistaMapa;
  alertes: Alerta[];
  onZona: (z: ZoneId) => void;
  onAlerta: (a: Alerta) => void;
}) {
  const contenidor = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const etiquetes = useRef<Record<string, HTMLDivElement>>({});
  const xinxeta = useRef<maplibregl.Marker | null>(null);
  const darrer = useRef(props);
  darrer.current = props;

  // Crear el mapa un sol cop.
  useEffect(() => {
    const comu = {
      container: contenidor.current!,
      center: LLEIDA_CENTRE,
      zoom: 14,
      pitch: 58,
      bearing: -15,
      maxBounds: LIMITS,
    };
    let map: MLMap;
    if (AMB_MAPBOX) {
      mapboxgl.accessToken = MAPBOX_TOKEN!;
      const mb = new mapboxgl.Map({ ...comu, style: "mapbox://styles/mapbox/standard", antialias: true });
      mb.on("style.load", () => {
        mb.setConfigProperty("basemap", "lightPreset", props.franja === "nit" ? "night" : "day");
        // Treiem botigues, restaurants i transport: competeixen amb la informació dels barris.
        mb.setConfigProperty("basemap", "showPointOfInterestLabels", false);
        mb.setConfigProperty("basemap", "showTransitLabels", false);
      });
      // Mapbox i MapLibre comparteixen l'API que fem servir aquí.
      map = mb as unknown as MLMap;
    } else {
      map = new maplibregl.Map({ ...comu, style: ESTILS_LLIURES[props.franja], maxPitch: 75 });
    }
    mapRef.current = map;
    if (import.meta.env.DEV) (window as unknown as { __mapa: MLMap }).__mapa = map;
    const Lib = (AMB_MAPBOX ? mapboxgl : maplibregl) as unknown as typeof maplibregl;
    map.addControl(new Lib.NavigationControl({ visualizePitch: true }), "bottom-right");
    map.on("style.load", () =>
      afegeixCapes(map, darrer.current.estat, darrer.current.franja, darrer.current.zonaSel, darrer.current.vista),
    );
    // Enquadra els 10 barris tenint en compte el panell de l'esquerra.
    map.once("load", () => {
      const punts = ZONES.flatMap((z) => props.estat.zones[z].poligon);
      const lngs = punts.map((p) => p[0]);
      const lats = punts.map((p) => p[1]);
      map.fitBounds(
        [
          [Math.min(...lngs), Math.min(...lats)],
          [Math.max(...lngs), Math.max(...lats)],
        ],
        { padding: { left: 380, right: 10, top: 50, bottom: 10 }, pitch: 45, bearing: -10, duration: 0 },
      );
    });
    map.on("click", "barris-fons", (e) => {
      const id = e.features?.[0]?.properties?.id as ZoneId | undefined;
      if (id) darrer.current.onZona(id);
    });
    map.on("mouseenter", "barris-fons", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "barris-fons", () => (map.getCanvas().style.cursor = ""));

    for (const id of ZONES) {
      const el = document.createElement("div");
      el.className = "zona-etiqueta";
      const nom = document.createElement("span");
      nom.textContent = props.estat.zones[id].nom;
      el.appendChild(nom);
      el.onclick = () => darrer.current.onZona(id);
      etiquetes.current[id] = el;
      new Lib.Marker({ element: el, anchor: ANCORA_ETIQUETA[id] ?? "center" })
        .setLngLat(props.estat.zones[id].coordenades)
        .addTo(map);
    }
    return () => map.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Canvi dia/nit.
  const franjaActual = useRef(props.franja);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || franjaActual.current === props.franja) return;
    franjaActual.current = props.franja;
    if (AMB_MAPBOX) {
      (map as unknown as mapboxgl.Map).setConfigProperty("basemap", "lightPreset", props.franja === "nit" ? "night" : "day");
    } else {
      map.setStyle(ESTILS_LLIURES[props.franja]); // les capes es tornen a afegir a style.load
    }
  }, [props.franja]);

  // Repintar barris quan canvia l'estat, la franja o la selecció.
  useEffect(() => {
    const src = mapRef.current?.getSource("barris") as GeoJSONSource | undefined;
    src?.setData(geojsonBarris(props.estat, props.franja, props.zonaSel, props.vista));
  }, [props.estat, props.franja, props.zonaSel, props.vista]);

  // Xinxeta del lloc concret.
  useEffect(() => {
    const map = mapRef.current;
    xinxeta.current?.remove();
    xinxeta.current = null;
    if (!map || !props.lloc) return;
    const el = document.createElement("div");
    el.className = "xinxeta";
    el.innerHTML = `<span>📍</span><b>${props.lloc.nom}</b>`;
    const Lib = (AMB_MAPBOX ? mapboxgl : maplibregl) as unknown as typeof maplibregl;
    xinxeta.current = new Lib.Marker({ element: el, anchor: "bottom" }).setLngLat(props.lloc.coordenades).addTo(map);
  }, [props.lloc]);

  // Alertes: van dins l'etiqueta del barri (no se solapen amb res). Es mouen amb la ciutat.
  useEffect(() => {
    for (const [id, el] of Object.entries(etiquetes.current)) {
      el.querySelectorAll(".alerta").forEach((x) => x.remove());
      for (const a of props.alertes.filter((x) => x.zonaId === id)) {
        const b = document.createElement("button");
        b.className = `alerta alerta-${a.tipus}`;
        b.title = "Obre la situació";
        b.innerHTML = `<span class="pols"></span>${a.franja === "nit" ? "🌙" : "☀️"} ${PERFILS_DATA[a.perfilId].persona.nom}`;
        b.onclick = (e) => {
          e.stopPropagation();
          darrer.current.onAlerta(a);
        };
        el.appendChild(b);
      }
    }
  }, [props.alertes]);

  // Volar al lloc (si n'hi ha) o al centre del barri.
  useEffect(() => {
    for (const [id, el] of Object.entries(etiquetes.current)) el.dataset.actiu = id === props.zonaSel ? "1" : "0";
    const map = mapRef.current;
    if (!map || !props.zonaSel) return;
    const desti = props.lloc?.coordenades ?? props.estat.zones[props.zonaSel].coordenades;
    map.flyTo({
      center: desti,
      zoom: props.lloc ? 16.1 : 15.4,
      pitch: 55,
      bearing: map.getBearing() + 25,
      duration: 2200,
      essential: true,
      // Deixa el destí al centre de l'espai visible entre els dos panells.
      padding: { left: 360, right: 420, top: 80, bottom: 0 },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.zonaSel, props.lloc]);

  // El contenidor interior no pot ser `absolute`: el CSS del mapa li força `position: relative`.
  return (
    <div className="absolute inset-0">
      <div ref={contenidor} className="h-full w-full" />
    </div>
  );
}
