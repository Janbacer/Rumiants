import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  Transaction,
  TransactionInstruction,
  clusterApiUrl,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import { createHash } from "node:crypto";

/**
 * Registre públic de decisions a Solana (devnet).
 *
 * Quan la Paeria valida o rebutja una proposta, se'n publica una empremta (hash) amb el
 * Memo Program: "CeJ · validada · <hash>". Qualsevol pot comprovar a l'explorador que la
 * decisió existeix i que no s'ha canviat després. No hi va cap dada personal: només el
 * contingut de la proposta, la decisió i el recompte de vots (que ja és públic a l'app).
 *
 * S'activa amb SOLANA_ACTIU=1. Fa servir la devnet (diners de prova, sense valor real).
 * La clau del servidor és SOLANA_CLAU (JSON de 64 bytes); si no n'hi ha, se'n crea una de
 * temporal i es demana saldo de prova a l'airdrop de la devnet.
 */
const MEMO = new PublicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr");
export const SOLANA_ACTIU = process.env.SOLANA_ACTIU === "1";
const xarxa = new Connection(process.env.SOLANA_RPC || clusterApiUrl("devnet"), "confirmed");

let clau: Keypair | null = null;
function compte(): Keypair {
  if (clau) return clau;
  const secret = process.env.SOLANA_CLAU;
  clau = secret ? Keypair.fromSecretKey(Uint8Array.from(JSON.parse(secret) as number[])) : Keypair.generate();
  return clau;
}

async function asseguraSaldo(k: Keypair) {
  const saldo = await xarxa.getBalance(k.publicKey);
  if (saldo >= 0.001 * LAMPORTS_PER_SOL) return;
  try {
    const sig = await xarxa.requestAirdrop(k.publicKey, 0.5 * LAMPORTS_PER_SOL);
    await xarxa.confirmTransaction(sig, "confirmed");
  } catch {
    throw new Error(
      `el compte ${k.publicKey.toBase58()} no té SOL de prova. Demana'n a https://faucet.solana.com (Devnet).`,
    );
  }
}

export interface Ancoratge {
  signatura: string;
  url: string;
  hash: string;
  compte: string;
}

export async function ancora(decisio: { id: string; estat: string; contingut: unknown }): Promise<Ancoratge> {
  const k = compte();
  await asseguraSaldo(k);
  const hash = createHash("sha256").update(JSON.stringify(decisio.contingut)).digest("hex");
  const memo = `CeJ Lleida · ${decisio.estat} · ${decisio.id} · sha256:${hash}`;
  const tx = new Transaction().add(
    new TransactionInstruction({
      programId: MEMO,
      keys: [{ pubkey: k.publicKey, isSigner: true, isWritable: true }],
      data: Buffer.from(memo, "utf8"),
    }),
  );
  const signatura = await sendAndConfirmTransaction(xarxa, tx, [k]);
  return {
    signatura,
    url: `https://explorer.solana.com/tx/${signatura}?cluster=devnet`,
    hash,
    compte: k.publicKey.toBase58(),
  };
}
