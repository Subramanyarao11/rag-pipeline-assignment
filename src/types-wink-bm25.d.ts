declare module "wink-bm25-text-search" {
  type BM25 = {
    defineConfig: (cfg: any) => void;
    definePrepTasks: (tasks: Array<(x: any) => any>) => void;
    addDoc: (doc: any, id: any) => void;
    consolidate: () => void;
    search: (query: string, limit: number) => Array<[any, any]>;
  };

  export default function winkBM25Factory(): BM25;
}

