// A yes-or-no question in a sheet that the code waits for: closing it any other way is a no.
import { useEffect, useRef } from "react";
import { Sure, usePh, type PhoneApp } from "./kit";

function Asked({ text, yes, answer }: { text: string; yes: string; answer: (v: boolean) => void }) {
  const ph = usePh(), here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; window.setTimeout(() => { if (!here.current) answer(false); }, 0); }; }, []);
  return <Sure text={text} yes={yes} no="Not now" run={() => { ph.closeSheet(); answer(true); }} />;
}
export const askFirst = (ph: PhoneApp) => (o: { title: string; message: string; confirmLabel: string }) => new Promise<boolean>((resolve) => ph.openSheet({ title: o.title, node: <Asked text={o.message} yes={o.confirmLabel} answer={resolve} /> }));
