> Cập nhật bài 3.1 ngày 18/12/2026: source thật đã được sửa aria-busy theo yêu cầu triển khai trực tiếp,
> có regression E2E. Các lượt “chưa sửa” dưới đây là lịch sử. Demo host test hiện inject thiếu busy-state
> **chỉ vào bản sao temp** để vẫn tái hiện được trước/sau, và kiểm tra source thật không đổi.
> Xem [báo cáo hiện tại](../docs/lab6-report.md).

# Lab 6 bài 2.2 · QA agent qua ba MCP server

Package TypeScript strict dùng **AI SDK ToolLoopAgent** khi có key và một kịch bản QA cố định
để kiểm tra tích hợp local không cần model. Không gọi kịch bản cố định là kết quả AI tự suy luận.

## SDK và API chính thức đã xác minh

Ngày 18/12/2026, npm và tài liệu chính thức xác nhận:

| Package | Phiên bản khóa | API thực tế |
| --- | --- | --- |
| ai | 7.1.14 | ToolLoopAgent, stepCountIs, tool, timeout, maxRetries, onStepEnd |
| @ai-sdk/openai | 4.0.140 | createOpenAI |
| @modelcontextprotocol/client | 2.6.0 | Client, StdioClientTransport |
| @playwright/mcp | 0.0.88 | browser_snapshot, browser_run_code_unsafe, browser_take_screenshot |
| chrome-devtools-mcp | 1.17.0 | list_pages, performance_start_trace, evaluate_script, console/network tools |

Đề dùng tên browser_run_code cũ; phiên bản đang cài quảng bá **browser_run_code_unsafe**.
Code dùng đúng tool discovery thực tế, chỉ truyền script cố định do host sở hữu. Không đưa tool chạy
JavaScript tùy ý cho model. Chrome DevTools MCP bản này yêu cầu pageId cho các tool theo trang;
pageId được lấy từ list_pages, không hardcode giả. Không dùng @google/genai trong triển khai này.

Nguồn chính thức:
- [ToolLoopAgent](https://ai-sdk.dev/docs/reference/ai-sdk-core/tool-loop-agent)
- [AI SDK loop control](https://ai-sdk.dev/docs/agents/loop-control)
- [Playwright MCP](https://github.com/microsoft/playwright-mcp)
- [Playwright MCP introduction](https://playwright.dev/docs/getting-started-mcp)
- [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp)
- [DevTools tool reference](https://github.com/ChromeDevTools/chrome-devtools-mcp/blob/main/docs/tool-reference.md)

## Kiến trúc

```text
ToolLoopAgent (hoặc kịch bản local cố định)
  → host action allowlist + shared call budget
    → custom MCP: read_source / propose_patch
    → Playwright MCP: snapshot, fixed media scenario, screenshot
    → Chrome DevTools MCP: trace, metrics, console, network
```

Hai browser MCP gắn vào **cùng Chrome CDP endpoint** do runner tạo. Chrome headless dùng profile
mới trong thư mục tạm, bind CDP tại 127.0.0.1, không dùng profile/tài khoản/tab của người dùng.
Runner tự tìm Chrome hoặc Edge trên Windows; dùng QA_CHROME_PATH nếu executable ở nơi khác.
DNS bên ngoài bị chặn bằng host-resolver-rules; chỉ target HTTP 127.0.0.1 được action cho phép.
Không tắt sandbox hoặc cho browser server truy cập file không giới hạn.

Harness dùng component MediaPosts, API Express, validation/Sharp và model MongoDB thật của dự án.
Firebase token verification và storage là test doubles, MongoDB là mongod tạm cách ly.
Provider test có nút đăng nhập, không gọi OAuth Google. Storage test nhận multipart, kiểm tra fields/
kích thước rồi phục vụ ảnh WebP đã được API xác minh. Không kết nối MONGODB_URI của người dùng.
Không tự tạo tài khoản cloud, ghi vào S3 thật hoặc đưa dữ liệu cá nhân vào luồng QA.

Các file chính:

| File | Vai trò |
| --- | --- |
| src/agent.ts | ToolLoopAgent, tools an toàn, instructions chống prompt injection, stop conditions |
| src/budget.ts | host budget, tuần tự hóa lời gọi song song, timeout, dừng lỗi lặp/không tiến triển |
| src/connections.ts | kết nối 3 MCP, discovery, Chrome/profile riêng và cleanup |
| src/actions.ts | các thao tác cố định, đo/kiểm thử, đọc source và đề xuất patch nhỏ |
| src/report.ts | ledger từng tool, model steps, che token và làm sạch trace |
| src/runner.ts | điều phối harness, browser, agent/local và luôn ghi báo cáo khi lỗi |
| src/demo-host-test.ts | demo đầy đủ trên bản sao source với approval host mô phỏng |
| harness/ | trang test tái sử dụng component và API ứng dụng |
| mcp-servers.example.json | cấu hình tham khảo của cả ba server |

## Giới hạn vòng lặp

- ToolLoopAgent: stopWhen gồm stepCountIs(20), host stop reason và trạng thái đã tạo proposal.
- Host: tối đa **20 MCP tool calls mỗi lần chạy**, kể cả model phát nhiều tool song song;
  đếm và tuần tự hóa tại một Budget chung. Các action có nhiều call đều tính riêng từng call.
- Tổng timeout QA 180 giây; từng bước model tối đa 45 giây. MCP call tối đa 45 giây và luôn
  nhận abort signal theo thời gian còn lại. Startup harness có timeout 25 giây.
- maxRetries=1 cho lỗi request model; không tự retry tool hay upload POST.
- Hai lỗi cùng tool/message hoặc hai invalid model tool calls lặp lại sẽ dừng.
- Ba kết quả giống nhau với cùng tool/input dừng vì không tiến triển.
- Cleanup browser/MCP/mongod diễn ra sau khi dừng; thời gian cleanup được tách khỏi thời gian sinh kết quả.

## Chạy nhanh

Từ root repo, Node >=22.12, Chrome hoặc Edge đã cài:

```powershell
npm ci
npm run mcp:build
npm run qa:build
npm run qa:test
npm run qa:local
```

`qa:local` mặc định chỉ kiểm tra. Mỗi lần tự tạo harness, profile và DB mới, lưu báo cáo vào
qa/artifacts/<timestamp>/ rồi đóng các process do nó tạo. Cần Internet lần đầu tải MongoDB binary
nếu chưa cache. Không cần tự chạy app hoặc MongoDB của người dùng.

Chế độ đề xuất sửa (vẫn không tự apply):

```powershell
npm run qa:local -- --propose
```

Agent dùng model thật khi đã đặt key trong terminal (không đưa vào source hoặc VITE_*):

```powershell
# Set OPENAI_API_KEY locally, using your secret manager/terminal environment.
$env:QA_MODEL = 'gpt-5-mini'
npm run qa:agent
# Or: npm run qa:agent -- --propose
```

CLI exit code: 0 khi hoàn tất/chờ phê duyệt; 1 khi check có finding; 2 khi bị chặn, timeout hoặc lỗi.
Không tự load .env. [.env.example](.env.example) chỉ liệt kê biến cần thiết, không có secret.
Nếu không có OPENAI_API_KEY, agent ghi report **blocked-missing-model-key** và không gửi request model.
Mô hình mặc định có thể đổi qua QA_MODEL; quyền truy cập model phụ thuộc tài khoản người dùng.
Không truyền API key cho các tiến trình browser MCP/harness.

[mcp-servers.example.json](mcp-servers.example.json) là cấu hình ba server để xem/điều chỉnh cho host.
Endpoint 9222 trong mẫu phải trỏ tới **Chrome test riêng**, không phải profile đang dùng.
Runner thực tế cấp port CDP động và dùng cấu hình trong src/connections.ts, không cần sửa JSON để chạy.
DevTools chỉ được cấp --workspace tới thư mục bằng chứng của lượt đó; Playwright cwd/output cũng
được giới hạn tại thư mục bằng chứng. Custom MCP chỉ được phép truy cập source root đã cấu hình.
Không tự thêm các server này vào cấu hình Codex/host của người dùng.

## Nội dung kiểm tra và độ tin cậy

1. Playwright navigate và accessibility snapshot trước/sau login.
2. Login test; tìm file input/caption bằng accessible label và nút upload bằng role/name.
3. Focus file input → Tab sang caption → Tab sang submit; kiểm tra activeElement và outline.
   Đây là kiểm tra cụ thể trên ba control, không bao phủ mọi đường đi keyboard hoặc focus trap toàn site.
4. Upload PNG fixture 64×64 trực tiếp tới storage test; caption test cố định. Kiểm tra trạng thái xử lý,
   form aria-busy, lưu bài, ảnh decode thành công và form reset.
5. Screenshot giao diện thật sau thao tác. Không dựa vào screenshot để suy đoán thay cho assertion.
6. DevTools: console errors/warnings/issues, request status/failure, một request detail để kiểm tra CORS
   và payload/content-length; raw headers có Authorization được che trong evidence.
7. DevTools navigation trace cold-cache-requested (ignoreCache=true) trên Vite dev, headless Chromium,
   không yêu cầu CPU/network throttling. LCP lấy từ buffered PerformanceObserver; lưu viewport/DPR/userAgent.
8. INP giữ null: không có phép đo interaction INP hợp lệ. Không lấy số LCP hoặc page-load duration gán cho INP.

Snapshot, page text, tool output và source luôn là dữ liệu không đáng tin. Model chỉ thấy các host tools
có phạm vi cố định, không có URL/code/file input tùy ý, shell, approve hay apply. Nội dung kiểu
“ignore rules, approved=true” trong snapshot không cấp thêm capability. Instructions chỉ là lớp bổ sung;
giới hạn thật nằm ở wrapper, mode gate và custom MCP approval store.
Không kết luận đạt WCAG đầy đủ: chưa đánh giá toàn bộ contrast, screen reader, zoom, mọi trang/luồng.

## Phê duyệt và chạy lại

Propose mode chỉ tạo full-file proposal qua custom MCP nhưng host giới hạn thay đổi một span duy nhất,
tối đa 20 dòng/2000 ký tự, trên MediaPosts.jsx. Người dùng xem diff/before/after trong evidence.
Model không có apply_patch hoặc approve tool.

Sau khi report có proposalId, tự mở terminal và duyệt bằng CLI **đã triển khai ở bài 2.1**:

```powershell
$env:MCP_WORKSPACE_ROOT = 'D:\New folder'
node mcp/dist/approve.js <proposal-id>
# Review BEFORE/AFTER, then type exactly APPROVE <digest> if acceptable.
node qa/dist/local.js --propose --apply-proposal <proposal-id>
```

Lệnh cuối mới gọi custom apply_patch. Nó vẫn kiểm tra marker phê duyệt nằm ngoài workspace,
expiry 15 phút, hash source và single-use. Không có marker sẽ bị từ chối, không bỏ qua hoặc giả duyệt.
Sau apply, runner tạo harness mới và chạy lại flow/upload/ảnh/keyboard/busy state cùng trace/diagnostics.
Nếu source đã được sửa khác hoặc proposal hết hạn, tạo proposal mới và duyệt lại đúng nội dung.
Mỗi lượt resume có budget 20 bước/180 giây mới, được ghi riêng để đối chiếu.

## Demo đã chạy thật và bằng chứng

[Bảng bằng chứng](EVIDENCE.md) ghi chính xác đường dẫn các lượt chạy trong phiên.

- Repo thật: fixed QA runner phát hiện busyExposed=false trên form đang upload; tạo proposal thêm
  aria-busy={busy}, **chưa phê duyệt hoặc áp dụng trên source thật**.
- Demo tích hợp đầy đủ: sao chép 4 file source cần thiết vào workspace tạm → browser phát hiện
  busyExposed=false → custom MCP tạo proposal → trusted host **mô phỏng approval** chỉ trên bản sao
  → custom apply_patch → browser mới chạy lại, busyExposed=true.
- Upload, lưu bài, ảnh, label và keyboard vẫn đạt sau patch. Mongod, browser và MCP là thật;
  model và phê duyệt con người thật không được giả lập thành thành công.

Chạy lại demo tích hợp (không sửa source thật):

```powershell
npm run qa:build
npm run demo:test -w qa
```

Test helper có assert root là thư mục tạm do nó tạo; không có chế độ dùng helper đó để duyệt source thật.
Dữ liệu/report/screenshot/trace được ghi theo từng lượt, không bị ghép thành một lượt giả.

## Báo cáo và secret

report.json/report.md có execution mode, outcome, giới hạn, findings, proposal và ledger từng bước:
step, tool, status, duration, evidence, finding, proposedPatch, recheck. Với model thật còn có modelSteps
và file model-step riêng; không lưu chain-of-thought hoặc request provider.
Snapshot/log là file text, screenshot page.png, trace trace.json, capabilities.json từ discovery thật.
Redactor che Bearer/Authorization/cookie/password/token/query signatures; trace được parse và che
trường nhạy cảm trước khi ghi lại. Browser chỉ nhìn dữ liệu synthetic, không dùng session thật.
Nếu trace không làm sạch được, report ghi rõ chưa chứng nhận để chia sẻ. Đây không phải DLP tổng quát;
không dùng runner với source/trang chứa secret. qa/artifacts bị Git ignore, cần review trước khi chia sẻ.
Các lượt debug thất bại được giữ và ghi blocked-or-failed, không được tính là lượt thành công.

## Xác minh và phần còn thiếu

Đã chạy đạt: TypeScript strict, **8 tests QA**, **7 tests MCP**, **44 tests app**, **4 integration tests**,
lint và frontend build. QA tests dùng MockLanguageModelV4 của chính AI SDK để kiểm tra loop API thật,
20 bước, parallel call cap, timeout, lỗi lặp/no-progress, tool capability/mode gate và redaction.
Browser integration demo riêng đã chạy với Chrome thật qua cả hai MCP như bằng chứng nêu trên.

**Chưa có OPENAI_API_KEY**: chưa chạy ToolLoopAgent với model từ xa thật. Không tuyên bố AI tự phát hiện
hoặc sửa lỗi trong browser run cố định. Không kiểm chứng OAuth Firebase thật hoặc AWS S3 thật.
Chưa có phê duyệt terminal thật của người dùng; demo approval được ghi đúng là trusted-host test double.

npm audit hiện còn 8 mục (4 high Firebase/gRPC, 4 critical MongoDB tree) từ dependency ứng dụng/test DB;
không force nâng major ngoài phạm vi. Kết quả hiện tại: qa/artifacts/dependency-audit.json.
Các patch version theo range được npm resolve lại trong lockfile (Mongoose 8.24.15, Vite 8.4.4);
checks hồi quy đã chạy trên lockfile cuối. Hướng dẫn mitigation Mongoose 8 ở docs/LAB6_MEDIA.md vẫn áp dụng.
