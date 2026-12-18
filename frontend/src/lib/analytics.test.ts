import { describe, expect, test } from "bun:test";
import { CF_BEACON_SRC, cfBeaconScripts } from "./analytics";

const TOKEN = "0123456789abcdef0123456789abcdef";

describe("cfBeaconScripts", () => {
  test("sem token não há script", () => {
    expect(cfBeaconScripts(undefined)).toEqual([]);
    expect(cfBeaconScripts("")).toEqual([]);
    expect(cfBeaconScripts("   ")).toEqual([]);
  });

  test("token malformado não renderiza", () => {
    expect(cfBeaconScripts('abc"def0123456789abcdef')).toEqual([]);
    expect(cfBeaconScripts("0123456789 abcdef0123456789")).toEqual([]);
    expect(cfBeaconScripts("<script>0123456789abcdef>")).toEqual([]);
    expect(cfBeaconScripts("a".repeat(65))).toEqual([]);
    expect(cfBeaconScripts("curto")).toEqual([]);
  });

  test("token válido gera um beacon deferido", () => {
    const r = cfBeaconScripts(TOKEN);
    expect(r).toEqual([
      { src: CF_BEACON_SRC, defer: true, "data-cf-beacon": `{"token":"${TOKEN}"}` },
    ]);
    expect(JSON.parse(r[0]["data-cf-beacon"])).toEqual({ token: TOKEN });
  });
});
