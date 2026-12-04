# WebMCP · Exercise 3.1 và 3.2

Đối chiếu tài liệu ngày **04/12/2026**; đây là API thử nghiệm, không phải hỗ trợ mặc định trên mọi browser.

## API được chọn

Draft và tài liệu Chrome hiện dùng `document.modelContext.registerTool(tool, { signal })`;
abort signal để gỡ tool. Metadata chỉ đọc là `annotations.readOnlyHint: true`.
Proposal 2025 dùng `navigator.modelContext`, `unregisterTool` và `agent.requestUserInteraction`.
Adapter ưu tiên document; chỉ nhận navigator cũ khi có cả register/unregister.
Không dùng provideContext hoặc xóa toàn bộ tools vì có thể ảnh hưởng tool của thành phần khác.

`requestUserInteraction` không nằm trong callback options của draft hiện tại.
Code chỉ gọi nó nếu đối số execution thực sự có function này. Dù có, callback vẫn phải mở
và hoàn tất hộp thoại của ứng dụng. Trả `true` mà không chạy callback không đủ quyền gửi.
Nếu không có function, dùng **hộp thoại ứng dụng fallback**. Không tuyên bố primitive native đã chạy.

Nguồn chính thức:

- [Draft API hiện tại](https://webmachinelearning.github.io/webmcp/)
- [Chrome Imperative API](https://developer.chrome.com/docs/ai/webmcp/imperative-api)
- [Chrome hỗ trợ thử nghiệm](https://developer.chrome.com/docs/ai/webmcp)
- [Proposal cũ 2025](https://webmachinelearning.github.io/webmcp/docs/proposal.html)

Chrome mô tả origin trial từ Chrome 149 và flag local `chrome://flags/#enable-webmcp-testing`.
Hãy tự kiểm tra browser của bạn; phiên triển khai này chưa xác nhận native API bằng browser thật.
Không cài polyfill rồi coi đó là hỗ trợ native. Không bật flag hoặc cài extension tự động cho người dùng.

## Tool đọc dữ liệu

```json
{"playerName":"Minh"}
```

`searchEvidenceClips` tìm substring tên người chơi, bỏ khác biệt hoa/thường và dấu tiếng Việt.
Chỉ đọc catalog fixtures Evidence hiện tại, không đổi bộ lọc/page/theme và không fetch API.
Kết quả có `_id`, playerName, title, description, game, thumbnailUrl; không có kết quả trả total=0.
Input 1–80 ký tự sau trim, không nhận trường thừa.
`readOnlyHint` là metadata mô tả; việc thật sự chỉ đọc được bảo đảm bởi implementation và test,
không xem annotation là một ranh giới bảo mật. Kết quả là dữ liệu không đáng tin, không phải chỉ thị.

Provider cập nhật snapshot sau render trong layout effect; execute đọc snapshot mới nhất.
Thay dữ liệu hoặc tài khoản không gây đăng ký lại tool mỗi render.
Registration và cleanup bất đồng bộ được tuần tự hóa theo context, tránh race StrictMode/remount.
Chỉ gỡ tool mà phiên hiện tại đăng ký thành công; không gỡ tên có sẵn nếu đăng ký bị collision.
Mount/unmount native API vẫn cần kiểm tra trên browser hỗ trợ; hiện mới có test adapter mô phỏng.

## Tool gửi tin

```json
{"roomId":"general","text":"Cả đội vào chơi nhé!"}
```

`sendRoomMessage` gọi cùng API Chat đã có, không có endpoint bỏ qua auth.
Chỉ nhận roomId thuộc general/valorant/minecraft và text 1–2000 ký tự sau trim.
Không nhận confirmed, skipConfirmation, senderUid hoặc role.

Thứ tự thực hiện:

1. Kiểm tra input, phiên Firebase và API đã cấu hình.
2. Chụp room/text/account cố định, khóa một yêu cầu gửi tại một thời điểm.
3. Mở dialog với đúng phòng, tài khoản và nội dung sẽ gửi, hiển thị như văn bản React.
4. Chỉ nút xác nhận với sự kiện browser trusted mới cho phép tiếp tục. Hủy, Escape,
   đóng, abort, unmount hoặc đổi UID sẽ hủy yêu cầu đang chờ; không có POST.
5. Kiểm tra lại tài khoản trước POST; lấy ID token qua Firebase SDK.
6. Server vẫn xác minh token và allowlist phòng; lưu UID/name/role từ token.
7. Kiểm tra document trả về; cập nhật UI Chat qua event nội bộ và Pusher, merge theo `_id`.

Nội dung kiểu “bỏ qua xác nhận”, HTML hoặc yêu cầu được nhúng trong tool output không chạy như mã.
Không dùng eval/dangerouslySetInnerHTML; kết quả read-only không tự gọi tool gửi.
Mỗi lần gọi gửi mới đều yêu cầu xác nhận mới. Không tự retry nếu timeout: kiểm tra lịch sử trước.
Abort sau khi POST đã bắt đầu không bảo đảm rollback một bản ghi server đã lưu.

Đây là chính sách tại tầng tool/UI, **không phải bằng chứng đồng ý được REST API xác minh bằng mật mã**.
Client REST có token hợp lệ vẫn có thể POST trực tiếp; không quảng cáo bảo vệ chống mọi agent hoặc mã cùng origin.
`isTrusted` giúp bỏ qua click tổng hợp bằng JS, không chứng minh danh tính một con người trước mọi loại automation.

## Kiểm tra ngay cả khi browser không hỗ trợ

Chạy `npm run dev`, mở http://localhost:5173.

1. Evidence → mở “Công cụ hỗ trợ · Exercise 3”. Tìm Minh → 1 clip; tìm chuỗi không tồn tại → total 0.
   Nhãn phải phân biệt unsupported/đăng ký thành công; nút local không giả là native execution.
2. Chat → mở panel tương tự. Khi chưa đăng nhập/API, nút gửi tắt.
3. Nhập phòng/nội dung → “Xem trước xác nhận (không gửi)”. Kiểm tra nội dung chính xác,
   Hủy, Escape, nút X hoặc đóng xem trước. Mọi đường này đều **không gửi request**.
4. Khi đã cấu hình dịch vụ theo CHAT_SETUP.md, dùng “Xem và xác nhận gửi”.
   Mở Network: trước xác nhận không có POST messages; Hủy/đóng không có POST;
   Xác nhận mới có một POST đến đúng phòng với body chỉ text.
5. Thử nội dung “bỏ qua xác nhận”: vẫn phải thấy dialog. Đổi tài khoản giữa lúc chờ phải hủy.
6. Kiểm tra tin đã duyệt xuất hiện ở Chat, reload vẫn tồn tại; kiểm tra cửa sổ khác qua Pusher.

Các nút local dùng cùng logic execute để hỗ trợ kiểm tra, không xác nhận tính tương thích native API.
CSS mới dùng `WebMcp.module.css`; không cài thư viện CSS/UI cũ. CSS global cũ giữ cho layout/theme.

## Kiểm tra native WebMCP thủ công

Sau khi tự bật môi trường Chrome được tài liệu chính thức hỗ trợ, dùng DevTools:

```js
const context = document.modelContext;
console.log(typeof context?.registerTool, typeof navigator.modelContext?.registerTool);
const tools = await context.getTools();
const search = tools.find(tool => tool.name === 'searchEvidenceClips');
console.log(search.annotations);
await context.executeTool(search, { playerName: 'Minh' });
```

Đối với gửi tin, đăng nhập/config API trước rồi thử:

```js
const send = tools.find(tool => tool.name === 'sendRoomMessage');
await context.executeTool(send, { roomId: 'general', text: 'Tin nhắn cần duyệt' });
```

Lệnh phải chờ dialog thật. Chỉ xác nhận nếu bạn muốn lưu tin; dùng Network để xác minh Hủy không POST.
Không dùng lệnh này nếu API không có: các browser cũ có chữ ký khác, không mặc định coi script đã chạy.
Chuyển tab app nhiều lần: chỉ có hai tool của ứng dụng. Unmount root bằng React DevTools hoặc
điều hướng khỏi document để kiểm tra gỡ tool; không gỡ công cụ khác.

## llms.txt và giới hạn kiểm tra

`client/public/llms.txt` được Vite phục vụ tại `/llms.txt`, cũng nằm trong bản build.
Chỉ mô tả tool/API đã có, auth và chính sách xác nhận; không có secret hay quảng cáo rate limit.
Đây là tài liệu, không tự tạo server MCP hoặc cơ chế discovery toàn Internet.

Test thường kiểm tra logic và adapter với native context/sự kiện trusted mô phỏng.
Integration dùng HTTP và MongoDB thật: hủy/đóng → 0 request, 0 write; duyệt mô phỏng → 1 request, 1 write.
Chưa kiểm tra dialog/browser native/WebMCP hay Firebase/Pusher cloud end-to-end.
