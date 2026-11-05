import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import OrderWatch from "@/components/payments/OrderWatch";

export const metadata: Metadata = { title: "Payment cancelled | eventvendors.lk", robots: { index: false } };

/** PayHere's cancel_url: the customer left PayHere's page without paying. */
export default function PayCancelPage(props: PageProps<"/pay/cancel">) {
  return (
    <div className="wrap page">
      <div className="wiz">
        <div className="pg-head">
          <h1>Payment cancelled</h1>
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

async function Watch({ searchParams }: PageProps<"/pay/cancel">) {
  await connection();
  const order = (await searchParams).order;
  return <OrderWatch orderId={typeof order === "string" ? order : ""} cancelled />;
}
