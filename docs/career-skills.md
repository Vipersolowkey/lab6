# Bài 3.2 · Kỹ năng web developer và bằng chứng năm 2026

Ngày đối chiếu: **18/12/2026**. Đây là báo cáo kỹ năng gắn với repo Guildspace, không phải cam kết
xin được việc. Các khảo sát tự chọn không đại diện toàn bộ doanh nghiệp hoặc thị trường Việt Nam.
Phân biệt tỷ lệ người trả lời một câu hỏi, hoạt động GitHub và dữ liệu việc làm hành chính.
Không đổi nhãn một khảo sát 2025 thành 2026 chỉ vì bài tổng hợp xuất bản năm 2026.

## Đối chiếu số liệu trên slide

| Nhận định trên slide | Nguồn gốc, thời điểm và mẫu | Kết quả xác minh và cách hiểu đúng |
| --- | --- | --- |
| Stanford “-19% tuyển dụng entry-level software, 22–25 tuổi” | [Stanford Digital Economy Lab, Canaries](https://digitaleconomy.stanford.edu/publication/canaries-in-the-coal-mine-six-facts-about-the-recent-employment-effects-of-artificial-intelligence/), sửa 12/8/2026; [paper tháng 8/2026](https://digitaleconomy.stanford.edu/app/uploads/2026/08/Canaries_August2026.pdf). Dữ liệu payroll ADP của hàng triệu lao động Mỹ tới tháng 6/2026. | **Có số 19%, cần sửa diễn giải**: mức việc làm nhóm 22–25 trong nghề phơi nhiễm AI thấp hơn khoảng 19% so với đường phản thực dựa trên nhóm ít phơi nhiễm. Không riêng software; không phải tỷ lệ sa thải hay giảm tuyển dụng tuyệt đối của mọi công ty. Tác giả coi đây là chỉ dấu mô tả sớm, không phải ước lượng nhân quả AI. |
| Stack Overflow 69,3% gặp code có vẻ đúng nhưng sai | [SO 2026, Disruption](https://survey.stackoverflow.co/2026/technology/data/disruption), n=13.648, chọn nhiều đáp án; câu hỏi về lỗi AI gây tốn thời gian nhất trong năm qua. 9.452 chọn “Plausible but wrong code”. | **Xác minh được số và hiện tượng**. Không được thêm chữ “thường xuyên” vì câu hỏi không đo tần suất; cũng không suy ra 69,3% code do AI sinh đều sai. |
| TypeScript #1 theo GitHub Octoverse 2026 | [Octoverse 2026](https://blog.github.com/news-insights/octoverse/octoverse-commits-pushes-reach-new-highs-in-2026-as-developers-build-with-agents/), bản đã sửa phương pháp 6/11/2026; cửa sổ 1/10/2025–30/9/2026. Bao gồm repo public/private tùy metric, lọc spam/staff/bot nhận diện được. | **Xác minh được**: TypeScript đứng đầu theo contributor, tiếp đến Python/JavaScript. Đây là hoạt động trên nền tảng, không phải số vị trí tuyển dụng hay thị phần mọi ngôn ngữ. Không dùng dự báo 2027 như dữ liệu quan sát 2026. |
| Zod được dùng trong 78% app React hiện đại | [State of React **2025**, Other Tools](https://2025.stateofreact.com/en-US/other-tools/), mục Schema & Validation Libraries: 2.011 chọn Zod / 2.564 người trả lời câu hỏi ≈78,4%. Ấn bản 2025, truy cập 18/12/2026; ngày fielding chính xác chưa xác minh từ trang này. | **Xác minh được tỷ lệ làm tròn trong mẫu câu hỏi**, sai nếu gọi là 78% mọi app React hoặc số liệu 2026. Là câu hỏi nhiều lựa chọn về thư viện đã sử dụng; không đo số ứng dụng, không buộc mọi dự án dùng Zod. |
| Vite 92% satisfaction năm 2026 | Đã kiểm tra [State of JS 2025 Build Tools](https://2025.stateofjs.com/en-US/libraries/build-tools/) và tra trang [State of JS 2026](https://2026.stateofjs.com/en-US/); trang 2026 chưa truy xuất được dữ liệu phù hợp trong phiên. Biểu đồ có nhiều metric usage/satisfaction/interest; không có mẫu/slice gốc cho con số slide. | **Chưa xác minh** đúng số, năm và mẫu 92%; loại khỏi kết luận. Không thay bằng số từ bài tổng hợp hoặc nhầm usage thành satisfaction. Việc repo dùng Vite được đánh giá bằng build thực tế. |
| PostgreSQL “57,9% industry adoption” | [SO 2026 Technology](https://survey.stackoverflow.co/2026/technology/data), mục Databases: 6.984/12.061 người trả lời =57,9%, hỏi về công việc phát triển trong năm qua, nhiều lựa chọn. | **Xác minh được số**, không phải tỷ lệ doanh nghiệp toàn ngành. Tín hiệu hữu ích để học SQL/PostgreSQL; không phải lý do tự ý thay MongoDB của bài tập này. |
| “48% tech lead chỉ tin AI PR có automated tests” | [SO 2026 AI, Trust](https://survey.stackoverflow.co/2026/ai/data), n=14.304; 6.872/14.304 chọn chỉ tin khi dễ kiểm chứng đầu ra =48,0%. | **Số 48% có thật, diễn giải trên slide chưa xác minh**: đối tượng là người trả lời khảo sát, không riêng tech lead; câu hỏi không nói PR hoặc automated tests. Bằng chứng này hỗ trợ ưu tiên kiểm chứng, không chứng minh tỷ lệ tech lead đòi CI. |
| DORA: verification/instability tax, cần verification gates | [DORA insight 10/3/2026](https://dora.dev/insights/balancing-ai-tensions/) phân tích 1.110 câu trả lời mở của kỹ sư Google ở Q3/2025. Bài dẫn thêm [DORA report 2025](https://dora.dev/research/2025/dora-report/) cho liên hệ ở cấp delivery. | **Xác minh được hướng nhận định**: thời gian viết nhanh có thể chuyển sang audit; mức áp dụng AI cao gắn với cả throughput và instability. Không gán n=1.110 cho toàn bộ DORA report; không kết luận nhân quả hoặc “CI làm failure rate giảm X%” khi chưa có phép đo. |

Bối cảnh phương pháp SO: [Methodology 2026](https://survey.stackoverflow.co/2026/methodology) ghi 30.903
phản hồi hợp lệ từ 169 quốc gia, fielding 23/6–5/8/2026. Mẫu ở từng hàng trên là mẫu của **câu hỏi**,
không mặc định dùng tổng mẫu khảo sát làm mẫu số. Giới hạn tự chọn/recruit qua cộng đồng vẫn còn.
Các số được đánh dấu “chưa xác minh” không được dùng để chứng minh sáu kỹ năng bên dưới.

## Sáu nhóm kỹ năng và cách chứng minh bằng repo

### 1. TypeScript strict và runtime schema

Static types giúp phát hiện lỗi hợp đồng trước khi chạy; validation runtime xử lý dữ liệu mạng/file vẫn
không đáng tin. Hai lớp bổ sung cho nhau, không thể thay thế bằng một phép ép kiểu `as`.

**Đã có:** [mcp/tsconfig.json](../mcp/tsconfig.json), [qa/tsconfig.json](../qa/tsconfig.json) bật strict,
noUncheckedIndexedAccess, noUnused*; [mcp/src/server.ts](../mcp/src/server.ts) có Zod input/output schemas.
Workflow được cấu hình typecheck/ESLint TS, các lệnh này đã chạy đạt local. Client/server hiện còn JS/JSX; không nói toàn repo đã được typecheck strict.
**Đầu ra portfolio:** trình bày một input sai bị schema từ chối và một type error bị tsc phát hiện.
**Đề xuất tiếp:** chuyển dần API contract chung sang TypeScript; không cần viết lại toàn SPA để làm đẹp CV.

### 2. Kiến trúc React/component và ranh giới client/server

Cần giải thích ai sở hữu state, effect nào cần cleanup, dữ liệu nào công khai trong browser và nghiệp vụ
nào bắt buộc nằm trên server. Thuộc tên React/Next không thay thế được phân tích luồng dữ liệu.

**Đã có:** [AppProvider](../client/src/state/AppProvider.jsx) tách reducer/context;
[MediaPosts](../client/src/features/media/MediaPosts.jsx) quản lý loading/error/identity-stale result;
[media API client](../client/src/features/media/api.js) gửi token chỉ tới backend, binary trực tiếp storage.
Đây là Vite SPA React, **chưa có Next.js hoặc React Server Components**. E2E kiểm tra navigation,
theme giữ qua đổi tab, Evidence pagination/filter và form busy state.
**Đầu ra portfolio:** vẽ request flow client → ký → storage → verify → Post, chỉ rõ nơi private key không được đi qua.
**Đề xuất tiếp:** thử một trang Next/RSC nhỏ riêng để so sánh rendering/cache; không gắn nhãn kiến trúc đó cho repo hiện tại.

### 3. Backend, database, authentication và security

Kỹ năng cần chứng minh là xác thực danh tính, kiểm tra quyền sở hữu, dữ liệu hợp lệ, race/idempotency,
index/query và phạm vi credential; đổi database không tự tạo ra bảo mật.

**Đã có:** [routes/media.js](../server/src/routes/media.js) ràng buộc upload với UID, khóa verify,
chặn client URL/key giả; [Post](../server/src/models/Post.js) có timestamps/index/unique uploadId;
[verifyMedia](../server/src/services/verifyMedia.js) kiểm magic bytes và giải mã/tái mã hóa ảnh.
Vitest kiểm spoofed MIME, file hỏng/quá dung lượng, snapshot loại trailing payload; integration thật kiểm quyền/concurrency/replay.
**Giới hạn:** MongoDB là DB hiện tại; chưa có PostgreSQL. IAM/CORS cloud có hướng dẫn nhưng chưa kiểm tra S3 thật.
**Đề xuất tiếp:** luyện SQL, transaction và EXPLAIN bằng một bài riêng; giữ Mongoose 8 theo yêu cầu Lab 6 và theo dõi advisory.

### 4. CI/CD, testing và observability

Phân tầng test giúp phản hồi nhanh, còn trace/log giúp giải thích lỗi khi automation thất bại. Một file
workflow chưa đồng nghĩa với deploy, required checks hoặc branch protection đã bật.

**Đã có:** [.github/workflows/ci.yml](../.github/workflows/ci.yml), Vitest business suite,
node:test contracts, mongod integration và Playwright E2E có health check/failure artifacts.
[QA report](../qa/src/report.ts) lưu ledger, evidence và điều kiện đo LCP; INP giữ null khi thiếu đo tương tác.
**Chưa có:** deployment production, Sentry/OpenTelemetry exporter, SLO/alert dashboard thực.
**Đầu ra portfolio:** cho reviewer chạy một command, đọc một trace và đối chiếu một assertion với screenshot.
**Đề xuất tiếp:** sau khi được phép dùng hosting, bổ sung correlation ID, redaction, latency/error-rate metrics rồi mới đặt alert.

### 5. Kiểm chứng, debug và audit code do AI tạo

Cần đối chiếu API/package thật, tái hiện lỗi, đặt giả thuyết, sửa nhỏ và test lại; lời giải thích của model
không phải bằng chứng rằng phần mềm đã chạy.

**Đã có:** [qa/EVIDENCE.md](../qa/EVIDENCE.md) phân biệt MCP/browser thật, model chưa có key và approval mô phỏng.
Lỗi thiếu aria-busy được đo trước đó, sửa trong phần 3.1 và có [E2E regression](../e2e/media.spec.js).
Cài sạch còn phát hiện lockfile thiếu optional platform packages của lightningcss; đã bổ sung và kiểm tra npm ci.
**Đầu ra portfolio:** bảng “trước / sau / bằng chứng / giới hạn”, không ghi “AI tự sửa thành công” khi chỉ chạy kịch bản cố định.
**Đề xuất tiếp:** thêm một bug reproduction nhỏ vào mỗi PR sửa lỗi; theo dõi audit nhưng không force nâng major để che vấn đề.

### 6. MCP tooling và accessibility

Tool tốt cần schema rõ, quyền nhỏ, lỗi có thể phục hồi và approval độc lập. Accessibility cần dùng
accessible name, keyboard/focus và trạng thái, không chỉ nhìn màu hoặc screenshot.

**Đã có:** 5 tool trong [custom MCP](../mcp/README.md), external approval store,
[QA host actions](../qa/src/actions.ts), Playwright snapshot và DevTools diagnostics cùng browser test riêng.
E2E có label/name, Tab order, busy=true/false, lỗi SVG và ảnh tải thật sau backend xác minh.
**Giới hạn:** chưa đánh giá WCAG đầy đủ bằng screen reader, contrast/zoom/all flows; không tuyên bố chứng nhận.
**Đề xuất tiếp:** thử NVDA/VoiceOver, contrast/200–400% zoom và focus recovery sau lỗi; lưu bằng chứng thủ công có điều kiện đo.

## Lộ trình 4 tuần (đề xuất học, chưa thực hiện toàn bộ)

| Tuần | Trọng tâm | Đầu ra có thể kiểm chứng | Điều kiện hoàn thành |
| --- | --- | --- | --- |
| 1 | Types + hợp đồng runtime | Một module API nhỏ có TypeScript strict và Zod; bảng input hợp lệ/không hợp lệ | tsc sạch, ít nhất 3 ca biên/invalid input được test; giải thích static/runtime boundary bằng lời của mình |
| 2 | React + bảo mật backend | Demo form upload có state/error/a11y và sơ đồ quyền sở hữu; bài SQL/transaction độc lập nếu muốn học PostgreSQL | E2E tái hiện thành công/lỗi, token không xuất hiện ở request storage, chứng minh object không thuộc user bị từ chối |
| 3 | CI + debug + quan sát | Workflow PR, regression test, log/trace đã che dữ liệu; một báo cáo triage lỗi thật | npm ci và đủ quality gates local đạt; khi có quyền push mới lưu run URL; không gọi branch protection đã bật nếu chưa kiểm tra |
| 4 | MCP + accessibility + portfolio | Tool có schema/permission nhỏ và demo approve/cancel; kiểm tra keyboard + screen reader trên một flow | Chưa duyệt thì không ghi, source đổi thì từ chối, sau duyệt test lại; README nêu mock/cloud/model và phần chưa xác minh |

Kết luận thực hành: dùng sáu nhóm này để chọn bài tập và minh chứng có thể chạy lại. Thứ hạng công cụ
và mức phổ biến trong khảo sát không thay thế khả năng giải thích quyết định thiết kế, kiểm tra rủi ro
và đọc bằng chứng của chính dự án.
