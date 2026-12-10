// Shared Give state for the Give page and the wallet home: NectarPay's signed
// list, the one saved (active) cause, and this device's favorites.
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { approvePayment, notApprovedMessage } from "@/lib/wallet/payment-approval";
import { ownerEnvelope } from "@/lib/wallet/nfc-cards";
import { useWallet } from "@/lib/wallet/wallet-context";
import { CHARITIES, CHOSEN_CHARITY_KEY, parseSignedCauses, type Charity } from "./charities";
import { getSignedCauses } from "./causes.functions";
import { getGiveRecipient, setGiveRecipient } from "./recipient.functions";
import { addFavorite, readFavorites, removeFavorite, writeFavorites } from "./favorites";

export function useGive() {
  const { mnemonic } = useWallet();
  const [list, setList] = useState<Charity[]>(CHARITIES);
  const [listState, setListState] = useState<"loading" | "ready" | "failed">("loading");
  const [chosen, setChosen] = useState<string | null>(null);
  // True once the wallet's saved choice was read back, so "none" is a fact and not a guess.
  const [savedKnown, setSavedKnown] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // The saved choice (used by card taps too) wins over this phone's copy.
  useEffect(() => {
    if (!mnemonic) return;
    getGiveRecipient({ data: ownerEnvelope(mnemonic, "give-get", {}) })
      .then((r) => {
        if (r.code) localStorage.setItem(CHOSEN_CHARITY_KEY, r.code);
        else localStorage.removeItem(CHOSEN_CHARITY_KEY);
        setChosen(r.code);
        setSavedKnown(true);
      })
      .catch(() => {});
  }, [mnemonic]);

  useEffect(() => {
    setChosen(localStorage.getItem(CHOSEN_CHARITY_KEY));
    setFavorites(readFavorites());
    getSignedCauses()
      .then((r) => {
        const verified = parseSignedCauses(r);
        if (verified && verified.length) { setList(verified); setListState("ready"); }
        else setListState("failed");
      })
      .catch(() => setListState("failed"));
  }, []);

  const keep = useCallback((next: string[]) => { writeFavorites(next); setFavorites(next); }, []);
  const favorite = useCallback((code: string) => keep(addFavorite(readFavorites(), code)), [keep]);
  const unfavorite = useCallback((code: string) => keep(removeFavorite(readFavorites(), code)), [keep]);

  /** Make a cause the one purchases support (null = stop giving). Needs the owner's approval. */
  async function save(c: Charity | null): Promise<boolean> {
    if (!mnemonic) { toast.error("Unlock your wallet first to save your Give choice"); return false; }
    // Face ID / fingerprint first, while the tap still counts on phone browsers.
    if (!(await approvePayment(mnemonic, "Approve your Give choice"))) { toast.error(notApprovedMessage("change")); return false; }
    setSaving(true);
    try {
      const r = await setGiveRecipient({ data: ownerEnvelope(mnemonic, "give-set", { code: c?.code ?? null }) });
      if (r.code) { localStorage.setItem(CHOSEN_CHARITY_KEY, r.code); favorite(r.code); }
      else localStorage.removeItem(CHOSEN_CHARITY_KEY);
      setChosen(r.code);
      setSavedKnown(true);
      toast.success(c ? `You're supporting ${c.name}` : "Give is off. Store payments go fully to the store.");
      return true;
    } catch (e) {
      toast.error((e as Error).message || "Couldn't save");
      return false;
    } finally {
      setSaving(false);
    }
  }

  // Favorites the verified list still carries, with the active cause always among them.
  const favoriteCauses = useMemo(() => {
    const codes = chosen ? addFavorite(favorites, chosen) : favorites;
    return codes.map((code) => list.find((c) => c.code.toUpperCase() === code.toUpperCase())).filter((c): c is Charity => !!c);
  }, [favorites, chosen, list]);
  const isFavorite = (code: string) => favorites.some((x) => x.toUpperCase() === code.toUpperCase());

  return { list, listState, chosen, savedKnown, saving, save, favoriteCauses, isFavorite, favorite, unfavorite, unlocked: !!mnemonic };
}
