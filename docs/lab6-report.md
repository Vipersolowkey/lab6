# Báo cáo Lab 6 · Bài 1.1–3.2

Ngày rà soát: **18/12/2026**. Repo: Guildspace monorepo tại `D:\New folder`, phát triển từ Lab 5.
Tài liệu này là chỉ mục trạng thái hiện tại; README/bằng chứng cũ được giữ như lịch sử theo lượt chạy.
Giai đoạn triển khai không deploy, sửa cài đặt GitHub hoặc ghi dữ liệu cloud thật.
Người dùng đã yêu cầu bàn giao lên Git và PDF; liên kết bản bàn giao nằm trong README.

## Bảng đối chiếu cả 6 bài

| Bài / yêu cầu | File triển khai | Cách kiểm tra | Trạng thái / giới hạn |
| --- | --- | --- | --- |
| 1.1 Direct upload thay GridFS | server/src/services/mediaStorage.js; routes/media.js; client/src/features/media/api.js | Vitest client contract, integration media, Playwright upload thật tới storage test | Đã triển khai S3 signed POST; repo gốc không có GridFS để migrate. S3 thật chưa xác minh |
| 1.1 Quarantine, MIME/bytes/size và ảnh công bố | services/verifyMedia.js; models/Post.js | Vitest spoof/corrupt/oversize/trailing payload; integration real MongoDB | Đã xác minh logic/Sharp; binary upload bypass Express nhưng bước verify vẫn dùng RAM giới hạn, không tuyên bố server zero-memory |
| 1.2 Express 5/Mongoose 8, auth, schema/index | server/src/app.js; middleware/firebaseAuth.js; models/Post.js; db.js | node:test, integration ownership/concurrency/replay/rate-limit | Đạt local; Firebase verification test double, chưa login cloud; DB driver advisory còn mitigation, không audit sạch |
| 1.2 Client upload/tạo bài/hiển thị/error | MediaPosts.jsx; api.js; media.css | e2e/media.spec.js: anonymous/login, upload/image, SVG error, keyboard | Đạt browser local với account/storage test; regression aria-busy được sửa trong 3.1 |
| 2.1 MCP v2, schema, stdio/HTTP | mcp/src/server.ts; stdio.ts; httpServer.ts | npm run mcp:test / test:contracts: discovery/call 2026 và legacy | 7 tests MCP đạt; protocol đúng SDK v2, HTTP mới per-request; chưa nhập UI host config thật |
| 2.1 Filesystem boundary + human approval | mcp/src/workspace.ts; proposals.ts; approve.ts | real FS secret/path/link/hardlink tests; no-approval/concurrency/conflict/replay | Đã kiểm chứng; approval CLI riêng. Test host approval là mô phỏng, không giả người dùng duyệt |
| 2.2 ToolLoopAgent + 3 MCP + bounded loop | qa/src/agent.ts; budget.ts; connections.ts; actions.ts | 8 tests QA có MockLanguageModelV4; browser run riêng trong qa/artifacts | Code/API tích hợp và budget đạt; thiếu OPENAI_API_KEY nên chưa có remote model run |
| 2.2 Browser QA/evidence/repair/recheck | qa/src/runner.ts; demo-host-test.ts; qa/EVIDENCE.md | npm run qa:local; npm run demo:test -w qa | Có screenshot/snapshot/trace/network thật; full repair demo dùng source tạm và trusted-host approval mô phỏng. Không đánh đồng với model tự suy luận hoặc WCAG đầy đủ |
| 3.1 Repo contract + package scope | AGENTS.md; client/server/mcp/qa/AGENTS.md | Đọc scope, đối chiếu package scripts/env/commands | Đã tạo 5 file hướng dẫn; file gần source hơn bổ sung/ưu tiên trong scope, user instruction ưu tiên |
| 3.1 Typecheck/lint/Vitest/contracts/integration/build | package.json; eslint.config.js; vitest.config.js; tests/unit/; .node-version | npm ci; npm run check:local | Đã có gates thực, không tắt rule/skip test. Typecheck strict chỉ mcp/qa; client/server còn JS |
| 3.1 Playwright E2E/health/failure evidence | playwright.config.js; e2e/; qa/harness/ | npm run test:e2e (5 tests); /qa-health chỉ 200 sau DB/Vite/fixture sẵn sàng | Browser local đạt; isolated mongod + auth/storage doubles, không cần cloud key |
| 3.1 GitHub Actions PR | .github/workflows/ci.yml | YAML parse, kiểm trigger/SHAs/scripts; chạy equivalent gates local | Workflow đã tạo và local đã kiểm. Chưa có GitHub run được xác minh cho workflow mới; branch protection không đổi/chưa xác minh |
| 3.2 Research, skills, learning plan | docs/career-skills.md | Đối chiếu nguồn primary, câu hỏi/mẫu/năm và file repo | Đã viết 6 nhóm, bảng số liệu và lộ trình 4 tuần. Vite 92% chưa xác minh nên không dùng kết luận |

## Thay đổi khi rà soát

- Sửa form media thiếu `aria-busy`: true lúc upload, false sau hoàn tất. E2E giữ response storage test
  để quan sát trạng thái in-flight ổn định, rồi kiểm bài và ảnh thật sau backend verify.
- Giữ demo bài 2.2 tái lập được sau khi source thật đã sửa: chỉ inject thiếu busy-state vào bản sao
  trong temp; approval mô phỏng chỉ áp dụng vào bản sao; assert source thật không đổi.
- Bổ sung TypeScript ESLint recommended và sửa lỗi lint thật trong mcp/qa (control characters được kiểm
  bằng codepoint/split có cùng ranh giới, empty catch có chú thích mục đích); không disable rule.
- Bổ sung optional platform entries của lightningcss trong lockfile sau khi npm ci phát hiện thiếu;
  không thay npm ci bằng npm install trong CI.
- Thêm full-SPA E2E smoke cho Evidence pagination/filter, theme và Chat navigation; không giả gửi chat cloud.

## Quality gates và môi trường

Node pin [.node-version](../.node-version): **24.14.0**, npm kiểm local **11.9.0**, lockfile v3.
CI dùng ubuntu-22.04 và Node pin; GitHub actions được pin full commit SHA.
MongoMemoryServer pin binary **7.0.24** trong CI, distro ubuntu-22.04; không cần DB service bên ngoài.
Playwright browser được cài từ version package khóa trong npm, không phụ thuộc Chrome có sẵn trên runner.

Workflow chạy tuần tự: npm ci → typecheck → lint → Vitest → app contracts → build all → MCP/QA
contracts → mongod integration → cài Chromium/deps → E2E. Job chỉ có contents:read,
checkout không giữ credential, pull_request và workflow_dispatch; không có deploy hoặc pull_request_target.
E2E dùng webServer URL health check trước test, worker=1, retries=0, forbidOnly trên CI.
Nếu gate lỗi, upload reports/, test-results/, playwright-report/ với retention 7 ngày;
Playwright giữ screenshot/video/trace khi lỗi. Tất cả dữ liệu E2E là synthetic.

Cấu hình GitHub Actions tương ứng các command đã chạy local, nhưng Linux runner, download network
và artifact upload trên GitHub **chưa được thực thi trong phiên**. Không dùng local Windows pass để
khẳng định GitHub job xanh.

| Điều cần phân biệt | Bằng chứng / trạng thái |
| --- | --- |
| Workflow đã tạo | File .github/workflows/ci.yml và kiểm YAML/trigger/SHA/script references |
| Kiểm tra local | Typecheck/lint/build; 6 Vitest + 44 app contracts + 15 MCP/QA contracts + 4 MongoDB integration + 5 E2E |
| GitHub workflow đã chạy | **Chưa có run của workflow mới**, không có run URL đã xác minh để nộp |
| Required checks / branch protection | **Không thay đổi, chưa xác minh cấu hình hiện tại**; không nói đã chặn merge |

## Bằng chứng local mới nhất

- `npm ci` đã chạy thành công sau khi bổ sung optional platform entries; cài 618 packages, audit 623.
- `npm run check:local`: exit 0, đủ typecheck/lint/Vitest/app/contracts/integration/build.
- `npm run test:e2e`: 5/5 đạt sau cài sạch; [Playwright HTML report](../playwright-report/index.html),
  [Vitest JUnit](../reports/vitest.xml), [E2E JUnit](../reports/playwright.xml).
- Demo MCP/browser sau khi sửa source thật: [trước](../qa/artifacts/2026-12-18T08-27-01-185Z/report.md),
  [sau](../qa/artifacts/2026-12-18T08-27-25-240Z/report.md),
  [manifest](../qa/artifacts/demo-host-test.json). Bug được inject vào source temp; approval host mô phỏng;
  regression sau sửa đạt, originalSourceUnchanged=true.
- Một lượt demo trước đó thất bại ENOENT ở propose state khi đang chạy đồng thời các browser jobs;
  nguyên nhân cụ thể chưa xác minh. Probe lưu proposal trực tiếp và demo chạy riêng sau đó đều đạt.
  Giữ nguyên assertion và report thất bại; không coi demo đã được chứng minh ổn định khi chạy song song.
  Các gates CI được chạy tuần tự; full MCP/browser demo là kiểm tra local riêng, không bị biến thành test skip.

## Lệnh chạy và demo

Từ repo root; dùng env thật chỉ khi cần demo cloud, không ghi đè .env đã có:

```powershell
npm ci
npm run check:local
npx playwright install chromium
npm run test:e2e
```

CI Linux dùng `npx playwright install --with-deps chromium`. Báo cáo E2E local:
`npx playwright show-report`; trace lỗi mở bằng `npx playwright show-trace <trace.zip>`.
File `reports/vitest.xml`, `reports/playwright.xml` phục vụ kiểm tra tự động; outputs bị Git ignore.

Demo UI chính: `npm run dev`; cấu hình client/server theo
[LAB6_MEDIA.md](LAB6_MEDIA.md) và [CHAT_SETUP.md](CHAT_SETUP.md).
Không có credentials: dùng QA harness qua E2E/local QA, không tuyên bố upload S3/login Firebase thật.

Demo QA không cần model: `npm run build:all` rồi `npm run qa:local`.
Form busy đã sửa nên lượt mới phải thấy busyExposed=true; xem report/metrics thực tế, không dùng số cũ.
Demo phát hiện/sửa/recheck trên bản sao tạm: `npm run demo:test -w qa`.
MCP standalone, cấu hình host và human review: [mcp/README.md](../mcp/README.md).
Model thật cần key riêng: [qa/README.md](../qa/README.md); không dùng key production trong CI.

## Minh chứng cần nộp

1. Source + package-lock.json + .node-version + 5 AGENTS.md + workflow YAML; giữ secret ngoài bản nộp.
2. Log npm ci/typecheck/lint/Vitest/contracts/integration/build; JUnit XML của Vitest và Playwright.
3. Playwright report và screenshot upload thành công; trace/video/screenshot lỗi khi cần giải thích regression.
4. Bảng ledger QA, snapshot, console/network request đã che Authorization, trace và điều kiện đo LCP;
   [qa/EVIDENCE.md](../qa/EVIDENCE.md) giữ các lượt lịch sử và nhãn mock/simulation.
5. Demo approval: trước duyệt bị chặn, duyệt đúng digest, sau duyệt chỉ đúng patch được apply;
   nếu dùng host test double phải ghi là mô phỏng, không quay như người dùng đã duyệt.
6. docs/career-skills.md có nguồn primary, năm/mẫu/giới hạn, minh chứng repo và lộ trình 4 tuần.
7. **Khi có run GitHub thực tế:** bổ sung run URL thật và ảnh settings thật nếu được phép
   cấu hình/kiểm tra branch protection. Hiện không có hai minh chứng này.

## Phần chưa hoàn thành / rủi ro còn lại

- S3/IAM/CORS cloud, Firebase OAuth/Pusher thật và ToolLoopAgent remote model chưa được xác minh.
- Chưa deploy, chưa có người dùng thật hoặc chứng nhận WCAG; INP không có phép đo tương tác hợp lệ.
- Audit dependency còn các advisory MongoDB/Firebase đã ghi trong tài liệu media/QA; không gọi audit sạch.
- Upload orphan cleanup, recovery khi process chết trong verifying và rate limit shared-store vẫn là
  phần mở rộng production, không được che bởi CI pass.
- Workflow/branch protection trên GitHub là trạng thái bên ngoài chưa kiểm chứng trong phiên.

## Tham chiếu cuộc trò chuyện

[Link ChatGPT do người dùng cung cấp](https://chatgpt.com/s/cx_6b24ef5d224c819198498ef82ad98daf). Link được đưa vào PDF để đối chiếu quá trình trao đổi; không dựng lại transcript khi trang chia sẻ chưa trích xuất được nội dung.
