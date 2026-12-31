import { donemAciklamasi } from "@/components/DonemSecici";
import { DonemSeciciIskeleti, KpiSatiriIskeleti, SayfaBasligiIskeleti, SuzgecCubuguIskeleti, TabloIskeleti } from "@/components/Iskelet";
import { kpiAltNotu } from "@/components/kpi/KpiCard";
import { donemCoz, karsilastirmaNotu } from "@/lib/donem";
import { modulAcikMi } from "@/lib/modul";
import { MATRAH, TABAN_ETIKETI } from "@/lib/taban";

/**
 * Raporlar iskeleti: başlık, dönem seçici, KPI satırı ve iki tablo. Varsayılan dönem (içinde
 * bulunulan ay) içindir; "tüm zamanlar"da gerçek kartlarda karşılaştırma notu yoktur.
 */
// Ciro kırılımının yer tutucusu — kartta da iki satırdır: "Doktor ₺… KDV hariç" / "Bayi ₺… KDV hariç · %…".
const KIRILIM = [`Doktor ₺0,00 ${TABAN_ETIKETI[MATRAH]}`, `Bayi ₺0,00 ${TABAN_ETIKETI[MATRAH]} · %0,0`];

export default function Loading() {
  const altNot = kpiAltNotu(undefined, karsilastirmaNotu(true));
  return (
    <div role="status">
      <span className="sr-only">Yükleniyor…</span>
      <SayfaBasligiIskeleti />
      {/* Sınıf sekmeleri (KARARLAR §5.25 (h)); iskelet Tümü sekmesinin yerleşimidir. */}
      <SuzgecCubuguIskeleti sekmeler={["Tümü", "Doktorlar", "Bayiler"]} dugmeler={[]} />
      <DonemSeciciIskeleti aciklama={donemAciklamasi(donemCoz(undefined).anahtar)} />
      <KpiSatiriIskeleti
        kartlar={[
          { etiket: "Dönem Cirosu", varyant: "birincil", para: true, degisim: true, trend: true, altNot, ikincilMetrik: KIRILIM },
          { etiket: "Dönem Hakedişi", varyant: "ikincil", para: true, degisim: true, trend: false, altNot },
          ...(modulAcikMi("receivables")
            ? [{ etiket: "Dönem Tahsilatı", varyant: "ikincil", para: true, degisim: true, trend: false, altNot } as const]
            : []),
          { etiket: "Dönem İadesi", varyant: "baglamsal", para: true, degisim: true, trend: false, altNot },
        ]}
      />
      <TabloIskeleti sutun={modulAcikMi("receivables") ? 7 : 6} satir={5} />
      <div className="mt-6">
        <TabloIskeleti sutun={4} satir={8} />
      </div>
    </div>
  );
}
