-- KARARLAR §5.24 — kongre kütüğü (K-6 §(3), §(6), §(7)) ilk sürüm ve X-18 eki (`AuditModule.KONGRE`).
-- Modül tablolarıdır: FK yönü modül → çekirdek; çekirdek tablolara kolon eklenmez. Sayaç saklanmaz.

-- AlterEnum
ALTER TYPE "AuditModule" ADD VALUE 'KONGRE';

-- CreateTable
CREATE TABLE "Congress" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "location" TEXT NOT NULL,
    "isAbroad" BOOLEAN NOT NULL,
    "specialty" TEXT,
    "quota" INTEGER,
    "notificationDate" DATE,
    "notificationRef" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Congress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CongressAttendance" (
    "id" TEXT NOT NULL,
    "congressId" TEXT NOT NULL,
    "doctorId" TEXT NOT NULL,
    "registrationFee" DECIMAL(18,2) NOT NULL,
    "accommodationFee" DECIMAL(18,2) NOT NULL,
    "transportFee" DECIMAL(18,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "specialtyDeclared" BOOLEAN NOT NULL,
    "limitOverrideReason" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelledAt" TIMESTAMPTZ(3),
    "cancelledById" TEXT,
    "cancelReason" TEXT,

    CONSTRAINT "CongressAttendance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Congress_startDate_idx" ON "Congress"("startDate");

-- CreateIndex
CREATE INDEX "CongressAttendance_doctorId_idx" ON "CongressAttendance"("doctorId");

-- CreateIndex
CREATE UNIQUE INDEX "CongressAttendance_aktif_key" ON "CongressAttendance"("congressId", "doctorId") WHERE ("cancelledAt" IS NULL);

-- AddForeignKey
ALTER TABLE "CongressAttendance" ADD CONSTRAINT "CongressAttendance_congressId_fkey" FOREIGN KEY ("congressId") REFERENCES "Congress"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CongressAttendance" ADD CONSTRAINT "CongressAttendance_doctorId_fkey" FOREIGN KEY ("doctorId") REFERENCES "Doctor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Etkinlik: bitiş başlangıçtan önce olamaz; kontenjan verilmişse pozitiftir.
ALTER TABLE "Congress"
    ADD CONSTRAINT "Congress_tarih_araligi_check" CHECK ("endDate" >= "startDate"),
    ADD CONSTRAINT "Congress_kontenjan_pozitif_check" CHECK ("quota" IS NULL OR "quota" > 0);

-- Katılım: masraf kalemleri negatif olamaz; uzmanlık beyanı olmadan kayıt yoktur (§5.24 (i)); iptal üçlüsü
-- (zaman, eden, gerekçe) birlikte dolar ya da birlikte boştur.
ALTER TABLE "CongressAttendance"
    ADD CONSTRAINT "CongressAttendance_masraf_check" CHECK ("registrationFee" >= 0 AND "accommodationFee" >= 0 AND "transportFee" >= 0),
    ADD CONSTRAINT "CongressAttendance_beyan_check" CHECK ("specialtyDeclared"),
    ADD CONSTRAINT "CongressAttendance_iptal_check" CHECK (
        ("cancelledAt" IS NULL AND "cancelledById" IS NULL AND "cancelReason" IS NULL)
        OR ("cancelledAt" IS NOT NULL AND "cancelledById" IS NOT NULL AND "cancelReason" IS NOT NULL)
    );
