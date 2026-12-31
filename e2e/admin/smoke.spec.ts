import { test, expect } from "@playwright/test";
import { CARI_ACIK } from "../helpers";

const pages: [path: string, heading: string][] = [
  ["/dashboard", "Genel Bakış"],
  ["/products", "Ürünler"],
  ["/stock", "Stok"],
  ["/users", "Kullanıcılar"],
  ["/orders", "Siparişler"],
  ["/shipping", "Kargo"],
  ...(CARI_ACIK ? [["/collections", "Tahsilatlar"] as [string, string]] : []),
  ["/doctors", "Doktorlar"],
  ["/dealers", "Bayiler"],
];

for (const [path, heading] of pages) {
  test(`admin ${path} açılır`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(path.replace("/", "\\/")));
    await expect(
      page.getByRole("heading", { level: 1, name: heading })
    ).toBeVisible();
  });
}
