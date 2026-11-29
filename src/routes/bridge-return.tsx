import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

// Bridge's terms page returns here (in the popup) with signed_agreement_id.
// Hand it to the wallet window on this exact origin, then close.
export const Route = createFileRoute("/bridge-return")({
  head: () => ({ meta: [{ title: "Bridge terms accepted — NectarGIVE" }, { name: "robots", content: "noindex" }] }),
  component: BridgeReturn,
});

function BridgeReturn() {
  const [done, setDone] = useState(false);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("signed_agreement_id");
    if (id && window.opener) {
      window.opener.postMessage({ type: "bridge-tos-accepted", agreementId: id }, window.location.origin);
      setDone(true);
      setTimeout(() => window.close(), 400);
    }
  }, []);
  return <main className="mx-auto max-w-md p-6 text-center">
    <h1 className="font-display text-2xl uppercase">{done ? "Thanks — terms accepted" : "Bridge terms"}</h1>
    <p className="mt-2 text-muted-foreground">{done ? "You can close this window and return to your wallet." : "Return to your wallet to continue."}</p>
  </main>;
}
