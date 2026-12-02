"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { SonucGosterimi, type SonucDurumu } from "@/components/Sonuc";
import type { IslemSonucu } from "@/lib/sonuc";

const BASARI = "Katılımcı eklendi.";

/**
 * Seçili doktorun katılım formu (K-6-11). Sayfa doktor başına `key` verir: sonuç aynı doktorda kalır, başka doktor
 * seçilince sıfırlanır. Doktorun bu kongrede aktif katılımı varsa (`kayitli`) form çizilmez: kayıt az önce bu formla
 * yapıldıysa sonucu, adres elle açıldıysa "zaten kayıtlı" bilgisi görünür — ikinci kayıt gönderilemez. Form yeniden
 * çizildiğinde (katılım iptal edildi) önceki başarı sonucu gösterilmez: başarılı kayıt doktoru kayıtlı yapar.
 */
export function KatilimEkleme({
  action,
  kayitli,
  className,
  children,
}: {
  action: (prev: SonucDurumu, formData: FormData) => Promise<IslemSonucu>;
  /** Doktor bu kongreye kayıtlıysa adı; değilse `null`. */
  kayitli: string | null;
  className?: string;
  children: React.ReactNode;
}) {
  const [sonuc, formAction] = useActionState<SonucDurumu, FormData>(action, null);
  const form = useRef<HTMLFormElement>(null);
  const tamam = sonuc?.durum === "BASARILI" || sonuc?.durum === "BASARILI_UYARILI";
  useEffect(() => {
    if (tamam) form.current?.reset();
  }, [tamam, sonuc]);

  if (kayitli !== null) {
    return tamam ? (
      <SonucGosterimi sonuc={sonuc} basari={() => BASARI} />
    ) : (
      <p data-kayitli className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700">
        <span className="font-medium text-slate-900">{kayitli}</span> — Bu doktor bu kongreye zaten kayıtlı.
      </p>
    );
  }
  return (
    <form
      ref={form}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const veri = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => formAction(veri));
      }}
    >
      {children}
      <SonucGosterimi sonuc={tamam ? null : sonuc} basari={() => BASARI} />
    </form>
  );
}
