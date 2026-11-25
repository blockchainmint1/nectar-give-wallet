import { WALLET_ORIGIN } from "@/lib/hme-config";
import { normalizeUid } from "@/lib/wallet/nfc-cards";

type Reading = { serialNumber?: string; message: { records: Array<{ recordType: string; data: DataView }> } };
type Reader = {
  scan(options: { signal: AbortSignal }): Promise<void>;
  write(message: { records: Array<{ recordType: string; data: string }> }, options: { overwrite: boolean; signal: AbortSignal }): Promise<void>;
  onreading: ((event: Reading) => void) | null;
  onreadingerror: (() => void) | null;
};
type ReaderConstructor = new () => Reader;

export function cardRoutingUrl(cardId: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cardId)) throw new Error("Invalid card");
  return `${WALLET_ORIGIN}/nfc/${cardId}`;
}

function browserReader(): ReaderConstructor | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { NDEFReader?: ReaderConstructor }).NDEFReader;
}

export function cardProgrammingAvailable(): boolean { return !!browserReader(); }

function read(reader: Reader, signal: AbortSignal): Promise<Reading> {
  return new Promise((resolve, reject) => {
    const cleanup = () => { reader.onreading = null; reader.onreadingerror = null; signal.removeEventListener("abort", abort); };
    const abort = () => { cleanup(); reject(new Error("No card detected — try again")); };
    reader.onreading = (event) => { cleanup(); resolve(event); };
    reader.onreadingerror = () => { cleanup(); reject(new Error("Couldn't read this card")); };
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) { abort(); return; }
    void reader.scan({ signal }).catch((error: unknown) => { cleanup(); reject(error); });
  });
}

/** Deliberate, receiving-only NDEF write. Verify ownership before overwrite and
 * read back both UID and URL afterwards. Never store a UID or put keys on a tag. */
export async function programCardRouting(
  cardId: string,
  confirmUid: (uid: string) => Promise<boolean>,
  onStage: (stage: "read" | "write" | "verify") => void,
  ReaderType = browserReader(),
  timeoutMs = 30000,
): Promise<void> {
  if (!ReaderType) throw new Error("Card programming requires Android Chrome with NFC");
  const url = cardRoutingUrl(cardId);
  const initial = new ReaderType();
  const scan = new AbortController();
  const timer = setTimeout(() => scan.abort(), timeoutMs);
  let uid: string;
  try {
    onStage("read");
    const event = await read(initial, scan.signal);
    uid = normalizeUid(event.serialNumber ?? "");
    if (!uid || !(await confirmUid(uid))) throw new Error("This is not the linked card — nothing was written");
  } finally { clearTimeout(timer); scan.abort(); }
  const write = new AbortController();
  const writeTimer = setTimeout(() => write.abort(), timeoutMs);
  try {
    onStage("write");
    await initial.write({ records: [{ recordType: "url", data: url }] }, { overwrite: true, signal: write.signal });
  } finally { clearTimeout(writeTimer); write.abort(); }
  const verify = new AbortController();
  const verifyTimer = setTimeout(() => verify.abort(), timeoutMs);
  try {
    onStage("verify");
    const event = await read(new ReaderType(), verify.signal);
    const urls = event.message.records.filter((r) => r.recordType === "url").map((r) => new TextDecoder().decode(r.data));
    if (normalizeUid(event.serialNumber ?? "") !== uid || !urls.includes(url)) throw new Error("Card address wasn't verified — do not use it for payment yet");
  } finally { clearTimeout(verifyTimer); verify.abort(); }
}