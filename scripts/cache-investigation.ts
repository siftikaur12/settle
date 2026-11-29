/** Runs the on-device model (Qwen2.5 via transformers.js, CPU) over Margaret's 4 documents and saves the verified steps. */
import { writeFileSync } from "node:fs";
import { pipeline } from "@huggingface/transformers";
import { DEMO_DOCUMENTS, DECEASED } from "../lib/demoData";
import { docLines } from "../lib/docText";
import { investigateTask, type CompleteFn } from "../lib/ai/tasks";

const MODEL = process.env.MODEL ?? "onnx-community/Qwen2.5-1.5B-Instruct";

async function main() {
  const gen = await pipeline("text-generation", MODEL, { dtype: "q4" });
  const complete: CompleteFn = async (system, messages, opts) => {
    const out = (await gen([{ role: "system", content: system }, ...messages], { max_new_tokens: opts?.maxTokens ?? 800, do_sample: false })) as unknown as { generated_text: { content: string }[] }[];
    const text = out[0].generated_text.at(-1)!.content;
    writeFileSync("/tmp/cache-raw.txt", text);
    return text;
  };
  const res = await investigateTask(
    complete,
    { deceased: { name: DECEASED.name, dateOfDeath: DECEASED.dateOfDeath }, documents: DEMO_DOCUMENTS.map((d) => ({ docId: d.id, fileName: d.fileName, lines: docLines(d).lines })) },
    `on-device:${MODEL.split("/").pop()}`,
    1800,
  );
  console.log(`kept ${res.steps.length}, rejected ${res.rejected}`);
  if (res.steps.length) writeFileSync("lib/cachedInvestigation.json", JSON.stringify(res, null, 2));
}
main();
