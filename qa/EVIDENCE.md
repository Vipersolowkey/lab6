> Các report bên dưới ghi trạng thái tại từng lượt lịch sử. Bài 3.1 đã sửa aria-busy trên source thật
> và thêm Playwright regression. Demo trước/sau vẫn dùng bản sao tạm, không viết lại bằng chứng cũ.
> Trạng thái hiện tại: [docs/lab6-report.md](../docs/lab6-report.md).

# Bằng chứng Lab 6 bài 2.2 · 18/12/2026

Đây là các lượt chạy thật **deterministic-local**, không phải model AI từ xa.
Tài khoản/storage là test doubles, MongoDB và Chrome/Playwright/DevTools/custom MCP chạy thật.

| Lượt | Kết quả | Bằng chứng |
| --- | --- | --- |
| Check-only source thật | 11 calls; phát hiện busy-state; proposal=null; CLI exit 1 đúng thiết kế | [Report](artifacts/2026-12-18T08-08-52-102Z/report.md) · [JSON](artifacts/2026-12-18T08-08-52-102Z/report.json) |
| Source thật, trước duyệt | 13 MCP calls; phát hiện busyExposed=false; proposal chờ duyệt | [Report](artifacts/2026-12-18T08-01-01-037Z/report.md) · [JSON](artifacts/2026-12-18T08-01-01-037Z/report.json) |
| Bản sao source tạm, trước duyệt | 13 calls; busyExposed=false | [Report](artifacts/2026-12-18T08-02-13-164Z/report.md) · [Screenshot](artifacts/2026-12-18T08-02-13-164Z/page.png) |
| Bản sao source tạm, sau host approval mô phỏng | 12 calls gồm apply_patch; busyExposed=true; upload/ảnh/keyboard vẫn đạt | [Report](artifacts/2026-12-18T08-02-35-990Z/report.md) · [JSON](artifacts/2026-12-18T08-02-35-990Z/report.json) · [Screenshot](artifacts/2026-12-18T08-02-35-990Z/page.png) |
| ToolLoopAgent không có key | blocked-missing-model-key; không gửi request model | [Report](artifacts/2026-12-18T08-02-35-402Z/report.json) |

[Demo host test manifest](artifacts/demo-host-test.json) ghi before/after, approval là SIMULATED,
originalSourceUnchanged=true và các assertion sau sửa. Không có phê duyệt người dùng thật trong manifest này.

Bằng chứng source thật:

- [Accessibility snapshot sau thao tác](artifacts/2026-12-18T08-01-01-037Z/07-playwright-browser_snapshot.txt)
- [Kết quả label/keyboard/upload/busy state](artifacts/2026-12-18T08-01-01-037Z/06-playwright-browser_run_code_unsafe.txt)
- [Console errors/warnings/issues: không có trong lượt thành công](artifacts/2026-12-18T08-01-01-037Z/09-devtools-list_console_messages.txt)
- [Network: GET posts 200, ký upload 201, storage 204, tạo bài 201](artifacts/2026-12-18T08-01-01-037Z/10-devtools-list_network_requests.txt)
- [Request detail với CORS header/payload và Authorization đã che](artifacts/2026-12-18T08-01-01-037Z/11-devtools-get_network_request.txt)
- [Trace Chrome đã làm sạch](artifacts/2026-12-18T08-01-01-037Z/trace.json)
- [Screenshot test UI](artifacts/2026-12-18T08-01-01-037Z/page.png)

LCP lượt source thật: 312 ms; viewport 762×428, DPR 1, headless Chrome 159,
Vite dev server, ignoreCache=true, không yêu cầu CPU/network throttle.
INP=null vì chưa có phép đo interaction hợp lệ. Đây là một phép đo local, không đại diện production.
LCP trước/sau của demo temp (344/324 ms) là hai lượt độc lập, không chứng minh patch cải thiện performance.

Các lượt thử hỏng được giữ riêng (07:56, 07:57, 07:58, 07:59 UTC) với outcome blocked-or-failed.
Trong đó lỗi CORS thuộc harness đang được hoàn thiện, không được trình bày là lỗi production đã sửa.
Artifacts được Git ignore nhưng hiện có trên máy; không xóa để làm đẹp báo cáo.
