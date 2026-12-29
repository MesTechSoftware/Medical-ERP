import { describe, expect, it } from "vitest";

import { guncelle } from "@/lib/guncelle";

describe("guncelle — yedeksiz migration yok (KARARLAR §1.6(4))", () => {
  it("önce yedek, sonra migration", () => {
    const komutlar: string[] = [];
    guncelle((k) => komutlar.push(k));
    expect(komutlar).toEqual(["npm run backup", "npx prisma migrate deploy"]);
  });

  it("yedek başarısızsa migration çağrılmaz", () => {
    const komutlar: string[] = [];
    expect(() =>
      guncelle((k) => {
        komutlar.push(k);
        throw new Error("yedek alınamadı");
      })
    ).toThrow("yedek alınamadı");
    expect(komutlar).toEqual(["npm run backup"]);
  });
});
