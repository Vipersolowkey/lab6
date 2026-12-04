# Rà soát Lab 5 — 04/12/2026

Phạm vi: yêu cầu văn bản của các prompt, không khẳng định đối chiếu được 8 ảnh đề chưa có trong phiên.
“Đạt test” không đồng nghĩa đã xác nhận toàn bộ tương tác trên browser hoặc chất lượng provider cloud.

## Bảng bằng chứng

| Yêu cầu | File triển khai | Cách kiểm tra | Kết quả thực tế |
| --- | --- | --- | --- |
| 0.1 reducer thuần, giữ state, unknown action | `client/src/state/appReducer.js` | `client/tests/appReducer.test.js` | Đã chạy thành công: đảo theme, giữ tab/theme, action lạ giữ identity, frozen input không bị sửa |
| 0.1 split context, DOM ngoài reducer | `state/contexts.js`, `state/AppProvider.jsx`, `App.jsx` | Đọc code, lint/build; kiểm tra dataset khi đổi theme | Đã kiểm tra code/lint/build; thao tác UI/dataset browser chưa chạy |
| 0.2 15 clips có ID, zero-effect pagination | `shared/sampleData.js`, `features/evidence/` | `client/tests/pagination.test.js` | Đã chạy thành công: 6/6/3, rỗng, clamp khi giảm trang, không mất/trùng clip |
| 0.2 container queries, 100dvh, vùng chạm | `client/src/styles.css` | Đọc CSS/build; thử 390/768/1440px | CSS đã có và build đạt; responsive trực quan chưa kiểm tra browser |
| 1.1 feed/snap/cover, observer .75, autoplay recovery | `features/reels/Reels.jsx`, `reels.css`, `playback.js` | `client/tests/playback.test.js`; cuộn video thật | Logic mô phỏng đã chạy thành công; media playback/autoplay thực chưa kiểm tra |
| 1.2 Express 5, Mongoose 8, Reel Number | `server/src/models/Reel.js`, `routes/reels.js` | `server/tests/reels.test.js` | Đã chạy thành công schema và HTTP contract 200/400/404/500/503 |
| 1.2 atomic endorsement + safe seed | `seedReels.js`, `server/integration/reels.test.js` | MongoDB thật cách ly + 25 PATCH song song | Đã chạy thành công: 0→25; seed lại giữ title/counter/timestamps |
| 2.1 Firebase Modular login và trạng thái UI | `features/chat/firebase.js`, `ChatAuthProvider.jsx`, `Chat.jsx` | Build và render không cấu hình; Google login thật | Build/render sample đạt; Google login cloud chưa kiểm thử do chưa có credentials |
| 2.1 room hook, latest handler, cleanup, stable keys | `useRealtimeRoom.js`, `subscription.js`, `messages.js` | `client/tests/chat*.test.js` | Đã chạy thành công helper/API tests; subscription cloud và hai cửa sổ chưa kiểm thử |
| 2.2 token, verified identity, input validation | `middleware/firebaseAuth.js`, `routes/chat.js`, `models/Message.js` | `server/tests/chat.test.js` | Đã chạy thành công thiếu/sai token, chống giả UID/name/role, dữ liệu sai, channel allowlist; verifier dùng test double |
| 2.2 Change Stream → Pusher, stream errors/cleanup | `services/messageRelay.js`, `services/pusher.js` | `server/integration/chat.test.js`, `tests/relay.test.js` | Đã chạy replica set thật → publisher mô phỏng; lỗi publisher vẫn giữ bản ghi, cleanup đạt; Pusher cloud chưa kiểm thử |
| 3.1 searchEvidenceClips read-only, lifecycle | `features/webmcp/tools.js`, `registration.js`, `WebMcpProvider.jsx` | `client/tests/webmcp.test.js` | Đã chạy thành công search, latest snapshot, unsupported, collision, async cleanup/remount; native WebMCP chưa kiểm thử |
| 3.2 xác nhận trước POST, hủy không gửi | `confirmation.js`, `ConfirmationDialog.jsx`, `tools.js` | Unit tests + `server/integration/webmcp.test.js` | Đã chạy thành công logic: decline/close 0 HTTP/0 write; approval mô phỏng 1 HTTP/1 write trên MongoDB thật; dialog tương tác thật chưa kiểm thử |
| 3.2 llms.txt đúng tool/API, không secret | `client/public/llms.txt` | Đọc nội dung; build copy và HTTP smoke test | Tài liệu đã tạo; kết quả smoke test được ghi ở mục dưới |
| CSS Modules, lucide, React tương thích | `WebMcp.module.css`, các package manifest/lock | Build, `npm ls --all`, peer metadata | Giữ React/DOM 19.3.1; không peer error; không cài styled-components/phosphor/react-ticker/MUI v4 |

## Các lệnh đã chạy

- `npm run lint`: đạt.
- `npm test`: **40/40 đạt**, không skip.
- `npm run test:integration`: **3/3 đạt**, không skip; database tạm cách ly đã cleanup.
- `npm run build`: đạt, gồm CSS Module và static llms.txt.
- `npm ls --all`: đã kiểm tra dependency tree, không có problem peer dependency.
- `npm audit`: phát hiện **4 mục high** thuộc nhánh Firebase Firestore → `@grpc/grpc-js@1.9.16`.
  App chỉ import Firebase App/Auth, không dùng Firestore, nhưng cảnh báo cây dependency vẫn còn.
  Không dùng `npm audit fix --force` để tự hạ Firebase xuống major cũ mà audit đề xuất.
  Chưa xử lý dứt điểm cảnh báo này; không báo dự án “không có lỗ hổng”.
- Đã thử `npm ci` để kiểm tra cài sạch nhưng Windows trả EBUSY khi xóa thư mục
  `node_modules/has-tostringtag`. Không ghi nhận ci thành công; dùng `npm install` để phục hồi dependency
  rồi kiểm tra lại các lệnh. Không thay đổi thiết lập bảo mật Windows để né khóa file.

Không thêm thư viện mới cho WebMCP/CSS. Đã giữ nguyên React và SDK Firebase/Pusher đang dùng.
React stable đang cài là 19.3.1, React DOM khớp; không nâng/hạ theo cụm “React 9” trong đề.
Trang chính thức [React Versions](https://react.dev/versions) hiện mô tả dòng 19.3;
metadata `npm view react dist-tags --json` cũng đã được kiểm tra.
WebMCP draft/Chrome thay đổi API so với proposal cũ; xem [WEBMCP.md](WEBMCP.md).

## Các mức hoàn thành

**Đã chạy thành công:** reducer/pagination, playback controller với đối tượng mô phỏng,
API/schema tests, MongoDB persistence/concurrency/Change Streams thật cách ly,
Pusher signature local với credentials test, tool confirmation logic và HTTP gate,
lint/build/dependency compatibility, render mẫu không cấu hình.

**Đã viết code nhưng chưa kiểm thử trong môi trường thật:** native WebMCP registration/execution,
`requestUserInteraction` của proposal cũ, dialog trusted click/Escape/focus trên browser,
cuộn/autoplay video và responsive trực quan, Google login/token verification bằng Firebase cloud,
Pusher subscribe/broadcast cloud và hai cửa sổ end-to-end, Docker/Atlas setup.

**Chưa triển khai:** exactly-once/outbox/persistent resume token, chat membership riêng từng phòng,
E2EE, buộc REST client có bằng chứng xác nhận được server ký, moderation/chống spam,
history quá 100 tin, gameplay upload thật, endorsement theo tài khoản, lưu theme/tab vào storage.
Không coi những phần này là đã có và không thêm ngoài phạm vi prompt.

## Cấu hình người dùng cần tự điền

| Nơi | Biến/cấu hình | Cần cho |
| --- | --- | --- |
| Client env | `VITE_API_URL` | Reels API và Chat thật; để rỗng dùng mẫu |
| Client env | `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` | Firebase Web Auth, giá trị công khai |
| Client env | `VITE_PUSHER_KEY`, `VITE_PUSHER_CLUSTER` | Pusher client, giá trị công khai |
| Server env | `PORT`, `CLIENT_ORIGIN` | Port/CORS; mặc định 3001 và localhost:5173 |
| Server env | `MONGODB_URI` | DB; Chat Change Streams cần replica set/Atlas |
| Server env | `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | Firebase Admin, secret chỉ ở server |
| Server env | `PUSHER_APP_ID`, `PUSHER_KEY`, `PUSHER_SECRET`, `PUSHER_CLUSTER` | Server ký private channel và phát event |
| Firebase Console | Google provider, support email, Authorized domains | Cho phép đăng nhập từ frontend |
| MongoDB | Replica set mới local port 27018 hoặc Atlas, network/database user | Cho phép stream insert |
| Browser tùy chọn | Môi trường/flag/origin trial WebMCP chính thức | Native tool; không cần cho app thường |

Không cần key AI model để chạy app hoặc test local tools. Không gửi secret/token qua chat.
`server/.env` và `client/.env` không được tạo sẵn với credentials thật.

## Hạn chế thực tế

- Không có bộ ảnh đề để khẳng định toàn bộ nội dung ngoài prompt đã khớp.
- Chế độ mẫu được ghi rõ, không giả gửi tin/endorsement thành công.
- Pusher private channels chỉ dành cho tài khoản Firebase đã xác minh; cả ba room là cộng đồng
  cho mọi tài khoản đã đăng nhập, không phải nhóm thành viên kín hoặc mã hóa đầu cuối.
- Sự kiện có thể mất/trùng khi stream lỗi, server restart/nhiều instance hoặc Pusher lỗi.
  Merge `_id` chỉ chống trùng trên UI; reload đối chiếu trong phạm vi 100 tin.
- REST auth không chứng minh người dùng đã bấm hộp thoại. Nội dung không thể bỏ qua gate trong tool,
  nhưng API vẫn cho phép các REST client có token hợp lệ gửi tin trực tiếp.
- Media ngoài và Google Fonts cần Internet; SVG và system font fallback vẫn có local.
- Cảnh báo npm audit nêu trên vẫn cần theo dõi upstream; không giấu bằng cấu hình tắt audit.

## HTTP/static smoke test

Đã chạy bản build bằng Vite preview tại `127.0.0.1:4173`:

- Trang chủ: HTTP 200.
- `/llms.txt`: HTTP 200; nội dung trùng file source và file trong `client/dist`.
- Hai entry JS/CSS của build: HTTP 200.
- SSR render Evidence cùng provider/panel: đúng 6 card; Chat mẫu render với gửi tin disabled.
- SSR render dialog có `<script>` trong nội dung: text được escape, không thành thẻ thực thi.
- Đây là static/SSR smoke test, không phải click/scroll/autoplay/native WebMCP browser test.

Sau lỗi EBUSY của npm ci, `npm install` đã phục hồi dependency thành công.
Đã chạy lại lint, build, 40 test thường, 3 integration và kiểm tra peer dependency: đều đạt.
Audit vẫn còn 4 mục high như đã nêu; không coi npm ci là thành công.
