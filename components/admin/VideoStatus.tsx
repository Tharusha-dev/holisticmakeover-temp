"use client";

import { useRouter } from "next/navigation";
import { adminSetVideoStatus } from "@/app/actions/admin";
import { Alert, useAction } from "@/components/ui/form";

export default function VideoStatus({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  const { pending, result, run } = useAction();
  return (
    <>
      <select
        className="in in-sm"
        aria-label="Video status"
        value={status}
        disabled={pending}
        onChange={(e) => run(() => adminSetVideoStatus(id, e.target.value === "delivered"), (r) => r.ok && router.refresh())}
      >
        <option value="not_delivered">Not delivered</option>
        <option value="delivered">Delivered</option>
      </select>
      {result && !result.ok && <Alert result={result} />}
    </>
  );
}
