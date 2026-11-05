import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import OrderWatch from "@/components/payments/OrderWatch";

export const metadata: Metadata = { title: "Payment | eventvendors.lk", robots: { index: false } };

/** PayHere's return_url: waits for the payment notification, then continues. */
export default function PayReturnPage(props: PageProps<"/pay/return">) {
  return (
    <div className="wrap page">
      <div className="wiz">
        <div className="pg-head">
          <h1>Payment</h1>
        </div>
        <section className="panel">
          <Suspense fallback={<div className="alert info">Checking your payment…</div>}>
            <Watch {...props} />
          </Suspense>
        </section>
      </div>
    </div>
  );
}

async function Watch({ searchParams }: PageProps<"/pay/return">) {
  await connection();
  const order = (await searchParams).order;
  return <OrderWatch orderId={typeof order === "string" ? order : ""} />;
}
