import { IslemFormu } from "@/components/Sonuc";
import { Ikon } from "@/components/Ikon";
import { KONTROL_TEK_SATIR, buton } from "@/components/stil";
import { SUZGEC_ETIKETI } from "@/components/liste/SuzgecAlani";
import { gunMetni } from "@/lib/kongre/kural";
import type { IslemSonucu } from "@/lib/sonuc";

const KUTU = `w-full ${KONTROL_TEK_SATIR}`;

type Etkinlik = {
  name: string;
  startDate: Date;
  endDate: Date;
  location: string;
  isAbroad: boolean;
  specialty: string | null;
  quota: number | null;
  notificationDate: Date | null;
  notificationRef: string | null;
};

function Alan({ id, etiket, children }: { id: string; etiket: string; children: React.ReactNode }) {
  return (
    <div className="text-sm">
      <label htmlFor={id} className={SUZGEC_ETIKETI}>
        {etiket}
      </label>
      {children}
    </div>
  );
}

/**
 * Etkinlik formu — açma ve düzenleme ortak (KARARLAR §5.24; K-6 şeması). Bildirim tarihi ve referans no salt kayıt
 * alanıdır (K-6 §(7)): sistem TİTCK'ya hiçbir şey göndermez, referansı doğrulamaz.
 */
export function EtkinlikFormu({
  action,
  etkinlik,
  dugme,
}: {
  action: (prev: unknown, fd: FormData) => Promise<IslemSonucu>;
  etkinlik?: Etkinlik;
  dugme: string;
}) {
  const e = etkinlik;
  return (
    <IslemFormu action={action} className="grid gap-3 sm:grid-cols-2" basariMetni={e ? "Etkinlik güncellendi." : undefined}>
      <div className="sm:col-span-2">
        <Alan id="kongre-ad" etiket="Ad">
          <input id="kongre-ad" name="name" required maxLength={200} defaultValue={e?.name} className={KUTU} />
        </Alan>
      </div>
      <Alan id="kongre-baslangic" etiket="Başlangıç">
        <input id="kongre-baslangic" name="startDate" type="date" required defaultValue={e ? gunMetni(e.startDate) : undefined} className={KUTU} />
      </Alan>
      <Alan id="kongre-bitis" etiket="Bitiş">
        <input id="kongre-bitis" name="endDate" type="date" required defaultValue={e ? gunMetni(e.endDate) : undefined} className={KUTU} />
      </Alan>
      <Alan id="kongre-yer" etiket="Yer">
        <input id="kongre-yer" name="location" required maxLength={200} defaultValue={e?.location} className={KUTU} />
      </Alan>
      <Alan id="kongre-yurt" etiket="Yurt içi / dışı">
        {/* `key`: React kaydedilen yeni `defaultValue`'yu select'e yansıtmaz; başarıdaki form.reset() eski seçeneğe döndürürdü. */}
        <select key={e ? String(e.isAbroad) : "yeni"} id="kongre-yurt" name="isAbroad" required defaultValue={e ? (e.isAbroad ? "1" : "0") : ""} className={KUTU}>
          <option value="" disabled>
            Seçin
          </option>
          <option value="0">Yurt içi</option>
          <option value="1">Yurt dışı</option>
        </select>
      </Alan>
      <Alan id="kongre-uzmanlik" etiket="Uzmanlık alanı (isteğe bağlı)">
        <input id="kongre-uzmanlik" name="specialty" maxLength={100} defaultValue={e?.specialty ?? undefined} className={KUTU} />
      </Alan>
      <Alan id="kongre-kontenjan" etiket="Kontenjan (isteğe bağlı)">
        <input id="kongre-kontenjan" name="quota" type="number" min={1} step={1} defaultValue={e?.quota ?? undefined} className={KUTU} />
      </Alan>
      <Alan id="kongre-bildirim" etiket="Bildirim tarihi">
        <input
          id="kongre-bildirim"
          name="notificationDate"
          type="date"
          defaultValue={e?.notificationDate ? gunMetni(e.notificationDate) : undefined}
          className={KUTU}
        />
      </Alan>
      <Alan id="kongre-bildirim-no" etiket="Bildirim referans no">
        <input id="kongre-bildirim-no" name="notificationRef" maxLength={64} defaultValue={e?.notificationRef ?? undefined} className={KUTU} />
      </Alan>
      <p className="text-xs text-slate-500 sm:col-span-2">
        Bildirim tarihi ve referans numarası yalnız kayıt içindir; sistem bildirim göndermez ve numarayı doğrulamaz.
      </p>
      <div className="sm:col-span-2">
        <button type="submit" className={buton("birincil", { form: true })}>
          <Ikon ad={e ? "kaydet" : "yeni"} />
          {dugme}
        </button>
      </div>
    </IslemFormu>
  );
}
