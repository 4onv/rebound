import type { Task } from './engine'
const asset = (file: string) =>
  new URL('runtime/' + file, document.baseURI).href
let net:
  Promise<{ ort: any; session: any; vocab: Map<string, number> }> | undefined
async function setup() {
  const ort = await import(/* @vite-ignore */ asset('ort.wasm.min.mjs'))
  ort.env.wasm.numThreads = 1
  ort.env.wasm.proxy = false
  ort.env.wasm.wasmPaths = new URL('runtime/', document.baseURI).href
  const vocab = new Map(
    (await (await fetch(asset('vocab.txt'))).text())
      .split(/\r?\n/)
      .map((w, i) => [w, i]),
  )
  const session = await ort.InferenceSession.create(
    new Uint8Array(
      await (await fetch(asset('model_quantized.onnx'))).arrayBuffer(),
    ),
    { executionProviders: ['wasm'] },
  )
  return { ort, session, vocab }
}
// BERT uncased WordPiece tokenizer, attention-masked pooling and L2 normalization.
function tokenize(text: string, v: Map<string, number>) {
  const pieces = [101]
  for (const word of text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .match(/[\p{L}\p{N}]+|[^\s]/gu) ?? []) {
    let start = 0
    const group: number[] = []
    while (start < word.length) {
      let end = word.length
      while (
        end > start &&
        !v.has((start ? '##' : '') + word.slice(start, end))
      )
        end--
      if (end === start) {
        group.splice(0, group.length, 100)
        break
      }
      group.push(v.get((start ? '##' : '') + word.slice(start, end))!)
      start = end
    }
    pieces.push(...group)
    if (pieces.length >= 47) break
  }
  return [...pieces.slice(0, 47), 102]
}
const cache = new Map<string, number[]>()
async function vector(text: string) {
  if (cache.has(text)) return cache.get(text)!
  const { ort, session, vocab } = await (net ??= setup())
  const tokens = tokenize(text, vocab),
    n = tokens.length
  const tensor = (x: number[]) =>
    new ort.Tensor('int64', BigInt64Array.from(x.map(BigInt)), [1, n])
  const out = await session.run({
    input_ids: tensor(tokens),
    attention_mask: tensor(tokens.map(() => 1)),
    token_type_ids: tensor(tokens.map(() => 0)),
  })
  const h = out.last_hidden_state.data
  const a = Array.from(
    { length: 384 },
    (_, j) => tokens.reduce((sum, _, i) => sum + h[i * 384 + j], 0) / n,
  )
  const norm = Math.hypot(...a)
  const vec = a.map((t) => t / norm)
  if (cache.size >= 150) cache.clear()
  cache.set(text, vec)
  return vec
}
export async function similarities(tasks: Task[]) {
  const vectors: number[][] = []
  for (const t of tasks)
    vectors.push(await vector(t.title + ' ' + t.notes.slice(0, 140)))
  return vectors.map((v) =>
    vectors.map((w) => v.reduce((sum, k, j) => sum + k * w[j], 0)),
  )
}
