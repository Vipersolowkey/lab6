# Chat · Exercise 2.1 và 2.2

Code đã hoàn thành, chưa có credentials cloud để kiểm tra đăng nhập Firebase và Pusher end-to-end.
Không gửi secret qua chat. Điền chúng vào `.env` local đã được gitignore.

## 1. Firebase Authentication

1. Mở Firebase Console, tạo/chọn một project.
2. Project settings → General → Your apps → thêm Web app. Lấy `apiKey`, `authDomain`, `projectId`, `appId`.
3. Authentication → Sign-in method → bật **Google**, chọn support email và lưu.
4. Authentication → Settings → Authorized domains → thêm `localhost` nếu chưa có.
   Khi deploy, thêm hostname frontend thực tế. Dùng URL `http://localhost:5173` cho lab.
5. Sao chép `client/.env.example` thành `client/.env` nếu chưa có. Điền cấu hình Web công khai:

   ```dotenv
   VITE_API_URL=http://localhost:3001
   VITE_FIREBASE_API_KEY=replace-with-web-api-key
   VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your-project
   VITE_FIREBASE_APP_ID=replace-with-web-app-id
   ```

6. Project settings → Service accounts → Firebase Admin SDK → tạo private key cho server.
   Giữ file tải về ở nơi riêng, không chép vào client hoặc commit repository.
   Chỉ lấy `project_id`, `client_email`, `private_key` để điền **server/.env**:

   ```dotenv
   FIREBASE_PROJECT_ID=your-project
   FIREBASE_CLIENT_EMAIL=replace-with-service-account-email
   FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nREPLACE_WITH_LOCAL_PRIVATE_KEY\n-----END PRIVATE KEY-----\n"
   ```

   Đây là giá trị mẫu, không phải key hoạt động. PEM dùng một dòng quoted với ký tự `\n`;
   server chuyển chúng thành xuống dòng. Hai phía phải thuộc cùng Firebase project.

Client dùng Firebase Modular SDK (`signInWithPopup`, `GoogleAuthProvider`, `onIdTokenChanged`).
Mỗi request lấy ID token bằng `user.getIdToken()`; Firebase SDK tự refresh khi cần.
Server dùng Admin `verifyIdToken(token, true)` để kiểm tra chữ ký, hạn token và revocation.
Không có chế độ bỏ qua xác minh trên server production; dependency injection chỉ dùng trong test.

## 2. Pusher Channels

1. Mở Pusher dashboard → Channels → tạo app, chọn cluster gần bạn, ví dụ `ap1`.
2. App Keys → điền **server/.env**:

   ```dotenv
   PUSHER_APP_ID=replace-with-app-id
   PUSHER_KEY=replace-with-public-app-key
   PUSHER_SECRET=replace-with-server-secret
   PUSHER_CLUSTER=ap1
   ```

3. Điền **client/.env** chỉ key và cluster tương ứng:

   ```dotenv
   VITE_PUSHER_KEY=replace-with-public-app-key
   VITE_PUSHER_CLUSTER=ap1
   ```

4. Không cần bật client events; app không phát tin từ trình duyệt trực tiếp qua Pusher.
5. Có thể xem Debug Console để đối chiếu `private-room-general` và event `message:new`.

Hook `useRealtimeRoom(roomId, onMessage)` dùng private channels, auth qua
`POST /api/v2/chat/pusher/auth`, Bearer Firebase ID token.
Server chỉ ký channel nằm trong allowlist ba room, không ký channel tùy ý do client đưa vào.
Callback mới nhất được cập nhật qua ref trong layout effect; thay callback không tạo connection mới.
Connection được tạo trong effect, cleanup unbind từng handler, unsubscribe room và disconnect.
Khi đổi room, reconnect hoặc unmount, request auth cũ cũng bị abort.
React StrictMode dev có thể mount/cleanup/mount lại để kiểm tra lifecycle; không phải connection trên mỗi render.

**Chính sách truy cập:** ba phòng là cộng đồng cho **mọi tài khoản Firebase đã đăng nhập**.
Đọc/gửi lịch sử và subscribe đều cần xác minh token; phòng không nằm trong allowlist bị từ chối.
Không có nhóm thành viên riêng theo phòng, không quảng cáo nội dung là bí mật giữa một nhóm người.
Pusher private channel ở đây kiểm soát subscribe; **không phải mã hóa đầu cuối**.
Thu hồi Firebase account không tự đá ngay một websocket đã được cấp quyền: cần reconnect/logout,
và chưa có cơ chế server cưỡng chế ngắt từng subscriber. Chưa triển khai chat moderation hoặc role-based rooms.

## 3. MongoDB local: replica set riêng, không đụng dữ liệu cũ

Change Streams cần replica set hoặc sharded cluster; MongoDB standalone không hỗ trợ.
Atlas là lựa chọn khác ở mục tiếp theo. Docker Desktop cần đang chạy.

File `compose.chat.yml` dùng port **27018** và volume riêng để tránh đổi database standalone
cổng 27017 đã dùng ở Reels. Chạy tại thư mục gốc:

```sh
docker compose -p guildspace-chat -f compose.chat.yml up -d
docker compose -p guildspace-chat -f compose.chat.yml exec chat-mongo mongosh --eval "rs.initiate({_id:'rs0',members:[{_id:0,host:'localhost:27017'}]})"
```

`rs.initiate` chỉ chạy lần đầu trên replica set mới. Nếu báo AlreadyInitialized, không reset nó.
Kiểm tra primary:

```sh
docker compose -p guildspace-chat -f compose.chat.yml exec chat-mongo mongosh --eval 'db.hello().isWritablePrimary'
```

Đợi kết quả `true`, rồi đặt server URI:

```dotenv
MONGODB_URI=mongodb://127.0.0.1:27018/guildspace_lab5?replicaSet=rs0&directConnection=true
CLIENT_ORIGIN=http://localhost:5173
PORT=3001
```

`directConnection=true` phục vụ ví dụ một node local với port ánh xạ Docker.
Replica set này là database **mới**: không tự chuyển dữ liệu Reels cũ từ port 27017.
Nếu muốn có Reels mẫu tại database mới, chạy `npm run seed`; script chỉ chèn bản ghi thiếu.
Không có seed chat giả vào MongoDB; người dùng tự gửi tin sau khi đăng nhập.

Dừng mà giữ dữ liệu:

```sh
docker compose -p guildspace-chat -f compose.chat.yml stop
```

Không dùng `down -v` nếu muốn giữ tin nhắn. Chưa chạy các lệnh Docker này trong phiên triển khai.

## 4. MongoDB Atlas thay cho local

1. Tạo/chọn deployment Atlas hỗ trợ Change Streams.
2. Database Access: tạo database user có quyền đọc/ghi database lab (khác Firebase user).
3. Network Access: cho phép IP máy phát triển; cập nhật nếu IP thay đổi.
4. Connect → Drivers → lấy URI `mongodb+srv://...`, thay tên database bằng `guildspace_lab5`.
5. Điền URI thật vào `server/.env`; URL-encode ký tự đặc biệt của password.
   Không đưa URI có mật khẩu vào biến Vite hoặc gửi qua chat.

## 5. Chạy và kiểm tra bằng hai cửa sổ

Sau khi điền env, restart cả hai tiến trình:

```sh
npm install
npm run dev
```

1. Mở `http://localhost:5173` trong hai cửa sổ. Dùng Incognito/profile khác nếu muốn hai tài khoản.
2. Vào Chat, nhấn Đăng nhập Google ở cả hai. Không có credentials thì chỉ xem mẫu, nút gửi tắt.
3. Chọn Sảnh chung. Kiểm tra nhãn đã subscribe Pusher và không có cảnh báo relay server.
4. Cửa sổ A gửi một tin. A thấy phản hồi POST; B phải nhận `message:new` không reload.
   Reload B: tin vẫn có trong MongoDB. Cùng `_id` chỉ hiện một lần dù event và POST cùng tới.
5. B chuyển sang Valorant, A gửi tiếp ở Sảnh chung: B không hiển thị tin của phòng cũ.
   Gửi ở Valorant rồi đổi về Sảnh chung: lịch sử mỗi room phải tách riêng.
6. Đổi phòng nhanh vài lần rồi đăng xuất: không còn cập nhật vào component cũ.
   Quan sát Pusher Debug Console/Network để tìm subscription trùng hoặc request auth cũ.
7. Tắt mạng/Pusher: hiện lỗi kết nối, không giả vờ realtime hoạt động. Tin POST thành công vẫn lưu MongoDB.
   Kết nối lại: hook subscribe rồi tải lịch sử để đối chiếu; nút Tải lại luôn có sẵn.
8. Thử tin rỗng, chỉ khoảng trắng, quá 2000 ký tự: UI/server từ chối.
   Gửi lỗi/timeout không tự retry: tải lại lịch sử trước khi gửi lại để tránh tin trùng.
9. Kiểm tra Reels, endorsement, Evidence pagination và đổi theme như trước.

History giới hạn **100 tin gần nhất**, thứ tự createdAt rồi `_id`; chưa có tải trang tin cũ.
Client merge history/POST/event theo `_id`, lọc room, không replace làm mất event vừa đến.
Không có outbox, queue bền vững, persistent resume token hoặc đảm bảo exactly-once.
Khi stream lỗi terminal, server đóng cursor và thử mở lại sau 3 giây từ thời điểm hiện tại;
có thể bỏ lỡ sự kiện trong khoảng trống. Pusher trigger lỗi chỉ ghi cảnh báo, không tự phát lại.
Server restart/nhiều instance có thể gây mất hoặc trùng sự kiện; merge chỉ tránh trùng trên UI.
Tải lịch sử khi subscribe/reconnect và thủ công giúp đối chiếu trong phạm vi 100 tin gần nhất.
Trạng thái relay được đọc lúc tải lịch sử, không phải một health feed realtime.

## 6. API và kiểm tra token

| API | Quyền |
| --- | --- |
| `GET /api/v2/chat/rooms` | Firebase ID token hợp lệ |
| `GET /api/v2/chat/rooms/:roomId/messages` | Token + room allowlist |
| `POST /api/v2/chat/rooms/:roomId/messages` | Token + room allowlist, body chỉ `{ "text": "..." }` |
| `POST /api/v2/chat/pusher/auth` | Token, body `{ "socket_id": "123.456", "channel_name": "private-room-general" }` |
| `GET /api/v2/chat/status` | Token; trạng thái relay server |

Không cần token để chạy hai phép thử sau trong PowerShell:

```powershell
curl.exe -i http://localhost:3001/api/v2/chat/rooms/general/messages
curl.exe -i -H "Authorization: Bearer invalid-token" http://localhost:3001/api/v2/chat/rooms/general/messages
```

Thiếu token → 401. Token sai/hết hạn → 401 **khi Firebase Admin đã cấu hình đúng**.
Nếu Admin chưa có credentials hoặc dịch vụ xác minh không sẵn sàng → 503; không giả vờ đã xác minh.
Với token hợp lệ lấy từ phiên đăng nhập của chính bạn, dùng Network DevTools kiểm tra GET/POST/auth.
Không chép token vào README, Git hoặc chat. POST thêm senderUid/senderName/role → 400;
server chỉ dùng danh tính đã xác minh, role từ custom claim `chatRole` hợp lệ hoặc mặc định member.
Room không có → 404; channel không được phép → 403; lỗi bất ngờ → 500 không lộ chi tiết driver.

Các endpoint cũ `/api/rooms/*` vẫn chỉ trả **fixtures mẫu công khai**, không trả Message collection.

## 7. Kiểm thử tự động và giới hạn

```sh
npm run lint
npm test
npm run build
npm run test:integration
```

Integration chạy mongod replica set thật cách ly bằng mongodb-memory-server; không đọc database của bạn.
Đã kiểm tra insert, persistence, payload đúng room, lỗi publisher không mất bản ghi, cleanup relay.
Firebase verifier và Pusher trigger dùng test doubles: **không đồng nghĩa đã test Firebase/Pusher cloud**.
Test thường kiểm tra schema, chống giả danh, token thiếu/sai, channel allowlist/signature local,
callback mới nhất, unbind/unsubscribe, loại event muộn sau cleanup và gộp tin theo `_id`.
Reels integration cũ vẫn kiểm tra 25 endorsement đồng thời và seed an toàn.
Binary MongoDB có thể cần tải ở lần chạy đầu.

Chưa chạy Google login/Pusher cloud hoặc hai cửa sổ browser end-to-end do thiếu cấu hình dịch vụ.
Không yêu cầu bạn gửi credentials trực tiếp; cấu hình local theo tài liệu rồi tự kiểm tra các bước trên.

Nguồn: [Firebase Google login](https://firebase.google.com/docs/auth/web/google-signin),
[Firebase token verification](https://firebase.google.com/docs/auth/admin/verify-id-tokens),
[Pusher private channel authorization](https://pusher.com/docs/channels/server_api/authorizing-users/),
[MongoDB Change Streams](https://www.mongodb.com/docs/manual/changestreams/).
