import pg from "pg";

/**
 * Registre d'esdeveniments de la Lleida real: propostes, decisions de la Paeria, vots,
 * queixes i revisions. És una sèrie temporal: cada fila és "què ha passat i quan".
 *
 * - Amb DATABASE_URL (Tiger Data / TimescaleDB, o qualsevol Postgres) es desa a la base
 *   de dades i, si hi ha TimescaleDB, la taula és una hypertable per temps.
 * - Sense DATABASE_URL es guarda en memòria (es perd en reiniciar el servidor).
 *
 * Tots els dispositius llegeixen el mateix registre: el que vota un mòbil ho veu l'Ajuntament.
 * Mai s'hi desa cap dada personal: l'autor és l'empremta anònima.
 */
export interface Fila {
  seq: number;
  uid: string;
  moment: number;
  tipus: string;
  dades: unknown;
}

const URL = process.env.DATABASE_URL;
const pool = URL ? new pg.Pool({ connectionString: URL, max: 5 }) : null;
const memoria: Fila[] = [];
let preparat: Promise<void> | null = null;
export let timescale = false;
export const ambBaseDeDades = Boolean(pool);

async function prepara() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS esdeveniments (
      seq     BIGSERIAL,
      uid     TEXT NOT NULL,
      moment  TIMESTAMPTZ NOT NULL DEFAULT now(),
      tipus   TEXT NOT NULL,
      dades   JSONB NOT NULL,
      PRIMARY KEY (seq, moment)
    )`);
  await pool.query(`CREATE INDEX IF NOT EXISTS esdeveniments_uid ON esdeveniments (uid)`);
  try {
    await pool.query(`SELECT create_hypertable('esdeveniments', 'moment', if_not_exists => TRUE)`);
    timescale = true;
  } catch {
    timescale = false; // Postgres sense TimescaleDB: funciona igual, sense hypertable.
  }
}

const llest = () => (preparat ??= prepara());

export async function afegeix(uid: string, tipus: string, dades: unknown): Promise<Fila> {
  if (!pool) {
    const existent = memoria.find((f) => f.uid === uid);
    if (existent) return existent;
    const f: Fila = { seq: memoria.length + 1, uid, moment: Date.now(), tipus, dades };
    memoria.push(f);
    return f;
  }
  await llest();
  // Hypertable: els índexs únics han d'incloure el temps, així que el duplicat (reintents
  // del mateix esdeveniment) es comprova abans d'inserir.
  const ja = await pool.query(`SELECT seq, uid, moment, tipus, dades FROM esdeveniments WHERE uid = $1 LIMIT 1`, [uid]);
  const row =
    ja.rows[0] ??
    (
      await pool.query(
        `INSERT INTO esdeveniments (uid, tipus, dades) VALUES ($1, $2, $3) RETURNING seq, uid, moment, tipus, dades`,
        [uid, tipus, JSON.stringify(dades)],
      )
    ).rows[0];
  return { ...row, seq: Number(row.seq), moment: new Date(row.moment).getTime() };
}

export async function llegeix(despres: number): Promise<Fila[]> {
  if (!pool) return memoria.filter((f) => f.seq > despres);
  await llest();
  const r = await pool.query(
    `SELECT seq, uid, moment, tipus, dades FROM esdeveniments WHERE seq > $1 ORDER BY seq LIMIT 1000`,
    [despres],
  );
  return r.rows.map((row) => ({ ...row, seq: Number(row.seq), moment: new Date(row.moment).getTime() }));
}

/** Activitat per hora de les últimes 24 h (queixes i vots), per a la vista de l'Ajuntament. */
export async function activitat(): Promise<{ hora: number; queixes: number; vots: number }[]> {
  if (!pool) {
    const ara = Date.now();
    const cubs = new Map<number, { queixes: number; vots: number }>();
    for (const f of memoria) {
      if (ara - f.moment > 24 * 3600e3) continue;
      const h = Math.floor(f.moment / 3600e3) * 3600e3;
      const c = cubs.get(h) ?? { queixes: 0, vots: 0 };
      if (f.tipus === "queixa") c.queixes++;
      if (f.tipus === "vot") c.vots++;
      cubs.set(h, c);
    }
    return [...cubs].map(([hora, c]) => ({ hora, ...c })).sort((a, b) => a.hora - b.hora);
  }
  await llest();
  const cub = timescale ? "time_bucket('1 hour', moment)" : "date_trunc('hour', moment)";
  const r = await pool.query(`
    SELECT ${cub} AS hora,
           count(*) FILTER (WHERE tipus = 'queixa') AS queixes,
           count(*) FILTER (WHERE tipus = 'vot') AS vots
    FROM esdeveniments
    WHERE moment > now() - interval '24 hours'
    GROUP BY 1 ORDER BY 1`);
  return r.rows.map((row) => ({ hora: new Date(row.hora).getTime(), queixes: Number(row.queixes), vots: Number(row.vots) }));
}
