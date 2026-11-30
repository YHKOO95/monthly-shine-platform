import { test, expect } from "@playwright/test";
import path from "node:path";

test("gallery, filters, card reader and responsive layout", async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "우리의 매월이 빛나는 이야기." }),
  ).toBeVisible();
  await expect(page.locator(".issue-card").first()).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("gallery.png"),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("searchbox", { name: "매거진 검색" })
    .fill("없는 이야기 999");
  await expect(page.getByText("찾으시는 이야기가 없어요.")).toBeVisible();
  await page.getByRole("button", { name: "전체 보기", exact: true }).click();
  await page.locator(".issue-card").first().click();
  await expect(page.locator(".page-counter")).toContainText("01 / 03");
  await page.getByRole("button", { name: "다음 페이지", exact: true }).click();
  await expect(page.locator(".page-counter")).toContainText("02 / 03");
  await expect(
    page.getByRole("heading", { name: "샤인 기도제목" }),
  ).toBeVisible();
  await page.locator(".carousel").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".page-counter")).toContainText("03 / 03");
  await page
    .getByRole("button", { name: "1페이지로 이동", exact: true })
    .click();
  await expect(page.locator(".page-counter")).toContainText("01 / 03");
  await expect
    .poll(() =>
      page.locator(".carousel").evaluate((el) => Math.abs(el.scrollLeft)),
    )
    .toBeLessThan(1);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: testInfo.outputPath("reader.png"),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.goto("/");
  const menu = page.getByRole("button", { name: "메뉴 열기" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("link", { name: "샤인 이야기", exact: true }).click();
  await expect(page.locator("#about")).toBeInViewport();
  expect(errors).toEqual([]);
});

test("admin signs in, uploads, reorders, drafts, publishes and deletes", async ({
  page,
}, testInfo) => {
  test.skip(
    !process.env.SHINE_E2E_PASSWORD,
    "Set SHINE_E2E_PASSWORD to run admin tests against a development backend.",
  );
  const uniqueTitle = `E2E 월간샤인 ${testInfo.project.name} ${Date.now()}`;
  await page.goto("/admin");
  await page.getByLabel("관리자 비밀번호").fill("incorrect-password");
  await page.getByRole("button", { name: "관리자 로그인" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "비밀번호가 올바르지 않아요.",
  );
  await page
    .getByLabel("관리자 비밀번호")
    .fill(process.env.SHINE_E2E_PASSWORD!);
  await page.getByRole("button", { name: "관리자 로그인" }).click();
  await expect(
    page.getByRole("heading", { name: "매거진 관리" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "새 매거진", exact: true }).click();
  await page.getByRole("button", { name: /년 .*월 월간샤인/ }).click();
  await page.getByLabel("매거진 제목", { exact: true }).fill(uniqueTitle);
  await page.getByLabel("매거진 소개").fill("함께 빛나는 우리의 이야기입니다.");
  await page
    .getByLabel("카드뉴스 이미지 선택")
    .setInputFiles([
      path.resolve("public/samples/01.jpg"),
      path.resolve("public/samples/02.jpg"),
    ]);
  await expect(page.locator(".editor-card")).toHaveCount(2);
  await expect(page.getByText("이미지를 올리고 있어요…")).toHaveCount(0);
  await page.getByRole("button", { name: "2페이지 위로 이동" }).click();
  await expect(
    page.getByLabel("페이지 제목 / 이미지 설명").first(),
  ).toHaveValue("02");
  await page
    .getByLabel("페이지 제목 / 이미지 설명")
    .first()
    .fill("기도하는 샤인");
  await page.getByLabel("설명 텍스트").first().fill("이 페이지의 설명입니다.");
  await page
    .getByRole("button", { name: "바로가기 링크 추가" })
    .first()
    .click();
  await page.getByLabel("1페이지 링크 1 버튼 이름").fill("함께 신청하기");
  await page
    .getByLabel("1페이지 링크 1 주소")
    .fill("https://example.com/shine");
  await page.getByRole("button", { name: "저장하기" }).click();
  await expect(page).toHaveURL(/\/admin\/[a-f0-9-]{36}$/);
  const id = new URL(page.url()).pathname.split("/").pop();
  const draft = await page.request.get(`/api/issues/${id}`);
  expect(draft.status()).toBe(404);
  await page.getByRole("checkbox", { name: "매거진 공개" }).check();
  await page.getByRole("button", { name: "저장하기" }).click();
  await expect(page.getByRole("status")).toContainText(
    "매거진이 공개되었어요.",
  );
  await page.screenshot({
    path: testInfo.outputPath("editor.png"),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("link", { name: "공개 페이지 보기" }).click();
  await expect(page.getByRole("heading", { name: uniqueTitle })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "기도하는 샤인" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "함께 신청하기" }),
  ).toHaveAttribute("href", "https://example.com/shine");
  await page.goto("/admin");
  const row = page.locator(".admin-issue").filter({ hasText: uniqueTitle });
  await row.getByRole("button", { name: `${uniqueTitle} 삭제` }).click();
  await page.getByRole("button", { name: "삭제하기", exact: true }).click();
  await expect(row).toHaveCount(0);
  expect((await page.request.get(`/api/issues/${id}`)).status()).toBe(404);
  await page.getByRole("button", { name: "로그아웃" }).click();
  await expect(
    page.getByRole("heading", { name: "이야기를 만드는 곳" }),
  ).toBeVisible();
});
