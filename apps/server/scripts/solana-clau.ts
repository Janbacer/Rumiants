/**
 * Crea la clau de Solana (devnet) del servidor i la desa al .env de l'arrel com a SOLANA_CLAU.
 * No ensenya la clau privada: només l'adreça pública, que és la que cal posar al faucet.
 *
 *   npm run solana:clau -w @mangala/server
 */
import { Keypair } from "@solana/web3.js";
import { existsSync, readFileSync, appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const env = join(dirname(fileURLToPath(import.meta.url)), "../../../.env");
const actual = existsSync(env) ? readFileSync(env, "utf8") : "";
const existent = actual.match(/^SOLANA_CLAU=(\[.*\])$/m)?.[1];
const k = existent ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(existent) as number[])) : Keypair.generate();
if (!existent) {
  appendFileSync(env, `${actual.endsWith("\n") || !actual ? "" : "\n"}SOLANA_ACTIU=1\nSOLANA_CLAU=${JSON.stringify(Array.from(k.secretKey))}\n`);
  console.log("✓ Clau nova desada al .env (SOLANA_ACTIU=1 i SOLANA_CLAU).");
} else {
  console.log("✓ Ja hi havia una clau al .env.");
}
console.log(`\nAdreça pública (devnet): ${k.publicKey.toBase58()}`);
console.log("Demana-hi SOL de prova a https://faucet.solana.com (xarxa: Devnet) i reinicia el servidor.");
