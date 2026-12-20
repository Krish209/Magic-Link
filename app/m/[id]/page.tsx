import MessageClient from "./message-client";
import { Suspense } from "react";

export const instant = false;

export default async function MessagePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense fallback={<main className="shell"><section className="card"><p className="state">Opening secure link...</p></section></main>}>
      <MessageClient id={id} />
    </Suspense>
  );
}
