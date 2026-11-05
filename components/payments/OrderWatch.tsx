"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { cancelOrder, checkOrder, type OrderStatus } from "@/app/actions/payments";

/** About a minute of checks; PayHere's notification usually arrives within seconds. */
const TRIES = 30;
const EVERY_MS = 2000;

/**
 * After PayHere: the return page waits for the server notification to confirm the order, then
 * continues (the sign-up's password step, or the account page). The cancel page closes the order.
 */
export default function OrderWatch({ orderId, cancelled }: { orderId: string; cancelled?: boolean }) {
  const router = useRouter();
  const [status, setStatus] = useState<OrderStatus | null>(null);
  const [error, setError] = useState("");
  const [gaveUp, setGaveUp] = useState(false);

  useEffect(() => {
    let live = true;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const r = await (cancelled && tries === 0 ? cancelOrder(orderId) : checkOrder(orderId)).catch(() => null);
      if (!live) return;
      tries++;
      if (!r) return setError("We could not check your payment. Please refresh the page.");
      if (!r.ok) return setError(r.error);
      setStatus(r.data!);
      if (r.data!.state === "succeeded") {
        router.replace(r.data!.next + (r.data!.next === "/join" ? "" : "?payment=ok"));
        return;
      }
      if (r.data!.state !== "pending") return;
      if (tries >= TRIES) return setGaveUp(true);
      timer = setTimeout(tick, EVERY_MS);
    };
    tick();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [orderId, cancelled, router]);

  if (error) {
    return (
      <div className="stack">
        <div className="alert err" role="alert">
          {error}
        </div>
        <div>
          <Link href="/" className="btn-s">
            Back to home
          </Link>
        </div>
      </div>
    );
  }
  const state = status?.state ?? "pending";
  const back = status?.next ?? "/";
  if (state === "pending" && !gaveUp) {
    return (
      <div className="alert info" role="status">
        Confirming your payment with PayHere… This usually takes a few seconds. Please keep this page open.
      </div>
    );
  }
  if (state === "pending") {
    return (
      <div className="stack" role="status">
        <div className="alert warn">
          Your payment is still being confirmed. If it went through, we email your receipt as soon as PayHere confirms it; you do not need to pay again.
        </div>
        <div className="inline">
          <button type="button" className="btn-s" onClick={() => window.location.reload()}>
            Check again
          </button>
          <Link href={back} className="btn-g">
            Continue
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div className="stack" role="status">
      <div className={"alert " + (state === "cancelled" ? "warn" : "err")}>
        {state === "cancelled" ? "The payment was cancelled. Nothing was charged." : "The payment did not go through. Nothing was charged; you can try again."}
      </div>
      <div>
        <Link href={back} className="btn-p">
          {back === "/join" ? "Back to payment" : "Back to my account"}
        </Link>
      </div>
    </div>
  );
}
