import { Show, createEffect, createMemo, createResource } from "solid-js";
import { loadAliases, loadIndex } from "./data/operator.ts";
import { operatorPath, router } from "./route.ts";

const loadRouter = async () => {
  const [index, aliases] = await Promise.all([loadIndex(), loadAliases()]);
  return { index, resolve: router(index, aliases) };
};

export default function App() {
  const [routes] = createResource(loadRouter);
  const slug = createMemo(() => routes()?.resolve(location.pathname));
  createEffect(() => {
    const s = slug();
    if (s && location.pathname !== operatorPath(s))
      history.replaceState(
        history.state,
        "",
        operatorPath(s) + location.search + location.hash,
      );
  });
  return (
    <main class="min-h-screen">
      <Show when={slug()}>{(s) => <h1>{routes()!.index[s()].name}</h1>}</Show>
    </main>
  );
}
