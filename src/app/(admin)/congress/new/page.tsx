import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Card } from "@/components/ui";
import { Ikon } from "@/components/Ikon";
import { buton } from "@/components/stil";
import { kongreOturumu } from "@/lib/kongre/erisim";
import { etkinlikAcAction } from "../actions";
import { EtkinlikFormu } from "../EtkinlikFormu";

export const metadata: Metadata = { title: "Yeni Kongre" };

/** Yeni kongre (KARARLAR §5.24, §5.25) — yönetici ve operasyon. Oluşturunca kongrenin detayına (katılımcı ekleme) gider. */
export default async function YeniKongrePage() {
  await kongreOturumu();
  return (
    <div>
      <PageHeader
        title="Yeni Kongre"
        description="Kongre, sempozyum ve benzeri toplantılar"
        action={
          <Link href="/congress" className={buton("metin")}>
            <Ikon ad="geri" />
            Kongreler
          </Link>
        }
      />
      <Card>
        <EtkinlikFormu action={etkinlikAcAction} dugme="Kongre Oluştur" />
      </Card>
    </div>
  );
}
