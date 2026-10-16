import type { ReactNode } from "react";

export function ContentPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 md:py-20">
      <h1 className="mb-8 text-4xl font-extrabold md:text-5xl">{title}</h1>
      <div className="space-y-6">{children}</div>
    </div>
  );
}
