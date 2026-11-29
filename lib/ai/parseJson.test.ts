import { expect, test } from "vitest";
import { parseJson, listFrom } from "./tasks";
test("loose", () => {
  expect(listFrom(parseJson('```json\n[{"a":1},{"a":2}]```'), "steps")).toHaveLength(2);
  expect(listFrom(parseJson('{"steps":[{"a":"x}"},{"a":2},{"a":'), "steps")).toHaveLength(2);
  expect(listFrom(parseJson('[{"a":"x}"},{"a":2},{"a":'), "steps")).toHaveLength(2);
  expect(parseJson<{tool:string}>('Sure! {"tool":"calculate_iht","args":{}} done')).toEqual({tool:"calculate_iht",args:{}});
});
