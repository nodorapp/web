import type { Route } from "./+types/home";

export function meta(_: Route.MetaArgs) {
  return [{ title: "Nodora Console" }];
}

export default function Home() {
  return (
    <main className="p-8">
      <h1 className="text-xl font-semibold">Nodora Console</h1>
      <p className="text-slate-600">Phase 0 skeleton — auth lands in Phase 1.</p>
    </main>
  );
}
