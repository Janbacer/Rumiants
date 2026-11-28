import {
  LLEIDA_CENTRE,
  PERFILS,
  ZONES,
  satisfaccioZona,
  type EstatCiutat,
  type Franja,
  type ZoneId,
} from "@mangala/engine";
import maplibregl, { type GeoJSONSource, type Map as MLMap } from "maplibre-gl";
import { useEffect, useRef } from "react";
import { colorSatisfaccio } from "../colors";

/**
 * Mapa 3D de Lleida.
 * - Dia: estil clar. Nit: estil fosc amb edificis il·luminats.
 * - Cada zona és una "torre": el COLOR és la satisfacció mitjana i
 *   l'ALÇADA és el conflicte (distància entre el perfil més i menys satisfet).
 *   Torres altes i vermelles = zones calentes.
 */
const ESTILS: Record<Franja, string> = {
  dia: "https://tiles.openfreemap.org/styles/positron",
  nit: "https://tiles.openfreemap.org/styles/dark",
};

const EDIFICIS: Record<Franja, string> = { dia: "#d9dde3", nit: "#1e293b" };

function cercle([lng, lat]: [number, number], radiMetres: number, punts = 32): [number, number][] {
  const dLat = radiMetres / 111_320;
  const dLng = radiMetres / (111_320 * Math.cos((lat * Math.PI) / 180));
  const anell: [number, number][] = [];
  for (let i = 0; i <= punts; i++) {
    const a = (i / punts) * 2 * Math.PI;
    anell.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return anell;
}

function geojsonZones(estat: EstatCiutat, franja: Franja): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: ZONES.map((id) => {
      const z = estat.zones[id];
      const sats = PERFILS.map((p) => satisfaccioZona(estat, p, id, franja));
      const mitjana = sats.reduce((a, b) => a + b, 0) / sats.length;
      const conflicte = Math.max(...sats) - Math.min(...sats);
      return {
        type: "Feature",
        properties: { id, color: colorSatisfaccio(mitjana), alcada: 15 + conflicte * 3 },
        geometry: { type: "Polygon", coordinates: [cercle(z.coordenades, 18)] },
      };
    }),
  };
}

function afegeixCapes(map: MLMap, estat: EstatCiutat, franja: Franja) {
  if (!map.getLayer("edificis-3d")) {
    const primeraEtiqueta = map.getStyle().layers.find((l) => l.type === "symbol")?.id;
    map.addLayer(
      {
        id: "edificis-3d",
        type: "fill-extrusion",
        source: "openmaptiles",
        "source-layer": "building",
        minzoom: 13,
        paint: {
          "fill-extrusion-color": EDIFICIS[franja],
          "fill-extrusion-height": ["coalesce", ["get", "render_height"], 10],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
          "fill-extrusion-opacity": 0.85,
        },
      },
      primeraEtiqueta,
    );
  }
  if (!map.getSource("zones")) {
    map.addSource("zones", { type: "geojson", data: geojsonZones(estat, franja) });
    map.addLayer({
      id: "zones-torres",
      type: "fill-extrusion",
      source: "zones",
      paint: {
        "fill-extrusion-color": ["get", "color"],
        "fill-extrusion-height": ["get", "alcada"],
        "fill-extrusion-opacity": 0.9,
      },
    });
  }
}

export function Mapa(props: {
  estat: EstatCiutat;
  franja: Franja;
  zonaSel: ZoneId | null;
  onZona: (z: ZoneId) => void;
}) {
  const contenidor = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const marcadors = useRef<Record<string, HTMLDivElement>>({});
  const darrer = useRef(props);
  darrer.current = props;

  // Crear el mapa un sol cop.
  useEffect(() => {
    const map = new maplibregl.Map({
      container: contenidor.current!,
      style: ESTILS[props.franja],
      center: LLEIDA_CENTRE,
      zoom: 14.6,
      pitch: 60,
      bearing: -20,
      maxPitch: 75,
    });
    mapRef.current = map;
    if (import.meta.env.DEV) (window as unknown as { __mapa: MLMap }).__mapa = map;
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
    map.on("style.load", () => afegeixCapes(map, darrer.current.estat, darrer.current.franja));
    map.on("click", "zones-torres", (e) => {
      const id = e.features?.[0]?.properties?.id as ZoneId | undefined;
      if (id) darrer.current.onZona(id);
    });
    map.on("mouseenter", "zones-torres", () => (map.getCanvas().style.cursor = "pointer"));
    map.on("mouseleave", "zones-torres", () => (map.getCanvas().style.cursor = ""));

    for (const id of ZONES) {
      const el = document.createElement("div");
      el.className = "zona-etiqueta";
      el.textContent = props.estat.zones[id].nom;
      el.onclick = () => darrer.current.onZona(id);
      marcadors.current[id] = el;
      new maplibregl.Marker({ element: el, anchor: "bottom", offset: [0, -8] })
        .setLngLat(props.estat.zones[id].coordenades)
        .addTo(map);
    }
    return () => map.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Canvi dia/nit: canviar l'estil (les capes es tornen a afegir a style.load).
  const franjaActual = useRef(props.franja);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || franjaActual.current === props.franja) return;
    franjaActual.current = props.franja;
    map.setStyle(ESTILS[props.franja]);
  }, [props.franja]);

  // Actualitzar torres quan canvia l'estat.
  useEffect(() => {
    const src = mapRef.current?.getSource("zones") as GeoJSONSource | undefined;
    src?.setData(geojsonZones(props.estat, props.franja));
  }, [props.estat, props.franja]);

  // Volar a la zona seleccionada.
  useEffect(() => {
    for (const [id, el] of Object.entries(marcadors.current)) el.dataset.actiu = id === props.zonaSel ? "1" : "0";
    if (!props.zonaSel || !mapRef.current) return;
    mapRef.current.flyTo({
      center: props.estat.zones[props.zonaSel].coordenades,
      zoom: 16.8,
      pitch: 62,
      // Deixa la zona al centre de l'espai visible entre els dos panells laterals.
      padding: { left: 360, right: 420, top: 80, bottom: 0 },
      bearing: mapRef.current.getBearing() + 30,
      duration: 2200,
      essential: true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.zonaSel]);

  // El contenidor interior no pot ser `absolute`: el CSS de MapLibre li força `position: relative`.
  return (
    <div className="absolute inset-0">
      <div ref={contenidor} className="h-full w-full" />
    </div>
  );
}
