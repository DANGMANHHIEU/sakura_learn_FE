# SakuraLearn — Frontend (`fontend/`)

React 18 + TypeScript (strict) + Vite + Tailwind + TanStack Query + Zustand + React Router 6 + MSW + Vitest.
Thiết kế: [../FE.md](../FE.md). Hiện đã xong **giai đoạn 0, 1 và 2 (phần 1)**: khung, MSW, auth, layout, và màn học viên **chỉ-xem** (lộ trình, bài chi tiết, flashcard, ngữ pháp + quiz xem trước).
Còn lại: hành động học tập (hoàn thành bài, thẻ Đã thuộc/Cần ôn, chấm quiz, XP/streak — Bước 4), thanh toán (Bước 5), admin (Bước 6).

## Yêu cầu
Node ≥ 20 và pnpm (`packageManager` ghim trong `package.json`).
Máy dev này cài Node ở `~/tools/node-v22.11.0-linux-x64/bin` — thêm vào `PATH` nếu cần.

```bash
pnpm install
```

## Chạy
| Chế độ | Lệnh | Ghi chú |
|---|---|---|
| **Backend thật** (mặc định) | `pnpm dev` | Vite proxy `/api` → `http://localhost:8080` (đổi bằng `VITE_DEV_PROXY_TARGET`). Cần chạy `backend/apps/all-in-one`. |
| **MSW (không cần backend)** | `pnpm dev:mock` (= `VITE_USE_MSW=true pnpm dev`) | API giả bám FE.md §10, seed 7 bài của prototype. Chỉ hoạt động khi dev; build prod **không** chứa mock. |

Tài khoản MSW: `student@sakura.vn` / `password123` (Free), `pro@sakura.vn` / `password123` (Pro), `admin@sakura.vn` / `admin12345` (admin).
Trạng thái MSW nằm trong bộ nhớ trang (reload = về dữ liệu seed, riêng phiên đăng nhập được giữ qua `localStorage` chỉ để tiện dev).

Biến môi trường: xem [.env.example](.env.example). `VITE_API_BASE_URL` để trống = cùng origin (`/api/v1`).

## Chạy với backend thật (Bước 2/3)
Backend `backend/apps/all-in-one` (profile `dev`, dữ liệu mẫu 7 bài) ở `:8080`; tài khoản dev: `student@sakura.vn` / `password123`, `pro@sakura.vn` / `password123`, `admin@sakura.vn` / `admin12345`. Mọi user bắt đầu ở gói Free; muốn thử Pro: `/pricing` → chọn gói → nút dev **Giả lập đã thanh toán** (gọi `POST /dev/orders/:id/mark-paid`, chỉ có khi `import.meta.env.DEV`); **Chuyển về Học thử (dev)** gọi `POST /dev/me/downgrade`.
- `pnpm dev` → http://localhost:5173 (proxy `/api` → 8080; cookie refresh đi qua proxy vì cùng origin).
- Kiểm FE ↔ BE không cần trình duyệt: `REAL_BE=1 pnpm test src/test/real-backend.test.ts` (chạy `apiClient` thật với backend thật; mặc định bị bỏ qua). Gồm luồng học (thẻ +10 / quiz +20 / bài +50 XP idempotent, `/me/stats`, 403 Pro ở đường ghi) và luồng mua gói (plans → orders idempotent → dev mark-paid → bài Pro mở sau ≤ ~3 s). Mỗi lần chạy tạo tài khoản mới nên lặp lại được.
- **Hợp đồng**: `src/mocks/__fixtures__/be-contract.json` là phản hồi thật của backend; `src/mocks/contract.test.ts` bắt MSW lệch BE. Khi BE đổi hợp đồng: chụp lại fixture (`/me`, `/levels`, `/levels/N5/lessons`, `/lessons/<id>`, `/levels/N5/flashcards`, một 403 và một 422; `/me/stats`, PUT `cards|lessons/.../progress`, POST quiz `answers`, PATCH `/me/settings`, `/plans`, POST `/orders`, dev `mark-paid`/`downgrade`) và sửa MSW. Lưu ý BE bỏ khóa `null` (vd. gói Free không có `durationDays`/`badge`).
- Route modal: `/lessons/:id` và `/pricing` là route con của `/` nên F5 giữ nguyên modal và `?level=&tab=&lesson=`.
- **Học tập (Bước 4)**: `features/progress/hooks.ts` — `useSetCardStatus` / `useSetLessonCompleted` là **optimistic update** (cập nhật cache `flashcards`/`lessons`/`lesson`/`['me','stats']` ngay, lỗi ⇒ hoàn tác + toast), toast `+N XP` chỉ khi BE trả `xpAwarded > 0` (XP idempotent do BE quyết định), 503 ⇒ "chưa lưu, thử lại ngay" (BE chưa ghi gì), 403 `LESSON_REQUIRES_PRO` ⇒ toast/paywall. `MiniQuizView` chấm thật qua `POST /quiz-questions/:id/answers`: khóa lựa chọn, tô đúng/sai, hiện giải thích + dịch nghĩa **sau** khi trả lời. `DailyGoalCard` (mục tiêu hôm nay, tổng XP, đổi mục tiêu thẻ qua `PATCH /me/settings`), streak + XP trên `AppHeader` đều từ `GET /me/stats`.
- **Thanh toán (Bước 5)**: `features/billing/` — `PricingModal` (gói từ `GET /plans`, gói Free không có nút mua, 429 khóa nút theo `Retry-After`, 422 toast), `CheckoutPanel` (QR, số tiền, nội dung CK + sao chép, đếm ngược `useCountdown`, "Tạo lại mã" khi hết hạn), `useOrderPolling` (poll 3 s tới khi `paid`/`expired`/`failed`; 503 không dừng, 404 dừng; khi `paid`: toast, đóng modal, làm mới `me`/bài/flashcard **và làm mới lại sau ~3 s** vì cache quyền ở content tối đa 3 s). Nút dev chỉ render khi `import.meta.env.DEV`.
- Suy giảm: header `X-Degraded` của endpoint ghép (`/me`, `/levels/*/lessons|flashcards`, `/lessons/:id`) bật banner "Đang đồng bộ…" (theo nguồn, nên endpoint khác không tắt nhầm) và rút `staleTime` còn 2 s + tự lấy lại mỗi 5 s. 503/429: toast + khối lỗi có nút **Thử lại** (429 khóa nút theo `Retry-After`); GET tự thử lại đúng 1 lần.

- **Admin CMS (Bước 6)**: `features/admin/` + `api/admin.ts`, hợp đồng thực tế của BE (xem `types/admin.ts`).
  - Route: `/admin/lessons` (bảng) với `/admin/lessons/new` và `/admin/lessons/:id/edit` là **route modal con** (F5 giữ nguyên form và bộ lọc `?level=&q=&status=&page=`). Toàn bộ mã admin là `React.lazy` bên trong `RequireRole('admin')` ⇒ **student không tải chunk admin** (chỉ thấy trang 403); `pnpm build` in các chunk `AdminLayout/AdminLessonsPage/LessonFormModal/admin` tách khỏi `index-*.js`.
  - **Bảng**: 4 KPI (`/admin/stats`), lọc cấp + tìm kiếm (debounce 300 ms, lọc ở BE, không phân biệt dấu) + lọc trạng thái, phân trang; danh sách trả `AdminLessonRow` (KHÔNG có dòng con — dùng `firstGrammar` + `grammarCount/vocabCount`; chi tiết lấy bằng `GET /admin/lessons/{id}`); hai nút đổi nhanh trạng thái/gói qua `PATCH` đúng MỘT trường (optimistic + hoàn tác + toast lỗi, vd. 422 thiếu nội dung khi xuất bản); xóa luôn qua `ConfirmDialog`; **sắp xếp** (▲▼) chỉ khi xem TOÀN BỘ một cấp (BE đòi `orderedIds` đủ và đúng tập bài của cấp, kể cả nháp), optimistic + hoàn tác. Chưa có kéo-thả.
  - **Form** (`LessonFormModal`, RHF + Zod): `useFieldArray` cho từ vựng/ngữ pháp/quiz, live ruby preview, nghe thử, Enter trong ô nhập KHÔNG submit (chỉ nút **Lưu nháp / Lưu & Xuất bản**; Enter của IME để IME chốt chữ), xuất bản cần ≥ 1 mỗi mục (Zod; nháp được phép thiếu). Id dòng con: dòng có sẵn giữ id (⇒ UPDATE), dòng mới do FE sinh `crypto.randomUUID()` (⇒ INSERT), vắng mặt ⇒ XÓA; form luôn gửi lại `tip/romaji/hanViet/audioUrl/hint` đang có (payload là trạng thái mong muốn đầy đủ) và `version`. Lỗi 422 của BE (`fieldErrors[].field` là đường dẫn JSON, vd. `vocab[0].kanji`, `quizzes[0].options[2]`) được gán vào đúng ô, lỗi cấp mục (`vocab`, `grammars`, `quizzes`) hiện ở đầu mục. **409 VERSION_CONFLICT** ⇒ hộp thoại **Tải lại** (bỏ thay đổi chưa lưu, nạp bản mới nhất) / **Ghi đè** (đọc version mới nhất rồi gửi lại). "+ Phân loại khác…" tạo skill qua `POST /admin/skills` rồi dùng id đó.
  - **Xuất/Nhập JSON** (`ImportExportMenu`): xuất bằng `fetch` có Bearer → blob (tên tệp lấy từ `Content-Disposition`); nhập: chọn tệp (≤ 10 MB) ⇒ **dryRun** (`multipart`, field `file`) ⇒ xem trước + bảng lỗi theo `path` ⇒ chọn Gộp/Thay thế ⇒ `ConfirmDialog` ghi rõ số bài tạo/cập nhật/**xóa mềm** ⇒ áp dụng; có lỗi ⇒ nút Áp dụng bị vô hiệu (BE cũng từ chối 422 và không ghi gì).
  - **MSW** (`mocks/adminLogic.ts`, `handlers.ts`) bám hợp đồng thật: list `AdminLessonRow`, kiểm đầu vào gom lỗi theo đường dẫn, đối chiếu dòng con theo id, 409, PATCH một trường, reorder đòi đủ tập, import dryRun/áp dụng/422, export blob; `mocks/adminHandlers.test.ts` chạy cả multipart thật (FormData/File của Node). `__fixtures__/be-contract.json` có thêm `adminStats/adminRow/adminLesson/adminSkill/importReport` chụp từ BE thật, `contract.test.ts` bắt MSW lệch.
  - Kiểm với BE thật: `REAL_BE=1 pnpm test src/test/real-backend-admin.test.ts` — admin đăng nhập → tạo bài nháp → PUT giữ id dòng con → 409 → PATCH xuất bản → học viên thấy (≤ ~40 s, cache BFF 10 s) → reorder → export → import (dryRun lỗi, áp dụng lỗi 422 không ghi, áp dụng hợp lệ) → xóa mềm; student ⇒ 403, ẩn danh ⇒ 401. Tự dọn dữ liệu đã tạo. Lưu ý: FormData/File của jsdom không serialize được qua `fetch` của Node nên test stub bằng của Node (trình duyệt thật không có vấn đề này).

## Kiểm tra (CI)
```bash
pnpm lint        # ESLint (jsx-a11y, cấm dangerouslySetInnerHTML)
pnpm typecheck   # tsc --noEmit (gồm cả e2e/ và playwright.config.ts)
pnpm test        # Vitest + Testing Library + MSW (node) + vitest-axe (jsdom)
pnpm build       # tsc + vite build
pnpm check       # cả bốn bước
pnpm e2e         # Playwright + Chromium + BACKEND THẬT (xem dưới)
```
Workflow GitHub: [.github/workflows/fe-ci.yml](.github/workflows/fe-ci.yml) — job `ci` (bốn bước đầu) luôn chạy; job `e2e` chỉ chạy khi đặt biến repo `E2E_ENABLED=true` (dựng PostgreSQL + BE profile dev trên runner; chưa kiểm trên runner thật, đã chạy xanh ở máy dev). Thư mục dự án chưa là git repo; khi `git init` ở gốc, workflow phải nằm ở `<gốc>/.github/workflows/` (đã có bản ở đó; mỗi job đặt `working-directory` đúng thư mục).

### E2E (Bước 7) — `e2e/`, `playwright.config.ts`
Chạy với **Vite dev server + BE thật** (không MSW). Điều kiện: BE all-in-one chạy ở `:8080` với profile `dev` (tài khoản `admin@sakura.vn`/`admin12345`, 7 bài mẫu, `/api/v1/dev/**`) và `pnpm exec playwright install chromium` (máy này: `PLAYWRIGHT_BROWSERS_PATH=~/tools/pw-browsers`).
```bash
cd ../backend && java -jar apps/all-in-one/build/libs/all-in-one.jar --spring.profiles.active=dev &   # JDK 21
cd ../fontend && pnpm e2e                 # tự bật `pnpm dev` (reuseExistingServer); E2E_BASE_URL=… để trỏ vào bản build/preview
pnpm e2e:a11y                             # chỉ kiểm axe-core WCAG 2.1 AA
```
Mỗi kịch bản **đăng ký tài khoản mới** (email ngẫu nhiên, qua `page.request` nên cookie refresh nằm trong context của trang) ⇒ không cần DB sạch. BE dev có rate limit (đăng ký 5/phút/IP): `helpers.postWithBackoff` tự chờ theo `Retry-After`, nên cả bộ chạy ≈ 3–4 phút.

| Spec | Kiểm |
|---|---|
| `auth.spec.ts` (a) | đăng ký → đăng xuất → đăng nhập qua UI; cookie `refresh_token` HttpOnly + Path; F5 giữ phiên; sai mật khẩu ⇒ cùng một thông báo |
| `access.spec.ts` (b)(d)(e) | Free: bài Pro khóa trên UI **và không gọi chi tiết**, API trực tiếp ⇒ 403 `LESSON_REQUIRES_PRO`, 3 đường ghi bị chặn; student vào `/admin` ⇒ trang 403 + `/admin/stats` ⇒ 403 + không tải chunk admin; quiz: **không có `correctIndex`/`explanation` trong bất kỳ phản hồi nào trước khi trả lời**, sau đó có đáp án + `+20 XP` |
| `purchase.spec.ts` (c) | `/pricing` → tạo đơn → mã `SAKURA…` + số tiền + đếm ngược → dev mark-paid → polling thấy paid → header Pro → bài Pro mở khóa |
| `learning.spec.ts` (f) | thẻ Đã thuộc (+10) → quiz đúng (+20) → hoàn thành bài (+50) ⇒ XP/streak trên header, F5 vẫn đúng (nguồn sự thật = server) |
| `admin.spec.ts` (g) | admin tạo bài bằng form (Enter không submit) → Lưu nháp → xuất bản → học viên thấy (≤ 45 s, cache BFF 10 s) → xóa mềm → học viên không còn thấy |
| `degradation.spec.ts` (h) | `page.route` giả 503 ⇒ khối lỗi + **Thử lại**; `X-Degraded` ⇒ banner; ghi bị 503 ⇒ hoàn tác optimistic (không cộng XP giả) |
| `a11y.spec.ts` | axe-core (wcag2a/aa, 2.1 a/aa, best-practice) trên login/register/lỗi form/3 tab/modal bài/pricing/checkout/admin bảng + form/403/404: **0 vi phạm** |
| `responsive.spec.ts` | 360/768/1280 px: trang không cuộn ngang, modal ≤ khung nhìn + khóa cuộn nền, bảng admin cuộn ngang trong vùng riêng, axe sạch; `prefers-reduced-motion`; bàn phím (bẫy Tab, Esc trả focus, tablist ←/→/Home/End); `lang`, heading, landmark, focus ring |

### Lighthouse accessibility
`pnpm build && pnpm exec vite preview --port 5173 --strictPort` (tắt `pnpm dev` trước) rồi `E2E_BASE_URL=http://localhost:5173 node scripts/lighthouse-a11y.mjs`. Script tự chạy Chromium của Playwright với `--remote-debugging-port`, Playwright chỉ kết nối CDP để đăng nhập (cookie nằm trong profile) rồi **ngắt kết nối** trước khi Lighthouse nối vào; in điểm từng trang và thoát mã ≠ 0 nếu < 95 hoặc bị chuyển hướng khỏi trang cần đo. Lưu ý: (1) chạy trên **bản build** (dev server tải hàng trăm module nên Lighthouse rất chậm/treo); (2) phải phục vụ ở cổng **5173** vì BE kiểm `Origin` của `/auth/refresh` (CSRF) và dev chỉ cho phép `http://localhost:5173`; (3) mỗi trang ≈ 50 s.
Kết quả lần chạy 2026-11-23 (Lighthouse 13.6.0, accessibility): login, register, home (3 tab), modal bài, pricing, admin bảng, admin form = **100/100** (9 trang, đều ở đúng URL — không bị chuyển hướng về login).

### Responsive / reduced-motion / code-split
- Header co lại ở < 640 px (chip gói rút gọn "Free"/"Pro", nút Quản trị chỉ icon, chữ SakuraLearn ẩn dưới 420 px) — trước đó tràn ngang 39–139 px ở 360 px.
- `prefers-reduced-motion` (`index.css`): mọi transition/animation ≈ 0 ms (kể cả lật thẻ 3D, skeleton); đối chứng khi không yêu cầu: lật thẻ 500 ms.
- Bundle: `index-*.js` 422,17 kB (gzip 131,22) **không chứa chuỗi nào của admin**; admin tách thành `AdminLessonsPage` 17,4 kB + `LessonFormModal` 19,0 kB + `admin` 2,2 kB + `AdminLayout` 0,6 kB (chỉ tải sau `RequireRole('admin')`).

## Cấu trúc (rút gọn từ FE.md §4)
```
src/api/        client.ts (fetch + refresh 1 lần + Problem Details), errors.ts, auth.ts, learning.ts, billing.ts, curriculum.ts, queryKeys.ts
src/app/        router.tsx, providers.tsx, layouts/
src/features/   auth/, curriculum/ (LevelSelectorBar, LevelOverviewCard, LessonCard, LessonDetailModal, ProPaywallCard, TrialBanner), flashcards/ (FlashcardDeck),
                grammar-quiz/ (GrammarPatternList, MiniQuizView chấm thật), progress/ (hooks, DailyGoalCard, HanVietQuickRef), billing/ (PricingModal, CheckoutPanel, useOrderPolling, useCountdown), HomePage;
                admin/ (AdminLessonsPage, LessonFormModal, ImportExportMenu, lessonSchema — code-split)
src/components/ ui/ (Button, Input, Modal, Skeleton, ToastHost, ErrorBoundary), shared/ (AppHeader, FuriganaRuby, Jp, AudioSpeakerBtn)
src/stores/     useAuthStore (access token trong RAM), useToastStore, useUiStore (X-Degraded…)
src/mocks/      MSW: seed.ts, db.ts, handlers.ts, browser.ts, server.ts
```

## Quy ước đã áp dụng
- Access token chỉ ở RAM; refresh token là cookie HttpOnly do BE đặt (`/api/v1/auth/*` gọi với `credentials: 'include'`).
- `apiClient`: 401 → một lần `POST /auth/refresh` dùng chung cho mọi request song song → retry; vẫn 401 hoặc refresh lỗi → xóa phiên và chuyển `/login?next=…`.
- `RequireRole` sai role → trang 403 (UX; BE mới là nơi thi hành quyền).
- Mọi chữ Nhật có `lang="ja"` + font `font-jp`; không dùng `dangerouslySetInnerHTML`.
