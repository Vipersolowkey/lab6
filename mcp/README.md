# Guildspace Dev MCP · Lab 6 bài 2.1

Custom MCP server TypeScript strict giúp agent đọc repo, tìm mã, đề xuất và áp dụng sửa đổi có phê duyệt.
Không gọi model/LLM và không cần API key AI để chạy các tool. Chưa tự thêm cấu hình vào host của người dùng.

## Phiên bản đã xác minh ngày 18/12/2026

| Thành phần | Phiên bản cài và khóa | API dùng |
| --- | --- | --- |
| @modelcontextprotocol/server | 2.6.0 | McpServer, registerTool, createMcpHandler, serveStdio |
| @modelcontextprotocol/client | 2.6.0 (dev) | Client, StdioClientTransport, StreamableHTTPClientTransport |
| @modelcontextprotocol/node | 2.1.3 | toNodeHandler |
| zod | 4.6.7 | import * as z from zod/v4 |
| TypeScript | 7.1.2 | strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes, noUnused* |

Các tên package và spec 2026-07-28 trên đề **có thật**, không cần thay bằng SDK v1.
Dùng registerTool(name, config, handler) với z.object(...) cho cả input/output schema.
SDK v2 mặc định client vẫn có thể dùng negotiation cũ; tests pin bản 2026-07-28 để chứng minh
server phục vụ protocol mới. Không dùng initialize để tuyên bố đã negotiate bản 2026.

Điểm khác slide cần lưu ý: protocol 2026-07-28 đã bỏ GET stream và protocol-level sessions;
HTTP mới là per-request. createMcpHandler xử lý bản mới và legacy stateless theo mặc định.
Stdio dùng serveStdio(factory), không tự ghép transport kiểu v1 rồi gắn nhãn protocol mới.
Không tự tạo session ID hoặc tự cài JSON-RPC dispatcher.

Nguồn chính thức:
- [SDK v2 và package](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/README.md)
- [Server registration](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/servers/tools.md)
- [Stdio factory và stdout](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/serving/stdio.md)
- [HTTP handler và adapter](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/serving/express.md)
- [Migration protocol 2026-07-28](https://github.com/modelcontextprotocol/typescript-sdk/blob/main/docs/migration/support-2026-07-28.md)
- [Streamable HTTP spec](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/specification/2026-07-28/basic/transports/streamable-http.mdx)

## Cấu trúc

```text
mcp/
  src/workspace.ts    # path, symlink, hardlink, UTF-8, size and secret checks
  src/proposals.ts    # immutable proposal, external approval state, apply lock and conflict check
  src/server.ts       # 5 registered tools, Zod schemas and safe error results
  src/stdio.ts        # SDK stdio factory; diagnostics only on stderr
  src/httpServer.ts  # loopback HTTP handler, Origin/Host/token/body guards
  src/http.ts        # HTTP startup and shutdown
  src/approve.ts     # human terminal review, not an MCP tool
  src/demo.ts        # real component preview and optional interactive approval/apply
  src/tests/         # actual child process / filesystem / HTTP tests
```

## Cài đặt và chạy

Từ root repo, Node >=22.12:

```powershell
npm ci
npm run mcp:build
npm run mcp:test
$env:MCP_WORKSPACE_ROOT = 'D:\New folder'
node mcp/dist/stdio.js
```

Dòng cuối chờ client trên stdin. Thông báo readiness trên stderr; stdout chỉ dành cho frame MCP.
Không dùng npm wrapper có banner stdout làm command của MCP host. Cấu hình client chạy node trực tiếp.
Không cần khởi động MongoDB, Firebase hay Express ứng dụng để sử dụng MCP.

`MCP_WORKSPACE_ROOT` bắt buộc, lấy từ môi trường do host/người dùng đặt, không phải tool input.
MCP_STATE_HOME mặc định là `.guildspace-mcp` trong OS user profile, bắt buộc ngoài workspace.
State chứa proposal và approval theo hash root; không để trong Git, source hoặc thư mục public.
Không tự tải .env. Xem [.env.example](.env.example) để biết tên biến và cấu hình mẫu không có secret.

### Kết nối stdio

[client-config.example.json](client-config.example.json) là cấu hình mcpServers cho host hỗ trợ dạng JSON.
[codex-config.example.toml](codex-config.example.toml) có section Codex stdio và HTTP thay thế.
Sửa đường dẫn tuyệt đối nếu chuyển repo. Chỉ merge section vào host config; không ghi đè phần khác.
Cấu hình mẫu đã được kiểm tra JSON/TOML nhưng chưa nhập vào UI host/Inspector thật.

### Streamable HTTP local

```powershell
$env:MCP_WORKSPACE_ROOT = 'D:\New folder'
$env:MCP_HTTP_PORT = '3102'
$env:MCP_ALLOWED_ORIGINS = 'http://localhost:5173'
# Generate locally; do not paste the resulting token into source or chat.
$env:MCP_HTTP_TOKEN = node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))"
node mcp/dist/http.js
```

Endpoint: http://127.0.0.1:3102/mcp. Chỉ bind 127.0.0.1; không có tùy chọn bind public.
Host hợp lệ là 127.0.0.1 hoặc localhost với đúng port. Origin nếu có phải khớp toàn bộ origin
trong allowlist, gồm scheme và port; sai trả 403 trước khi vào SDK. Không nhận null/wildcard.
Native client không có Origin vẫn cần token. Tất cả request vào endpoint cần
Authorization: Bearer <MCP_HTTP_TOKEN>; thiếu/sai trả 401. Giới hạn body 256 KiB và request timeout 30 giây.
Cấu hình HTTP dành cho native MCP client; chưa cung cấp CORS/preflight cho browser app.
SDK quyết định method semantics và legacy stateless compatibility; không cấp session giả.
Không log token, Authorization, request body hoặc internal error stack.

## Công cụ

| Tool | Input chính | Output chính |
| --- | --- | --- |
| project_info | object rỗng | files, truncated, packages với name/scripts |
| read_source | path | text, bytes, sha256 |
| search_source | query, limit 1..50 | matches có path/line/text, truncated, scannedFiles/skippedFiles |
| propose_patch | path, expectedSha256, replacement | proposalId, digest, before, after, expiresAt, approvalRequired |
| apply_patch | proposalId duy nhất | applied, path, sha256 |

Lỗi dự kiến trả isError:true và text dễ hiểu; không làm chết tiến trình. Input sai được SDK
kiểm tra trước handler; không nhận trường lạ như shell, approved hoặc token. Unknown tool vẫn là lỗi protocol của SDK.
Không có tool chạy shell, install package, sửa env, đổi root hoặc tự phê duyệt.

## Ranh giới filesystem và ghi file

- Path tương đối dùng `/`; chặn absolute/drive/UNC, `..`, backslash, ADS `:`, percent encoding,
  dotfile/dot directory, tên thiết bị Windows, NUL, trailing dot/space.
- Chỉ đọc file UTF-8 thông thường với extension allowlist, tối đa 128 KiB; chặn mọi symlink/junction
  ở đường dẫn và hardlink nlink khác 1. realpath kiểm tra lại nằm trong root cố định.
- Bỏ node_modules, dist, build, coverage, outputs và mọi thư mục ẩn. Tối đa 500 file,
  4000 directory entries được xét và depth 8. Search literal, không regex, snippet tối đa 300 ký tự.
- Chặn .env và filename chứa secret/credential/service-account/token/private-key cùng một số signature
  credential trong nội dung. Đây không phải DLP toàn diện: secret bị đổi tên/nhúng tùy ý có thể không nhận ra;
  phải bảo đảm source cho phép đọc không chứa secret. Tên file trong listing cũng là dữ liệu không đáng tin.
- Chỉ sửa **file đã tồn tại** trong client/src, server/src hoặc shared với extension js/jsx/ts/tsx/css.
  Không sửa package scripts, CI, AGENTS.md, code MCP, approval state; không tạo/xóa file qua tool.
- Patch là full-file replacement có before/after và SHA-256, không phải shell patch hoặc unified diff.
  Mỗi proposal hết hạn sau 15 phút. Việc đề xuất chỉ ghi state bên ngoài, chưa thay source.

## Phê duyệt không thể tự cấp bằng tool input

1. Agent gọi propose_patch. Người dùng xem toàn bộ before/after trong kết quả.
2. Người dùng tự mở terminal, cùng workspace/state env, chạy:

```powershell
$env:MCP_WORKSPACE_ROOT = 'D:\New folder'
node mcp/dist/approve.js <proposal-id>
```

3. CLI yêu cầu stdin/stdout là TTY, từ chối piped input, in đầy đủ source trước/sau và digest,
   escape terminal control characters, rồi yêu cầu gõ chính xác `APPROVE <digest>`.
4. CLI ghi marker chứa đúng digest vào state ngoài workspace. Không có approval tool trong MCP.
   Agent chỉ nhận proposalId/digest; biết digest không đủ tạo marker thông qua các tool này.
5. apply_patch kiểm tra marker, hash source, expiry, path và lock exclusive. Tạo file tạm cùng directory,
   kiểm tra lại source rồi tiêu thụ approval trước khi atomic rename. Không ghi từng phần vào source.
   Một approval dùng một lần; source thay đổi sẽ bị từ chối để bảo toàn chỉnh sửa người dùng.

Threat model: host và OS user là bên tin cậy; dữ liệu repo, page content và MCP caller không đáng tin.
Agent có shell/filesystem toàn quyền dưới cùng OS account vẫn có thể vượt boundary này; host phải
kiểm soát các quyền ngoài MCP riêng. Windows bảo mật state dựa trên ACL profile người dùng;
mode 0700/0600 trong code không thay thế Windows ACL. Không chống tiến trình local độc hại
liên tục thay cấu trúc filesystem trong khoảng check/rename (TOCTOU). Không dùng cho multi-user remote service.
State proposal tồn tại trên disk sau expiry và cần người vận hành dọn định kỳ.
Crash sau consume trước rename có thể cần tạo và duyệt proposal mới; stale lock không tự bỏ qua.
Không có cơ chế âm thầm cấp lại approval hoặc rollback sửa đổi của người dùng.

## Demo component thật

Chạy preview an toàn:

```powershell
$env:MCP_WORKSPACE_ROOT = 'D:\New folder'
npm run mcp:build
node mcp/dist/demo.js --preview
```

Script dùng SDK Client, negotiate 2026-07-28, đọc project_info và
client/src/features/media/MediaPosts.jsx. Phát hiện form chưa expose trạng thái busy cho công nghệ
hỗ trợ và đề xuất thêm `aria-busy={busy}`. Nó thử apply trước approval và yêu cầu bị từ chối.
Preview đã chạy thật trên repo, source giữ nguyên, không có phê duyệt giả.

Để chạy trọn kịch bản với người dùng ở terminal:

```powershell
node mcp/dist/demo.js
```

Script tạo proposal mới, mở approve CLI kế thừa terminal để người dùng xem/gõ digest;
chỉ sau exit code thành công mới gọi apply_patch và read_source để xác minh aria-busy.
Hủy duyệt thì không gọi apply. Nếu component đã có cải tiến, demo dừng không tạo no-op patch.
Sau apply chạy npm run lint và npm run build. Demo ghi file thật chỉ khi người dùng duyệt đúng bản thay đổi.

## Kết quả kiểm tra thực tế

- TypeScript strict + declaration checking (không skipLibCheck) đạt.
- **7 tests MCP đạt**, bao gồm tiến trình stdio thật (modern/legacy), server/discover,
  tools/list và tools/call với cả input/output schema, lỗi input/path/file thiếu và server tiếp tục sống.
- Filesystem thật: .env, filename credential, signature private key, binary, file lớn, hardlink,
  junction vượt root; approval state trong root đều bị chặn.
- Workspace tạm: propose → từ chối apply chưa duyệt → **host approval mô phỏng trong test** → apply
  → đọc xác minh; concurrent apply chỉ một thành công; replay, sửa source sau review, tampered/expired
  proposal và CLI piped input đều bị từ chối.
- HTTP loopback thật: pin protocol mới và handshake legacy, list/call; Origin sai port/domain,
  Host sai, thiếu token, body lớn và method không hỗ trợ. SDK xử lý protocol/session semantics.
- Kiểm tra stdout từng dòng là JSON-RPC bằng child process; readiness chỉ trên stderr.
- Demo preview đọc component thật và đề xuất aria-busy, từ chối apply trước approval đã chạy.
- Chưa có phê duyệt terminal thật trong phiên, chưa áp dụng patch demo trên component thật;
  full approval/apply được xác minh bằng trusted-host test double trên thư mục tạm.
- Chưa kết nối vào UI host/Inspector hoặc model AI thật; không cần credentials cho tests nêu trên.
- Các advisory MongoDB/Firebase từ bài 1 còn nguyên; không force-upgrade ngoài phạm vi MCP.

Kiểm tra hồi quy từ root: npm run lint, npm test, npm run test:integration, npm run build.
Kiểm tra riêng MCP: npm run mcp:test. Không có thao tác deploy/push, xóa dữ liệu hoặc ghi secret vào repo.
