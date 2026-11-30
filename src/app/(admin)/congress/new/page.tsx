import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, Card } from "@/components/ui";
import { Ikon } from "@/components/Ikon";
import { buton } from "@/components/stil";
import { kongreOturumu } from "@/lib/kongre/erisim";
import { etkinlikAcAction } from "../actions";
import { EtkinlikFormu } from "../EtkinlikFormu";

export const metadata: Metadata = { title: "Yeni Bilimsel Toplantı" };

/** Yeni etkinlik (KARARLAR §5.24) — yönetici ve operasyon. Oluşturunca etkinliğin detayına (katılımcı ekleme) gider. */
export default async function YeniKongrePage() {
  await kongreOturumu();
  return (
    <div>
      <PageHeader
        title="Yeni Etkinlik"
        description="Kongre, sempozyum ve benzeri bilimsel toplantı"
        action={
          <Link href="/congress" className={buton("metin")}>
            <Ikon ad="geri" />
            Bilimsel Toplantılar
          </Link>
        }
      />
      <Card>
        <EtkinlikFormu action={etkinlikAcAction} dugme="Etkinlik Oluştur" />
      </Card>
    </div>
  );
}
