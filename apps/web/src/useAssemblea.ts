import type { ProfileId } from "@mangala/engine";
import { useEffect, useRef, useState } from "react";
import { api, type Reaccio } from "./api";

/**
 * Reprodueix les veus dels perfils. `escolta(ordre)` les genera totes en
 * paral·lel i les fa sonar una darrere l'altra, com en una assemblea de veïns.
 */
export function useAssemblea(veus: Reaccio[] | null) {
  const [sonant, setSonant] = useState<ProfileId | null>(null);
  const [carregant, setCarregant] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const torn = useRef(0);

  const atura = () => {
    torn.current++;
    audio.current?.pause();
    setSonant(null);
  };

  // Si canvien les veus (nova proposta), parem el que sonava.
  useEffect(() => atura, [veus]);

  async function escolta(ordre: ProfileId[]) {
    if (!veus) return;
    atura();
    const meu = torn.current;
    const frases = ordre
      .map((id) => veus.find((v) => v.perfilId === id))
      .filter((v): v is Reaccio => Boolean(v));
    setError(null);
    setCarregant(true);
    const urls = frases.map((f) => api.veu(f.perfilId, f.frase));
    try {
      for (let i = 0; i < frases.length; i++) {
        const url = await urls[i]!;
        if (meu !== torn.current) return;
        setCarregant(false);
        setSonant(frases[i]!.perfilId);
        await new Promise<void>((resolve) => {
          const a = new Audio(url);
          audio.current = a;
          a.onended = () => resolve();
          a.onerror = () => resolve();
          a.onpause = () => resolve();
          void a.play().catch(() => resolve());
        });
        if (meu !== torn.current) return;
      }
    } catch (e) {
      if (meu === torn.current) setError((e as Error).message);
    } finally {
      if (meu === torn.current) {
        setSonant(null);
        setCarregant(false);
      }
    }
  }

  return { sonant, carregant, error, escolta, atura };
}
