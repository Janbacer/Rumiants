import { ZONES, ZONES_DATA, type EstatCiutat, type ZoneId } from "@mangala/engine";
import { useState } from "react";
import { api } from "../api";

const AUTH0_DOMINI = import.meta.env.VITE_AUTH0_DOMAIN;
const AUTH0_CLIENT = import.meta.env.VITE_AUTH0_CLIENT_ID;
/** Auth0 només surt si està configurat (.env). Si no, queden l'SMS i l'idCAT de demo. */
const AMB_AUTH0 = Boolean(AUTH0_DOMINI && AUTH0_CLIENT);
import { Pantalla } from "./Portada";

export interface Sessio {
  /** Empremta anònima: serveix per a "una persona, una veu", no per saber qui ets. */
  id: string;
  barri: ZoneId | null;
}

/** "#4F2A": la part visible de l'empremta. */
export const alies = (s: Sessio) => `#${s.id.slice(0, 4).toUpperCase()}`;

/**
 * Inici de sessió en 2 passos, després de triar el rol:
 * 1. Verifica't (codi per SMS simulat o idCAT / VÀLid simulat).
 * 2. Tria el teu barri (opcional, només la ciutadania).
 */
export function Entrada(props: {
  rol: "paeria" | "ciutada";
  estat: EstatCiutat;
  onEntra: (s: Sessio) => void;
  onTorna: () => void;
}) {
  const esCiutada = props.rol === "ciutada";
  const [pas, setPas] = useState<1 | 2>(1);
  const [metode, setMetode] = useState<"sms" | "idcat" | "auth0" | null>(null);
  const [telefon, setTelefon] = useState("");
  const [codi, setCodi] = useState("");
  const [codiDemo, setCodiDemo] = useState<string | null>(null);
  const [carregant, setCarregant] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [id, setId] = useState<string | null>(null);

  async function crida(cos: Parameters<typeof api.entra>[0]) {
    setCarregant(true);
    setError(null);
    try {
      const r = await api.entra(cos);
      if (r.codiDemo) setCodiDemo(r.codiDemo);
      if (r.verificat && r.id) verificat(r.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setCarregant(false);
    }
  }

  /** Auth0: finestra emergent (correu amb codi o Google). El servidor verifica el token. */
  async function entraAuth0() {
    // La finestra s'obre ara, dins del clic: Safari (iPhone) bloqueja les finestres que
    // s'obren després d'una espera, i abans hem de carregar la llibreria d'Auth0.
    const popup = window.open("", "auth0:authorize:popup", "width=420,height=640,resizable,scrollbars=yes");
    setMetode("auth0");
    setCarregant(true);
    setError(null);
    try {
      const { createAuth0Client } = await import("@auth0/auth0-spa-js");
      const client = await createAuth0Client({
        domain: AUTH0_DOMINI!,
        clientId: AUTH0_CLIENT!,
        authorizationParams: { redirect_uri: window.location.origin },
      });
      await client.loginWithPopup({}, { popup: popup ?? undefined, timeoutInSeconds: 300 });
      const claims = await client.getIdTokenClaims();
      if (!claims?.__raw) throw new Error("No s'ha completat l'inici de sessió.");
      // Tanquem la sessió d'Auth0 a l'app: només ens quedem l'empremta anònima.
      await crida({ metode: "auth0", token: claims.__raw });
    } catch (e) {
      if (popup && !popup.closed) popup.close();
      setError((e as Error).message);
      setCarregant(false);
    }
  }

  function verificat(nouId: string) {
    setId(nouId);
    // L'Ajuntament no tria barri: entra directament.
    if (!esCiutada) setTimeout(() => props.onEntra({ id: nouId, barri: null }), 700);
    else setTimeout(() => setPas(2), 700);
  }

  return (
    <Pantalla
      estat={props.estat}
      titol={esCiutada ? "Entra com a ciutadà" : "Accés de la Paeria"}
      text="Comprovem que ets una persona, però no guardem qui ets."
      peu={
        <button onClick={props.onTorna} className="btn-tornar-vermell mt-8">
          ← Torna
        </button>
      }
    >
      <div className="targeta-blanca w-full max-w-md cursor-default p-6 text-left text-slate-800">
        {esCiutada && (
          <div className="mb-4 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider">
            <span className={`rounded-full px-2 py-0.5 ${pas === 1 ? "bg-[var(--vermell)] text-white" : "bg-slate-200 text-slate-500"}`}>
              1 · Verifica't
            </span>
            <span className="h-px flex-1 bg-slate-200" />
            <span className={`rounded-full px-2 py-0.5 ${pas === 2 ? "bg-[var(--vermell)] text-white" : "bg-slate-200 text-slate-500"}`}>
              2 · El teu barri
            </span>
          </div>
        )}

        {pas === 1 && id && (
          <div className="py-6 text-center">
            <div className="text-4xl text-emerald-600">✓</div>
            <div className="mt-2 text-lg font-extrabold">Verificat</div>
            <div className="text-[13px] text-slate-500">Ets {`#${id.slice(0, 4).toUpperCase()}`}. Ningú, ni la Paeria, pot saber qui hi ha darrere.</div>
          </div>
        )}

        {pas === 1 && !id && (
          <div className="space-y-3">
            {AMB_AUTH0 && (
              <button
                onClick={() => void entraAuth0()}
                disabled={carregant}
                className="flex w-full items-center gap-3 rounded-xl border-2 border-slate-200 p-3 text-left transition hover:border-[var(--vermell)]"
              >
                <span className="text-2xl" aria-hidden>
                  ✉️
                </span>
                <span className="flex-1">
                  <span className="block text-[14px] font-extrabold">Entra amb el correu (Auth0)</span>
                  <span className="block text-[12px] text-slate-500">
                    {carregant && metode === "auth0" ? "Esperant la finestra d'Auth0…" : "Codi al correu, sense contrasenya"}
                  </span>
                </span>
              </button>
            )}
            <button
              onClick={() => {
                setMetode("idcat");
                void crida({ metode: "idcat" });
              }}
              disabled={carregant}
              className="flex w-full items-center gap-3 rounded-xl border-2 border-slate-200 p-3 text-left transition hover:border-[var(--vermell)]"
            >
              <span className="text-2xl" aria-hidden>
                🪪
              </span>
              <span className="flex-1">
                <span className="block text-[14px] font-extrabold">Entra amb idCAT / VÀLid</span>
                <span className="block text-[12px] text-slate-500">
                  {carregant && metode === "idcat" ? "Verificant…" : "Identitat digital de la Generalitat (simulada a la demo)"}
                </span>
              </span>
            </button>

            <div
              className={`rounded-xl border-2 p-3 transition ${metode === "sms" ? "border-[var(--vermell)]" : "border-slate-200"}`}
            >
              <button onClick={() => setMetode("sms")} className="flex w-full items-center gap-3 text-left">
                <span className="text-2xl" aria-hidden>
                  📱
                </span>
                <span className="flex-1">
                  <span className="block text-[14px] font-extrabold">Codi per SMS</span>
                  <span className="block text-[12px] text-slate-500">Només per comprovar que ets una persona</span>
                </span>
              </button>
              {metode === "sms" && (
                <form
                  className="mt-3 space-y-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void crida(codiDemo ? { metode: "sms", telefon, codi } : { metode: "sms", telefon });
                  }}
                >
                  <input
                    id="e-telefon"
                    value={telefon}
                    onChange={(e) => setTelefon(e.target.value)}
                    inputMode="tel"
                    autoComplete="off"
                    placeholder="Mòbil (ex.: 600 123 456)"
                    disabled={Boolean(codiDemo)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[14px] outline-none focus:border-[var(--vermell)]"
                  />
                  {codiDemo && (
                    <>
                      <div className="rounded-lg bg-amber-50 px-3 py-2 text-[12px] text-amber-900">
                        Demo: no s'envia cap SMS. El teu codi és <b className="tracking-widest">{codiDemo}</b>.
                      </div>
                      <input
                        id="e-codi"
                        value={codi}
                        onChange={(e) => setCodi(e.target.value)}
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        placeholder="Codi de 6 xifres"
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[14px] tracking-widest outline-none focus:border-[var(--vermell)]"
                      />
                    </>
                  )}
                  <button type="submit" disabled={carregant} className="btn-primari w-full py-2.5">
                    {carregant ? "Un moment…" : codiDemo ? "Verifica" : "Envia'm el codi"}
                  </button>
                </form>
              )}
            </div>
            {error && <p className="text-[13px] font-semibold text-rose-600">{error}</p>}
            <p className="pt-1 text-[11.5px] leading-snug text-slate-500">
              🔒 No desem el teu número ni el teu nom. Només en guardem una empremta xifrada perquè cada persona voti
              una sola vegada.
            </p>
          </div>
        )}

        {pas === 2 && id && (
          <div className="space-y-3">
            <div>
              <div className="text-[15px] font-extrabold">On vius?</div>
              <p className="text-[12.5px] text-slate-500">
                És opcional. Els teus vots i queixes compten més al teu barri, i hi veuràs directament les propostes de
                casa teva.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {ZONES.map((z) => (
                <button
                  key={z}
                  onClick={() => props.onEntra({ id, barri: z })}
                  className="rounded-lg border border-slate-200 px-2.5 py-2 text-left text-[13px] font-semibold transition hover:border-[var(--vermell)] hover:bg-red-50"
                >
                  {ZONES_DATA[z].nom}
                </button>
              ))}
            </div>
            <button
              onClick={() => props.onEntra({ id, barri: null })}
              className="w-full rounded-lg py-2 text-[13px] font-semibold text-slate-500 hover:bg-slate-100"
            >
              Prefereixo no dir-ho
            </button>
          </div>
        )}
      </div>
    </Pantalla>
  );
}
