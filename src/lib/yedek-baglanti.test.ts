import { describe, expect, it } from "vitest";

import { pgOrtami } from "@/lib/yedek-baglanti";

const YEREL = "postgresql://medikal:p%40rola@localhost:5433/medikal_dev?schema=public";

describe("pgOrtami — yedek bağlantısı", () => {
  it("host araçlarında adres olduğu gibidir; parola çözülür", () => {
    expect(pgOrtami(YEREL, false)).toEqual({ PGHOST: "localhost", PGPORT: "5433", PGUSER: "medikal", PGPASSWORD: "p@rola", PGDATABASE: "medikal_dev" });
  });

  it("konteynerde yerel adres iç porta gider", () => {
    expect(pgOrtami(YEREL, true)).toMatchObject({ PGHOST: "localhost", PGPORT: "5432" });
  });

  it("uzak adres konteynerde de değişmez", () => {
    expect(pgOrtami("postgresql://a:b@db.ornek:6543/x", true)).toMatchObject({ PGHOST: "db.ornek", PGPORT: "6543" });
  });

  it("adresteki TLS ayarları taşınır", () => {
    expect(pgOrtami("postgresql://a:b@db.ornek/x?sslmode=verify-full&sslrootcert=%2Fetc%2Fca.pem&schema=public", false)).toMatchObject({
      PGSSLMODE: "verify-full",
      PGSSLROOTCERT: "/etc/ca.pem",
    });
  });

  it("PostgreSQL dışı adres reddedilir ve hata metni parolayı taşımaz", () => {
    expect(() => pgOrtami("mysql://a:gizli@localhost/x", false)).toThrow(/^Yalnızca PostgreSQL destekleniyor\.$/);
  });
});
