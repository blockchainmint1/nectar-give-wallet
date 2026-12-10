import { useState } from "react";
import { Heart, ScanLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { searchCharities, type Charity } from "@/lib/give/charities";

/** First-time step: pick the cause purchases support. Choosing still goes through the owner's approved save. */
export function ChooseCauseDialog(p: {
  open: boolean;
  list: Charity[];
  offered: Charity | null;
  notFound: boolean;
  saving: boolean;
  onChoose: (c: Charity) => void;
  onScan: () => void;
  onSkip: () => void;
}) {
  const [q, setQ] = useState("");
  const rest = searchCharities(q, p.list).filter((c) => c.code !== p.offered?.code);

  return (
    <Dialog open={p.open} onOpenChange={(o) => { if (!o) p.onSkip(); }}>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
        <DialogHeader className="text-left">
          <DialogTitle className="font-display">Who do you want to support?</DialogTitle>
          <DialogDescription>
            Pick a church, school or charity. When you pay at a Give store, a share of that purchase goes to them, at no extra cost to you.
          </DialogDescription>
        </DialogHeader>

        {p.offered && (
          <div className="space-y-2 rounded-xl border border-primary/40 bg-primary/10 p-3">
            <p className="text-xs text-muted-foreground">Suggested by your link or code</p>
            <p className="text-sm font-medium">{p.offered.name}</p>
            <Button className="h-11 w-full rounded-full" disabled={p.saving} onClick={() => p.onChoose(p.offered!)}>
              Support {p.offered.name}
            </Button>
          </div>
        )}
        {p.notFound && (
          <p className="rounded-xl border border-white/10 bg-black/20 p-3 text-sm" role="status">
            We couldn't find the cause from your link or code. You can pick one from the list.
          </p>
        )}

        {p.list.length > 6 && (
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or city" aria-label="Search causes" />
        )}
        <div className="space-y-2">
          {rest.map((c) => (
            <button key={c.code} type="button" disabled={p.saving} onClick={() => p.onChoose(c)}
              className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-3 py-3 text-left transition hover:bg-white/10">
              <Heart className="h-5 w-5 shrink-0 text-primary" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">{c.name}</span>
                {c.city ? <span className="block truncate text-xs text-muted-foreground">{c.city}</span> : null}
              </span>
              <span className="shrink-0 text-xs text-primary">Choose</span>
            </button>
          ))}
          {rest.length === 0 && !p.offered && <p className="text-sm text-muted-foreground">No cause matches that search.</p>}
        </div>

        <Button variant="outline" className="h-11 w-full rounded-full" onClick={p.onScan}>
          <ScanLine className="mr-1.5 h-4 w-4" /> Scan a cause's code
        </Button>
        <Button variant="ghost" className="w-full" onClick={p.onSkip}>Not now</Button>
        <p className="text-center text-xs text-muted-foreground">You can change this any time in the Giving section.</p>
      </DialogContent>
    </Dialog>
  );
}
