# Guildspace · Lab 5

## Exercise 3.1, 3.2 và kết quả rà soát cuối

Đã bổ sung `searchEvidenceClips`, `sendRoomMessage`, dialog xác nhận fallback bằng CSS Modules
và `/llms.txt`. Không cần WebMCP để mở/đổi tab hoặc dùng giao diện thường.
Adapter ưu tiên `document.modelContext` theo draft hiện tại; `navigator.modelContext` chỉ là
đường tương thích proposal cũ khi có đầy đủ register/unregister. Không tuyên bố native đã chạy.

- [Cách dùng/kiểm tra WebMCP và xác nhận](docs/WEBMCP.md)
- [Báo cáo đầy đủ: yêu cầu, file, cách kiểm tra và bằng chứng](docs/LAB5_AUDIT.md)
- [Cấu hình Firebase, Pusher, replica set/Atlas](docs/CHAT_SETUP.md)
- [Tài liệu tool/API công khai](client/public/llms.txt), URL khi chạy: http://localhost:5173/llms.txt

Chạy từ root sau khi cài Node >=22.12:

```sh
npm install
npm run dev
```

Để kiểm tra toàn bộ bằng lệnh: `npm run lint`, `npm test`, `npm run test:integration`, `npm run build`.
Integration tự dùng MongoDB tạm cách ly, không sửa database người dùng; lần đầu có thể cần tải binary.
Mặc định không có env: dùng mẫu. Các giá trị cần điền được liệt kê đầy đủ trong LAB5_AUDIT.md;
server credentials chỉ nằm trong server/.env, không đưa vào VITE_* hoặc gửi qua chat.

| Bài/yêu cầu | File triển khai | Cách kiểm tra | Kết quả thực tế |
| --- | --- | --- | --- |
| 0.1 reducer/split context | `client/src/state/`, `App.jsx` | Reducer test; đổi theme và xem html dataset | Logic test đạt; DOM interaction browser chưa chạy |
| 0.2 pagination/container queries | `features/evidence/`, `styles.css` | Next 6/6/3; lọc ở trang 3; tìm rỗng; resize | Pagination test đạt; CSS build đạt; responsive trực quan chưa chạy |
| 1.1 Reels frontend | `features/reels/` | Playback tests; cuộn video và thử autoplay | Logic observer mô phỏng đạt; playback browser chưa chạy |
| 1.2 Reels backend | `server/src/models/Reel.js`, `routes/reels.js`, `seedReels.js` | API và concurrent integration | MongoDB thật: 25 PATCH → 0 lên 25; seed giữ dữ liệu |
| 2.1 realtime frontend | `features/chat/` | Callback/cleanup/merge test; login và hai cửa sổ | Tests đạt; Firebase/Pusher cloud chưa kiểm thử |
| 2.2 realtime backend | `models/Message.js`, `routes/chat.js`, `services/messageRelay.js` | Token/spoof/room tests; real replica set | Persist + Change Stream thật → publisher mô phỏng đạt |
| 3.1 WebMCP read-only | `features/webmcp/tools.js`, `registration.js`, `WebMcpProvider.jsx` | Search local; native tool inspector | Logic/lifecycle mô phỏng đạt; native WebMCP chưa kiểm thử |
| 3.2 xác nhận/llms.txt | `confirmation.js`, `ConfirmationDialog.jsx`, `public/llms.txt` | Hủy/đóng/duyệt, kiểm tra POST; GET llms.txt | HTTP/MongoDB thật đạt với approval mô phỏng; native dialog chưa kiểm thử |

Kiểm tra nhanh bằng giao diện:

1. Theme: đổi hai lần; chuyển Reels/Evidence/Chat không làm mất theme.
2. Evidence: thử Previous/Next, lọc VALORANT khi ở trang 3, tìm chuỗi không tồn tại.
3. Reels: cuộn chậm qua ngưỡng .75; video cũ dừng, mới phát; thử Phát/Dừng/âm thanh.
4. Chat: cấu hình theo CHAT_SETUP.md, đăng nhập hai cửa sổ, gửi và đổi room; kiểm tra token thiếu/sai.
5. Evidence → “Công cụ hỗ trợ · Exercise 3” → tìm tên Minh. Đây là thực thi logic local, không giả WebMCP native.
6. Chat → panel tương tự → Xem trước xác nhận không gửi. Hủy/Escape/X không được có POST.
   Khi có auth/API, Xem và xác nhận gửi phải chờ thao tác xác nhận trên đúng room/text.
7. Browser có WebMCP: kiểm tra native theo WEBMCP.md; browser không có vẫn chạy bình thường.

Giữ React/React DOM **19.3.1** đang cài, không tự nâng/hạ theo cụm “React 9” trong đề.
CSS mới dùng Modules, icon lucide-react; không thêm styled-components, phosphor-react, react-ticker hay MUI v4.
`npm audit` còn **4 mục high ở nhánh Firestore/gRPC** đi kèm Firebase; chưa xử lý dứt điểm.
Không tự hạ SDK bằng audit fix --force. Xem giới hạn và các mức hoàn thành trong báo cáo audit.

## Chat — Exercise 2.1 và 2.2

Chat hiện có Firebase Google login, API lưu Message vào MongoDB và realtime qua Pusher private channels.
Hướng dẫn từng bước cấu hình Firebase/Pusher và MongoDB replica set local/Atlas:
**[docs/CHAT_SETUP.md](docs/CHAT_SETUP.md)**.

- Chưa cấu hình: giao diện mẫu chỉ xem; không giả vờ đã gửi tin hay kết nối realtime.
- Đã cấu hình: đọc/gửi và cấp quyền subscribe đều xác minh Firebase ID token trên server.
- Ba room là cộng đồng cho mọi tài khoản đăng nhập, không phải phòng kín theo thành viên hay mã hóa đầu cuối.
- Lịch sử 100 tin gần nhất; gộp theo `_id`; cleanup observer Pusher khi đổi room/unmount.
- Change Streams yêu cầu replica set/Atlas. `compose.chat.yml` chuẩn bị MongoDB riêng tại 27018,
  không thay database 27017 hiện có. Chưa tự khởi động Docker hoặc ghi vào database người dùng.
- Tests tích hợp dùng replica set MongoDB thật và Firebase/Pusher test doubles;
  cloud login/realtime hai cửa sổ chưa được kiểm tra vì thiếu credentials.

File mới: `client/src/features/chat/` (Auth provider, UI, hook, API, merge/subscription),
`server/src/models/Message.js`, `middleware/firebaseAuth.js`, `routes/chat.js`,
`services/firebase.js`, `services/pusher.js`, `services/messageRelay.js`,
`shared/chatProtocol.js`, các test chat và `compose.chat.yml`.
Auth provider bao bọc ứng dụng để trạng thái tài khoản trong sidebar và Chat nhất quán khi chuyển tab.

Monorepo React/Vite + Express 5/Mongoose 8. Đã triển khai code Exercise 0.1 đến 3.2 theo prompt.
Không có source Lab 4 hoặc 8 ảnh đề trong phiên để đối chiếu các yêu cầu ngoài văn bản.

## Chạy nhanh — không cần database

Cần Node.js >= 22.12 và npm. Chạy từ thư mục gốc:

```sh
npm install
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:3001
- Chạy riêng: `npm run dev:client`, `npm run dev:server` trong hai terminal.
- Dừng bằng Ctrl+C. `npm start` chỉ chạy backend, không phục vụ frontend build.
- Build: `npm run build`; xem build: `npm run preview -w client` (cổng 4173).

Không có `VITE_API_URL` hoặc để rỗng: Reels hiển thị 3 video mẫu và nhãn chế độ mẫu.
Endorsement disabled, không tăng số giả. Evidence dùng fixtures local; Chat dùng mẫu nếu chưa đăng nhập/cấu hình API.
Media ngoài cần Internet: hoa CC0, Big Buck Bunny và Sintel, **không phải gameplay**.
Poster SVG là ảnh minh họa local.

## Bật MongoDB và endorsement thật

1. Chạy MongoDB local. Nếu Docker Desktop đã chạy, có thể tạo container mới:

   ```sh
   docker run -d --name guildspace-lab5-mongo -p 127.0.0.1:27017:27017 -v guildspace-lab5-mongo:/data/db mongo:7
   ```

   Nếu container tên này đã tồn tại: `docker start guildspace-lab5-mongo`; không xóa container/volume.
   Có thể dùng MongoDB Community đã cài thay Docker.

2. Nếu chưa có `.env`, sao chép các file mẫu (giữ nguyên file đã cấu hình nếu có):

   ```powershell
   Copy-Item server/.env.example server/.env
   Copy-Item client/.env.example client/.env
   ```

   `server/.env`:

   ```dotenv
   PORT=3001
   CLIENT_ORIGIN=http://localhost:5173
   MONGODB_URI=mongodb://127.0.0.1:27017/guildspace_lab5
   ```

   Sửa `client/.env`:

   ```dotenv
   VITE_API_URL=http://localhost:3001
   ```

3. Chạy seed rồi khởi động lại client/server:

   ```sh
   npm run seed
   npm run dev
   ```

Seed dùng `_id` cố định và `$setOnInsert` với upsert; không gọi delete/drop.
Chỉ chèn reel chưa có, chạy lại không reset endorsement, chỉnh sửa hoặc timestamps.
Seed không tự chạy lúc server khởi động. Kiểm tra URI để chọn đúng database trước khi chạy.
Không có URI: seed báo lỗi, Reels API trả 503, các API mẫu vẫn chạy.
URI được cung cấp nhưng kết nối ban đầu thất bại: server báo lỗi và dừng.

Chỉ đặt URI có mật khẩu trong `server/.env`; không có secret thật trong source.
`VITE_*` công khai trong browser. Đổi env cần restart. `CLIENT_ORIGIN` phải khớp frontend;
preview cổng 4173 cần origin khác dev 5173. Dùng localhost nhất quán với cấu hình origin.

## API — Exercise 1.2

| Endpoint | Kết quả |
| --- | --- |
| `GET /api/v2/reels` | `{ data: [...], mode: "database" }` |
| `PATCH /api/v2/reels/:id/endorse` | `{ data: updatedReel }` |
| `GET /api/health` | HTTP service đang chạy, không phải kiểm tra MongoDB |
| `GET /api/clips` | 15 clip mẫu Evidence |
| `GET /api/rooms` | Phòng chat mẫu |
| `GET /api/rooms/:id/messages` | Tin nhắn mẫu chỉ đọc |

Schema: title, author, game, description, videoUrl, posterUrl, timestamps và
`endorsements: { type: Number, default: 0, min: 0 }`.
PATCH dùng `findByIdAndUpdate(id, { $inc: { endorsements: 1 } }, { new: true, runValidators: true })`.
Không nhận số đếm từ body, không read-modify-save. `$inc` nguyên tử tránh mất lượt khi request đồng thời.

- ID không phải ObjectId hex 24 ký tự: 400.
- ID hợp lệ, không có reel: 404.
- Database chưa kết nối: 503.
- Lỗi server/query bất ngờ: 500, không lộ stack/URI.
- Endorsement chưa yêu cầu authentication hoặc giới hạn mỗi tài khoản: mỗi PATCH thành công là một lượt.

Frontend khóa nút khi gửi, chỉ nhận số server trả về, không optimistic increment.
Lỗi/timeout hiển thị rõ, không tự retry PATCH vì server có thể đã commit request trước khi mất kết nối.
Dùng Tải lại để đối chiếu số đếm. Chưa đẩy số đếm realtime từ client khác.
API cấu hình nhưng lỗi: hiện Thử lại và lựa chọn Xem dữ liệu mẫu; không âm thầm giả thành công.

Không tạo likes kiểu String. Nếu có dữ liệu cũ: backup, dry-run thống kê kiểu dữ liệu;
chuyển giá trị số hữu hạn, hợp lệ và không âm sang endorsements Number; tách giá trị lỗi để xử lý thủ công.
Chạy migration riêng có log đối chiếu, không âm thầm đổi toàn bộ dữ liệu lỗi thành 0.

## Reels — Exercise 1.1

- Container fallback `height:100vh`, sau đó `height:100dvh`.
- Feed cuộn dọc, `scroll-snap-type:y mandatory`; mỗi reel snap đầu trang.
- Video `object-fit:cover`, muted ban đầu, playsInline, loop và native controls.
- IntersectionObserver theo viewport (bao gồm clipping của vùng cuộn), threshold 0.75:
  đủ tỷ lệ thì play, dưới tỷ lệ thì pause; document bị ẩn cũng pause.
- Bắt Promise lỗi từ play(), hiển thị hướng dẫn dùng Phát/native controls.
- Nút Phát/Dừng, Bật/Tắt tiếng, Endorse, nhãn truy cập theo reel, vùng chạm >=44px.
- Chặn play Promise trễ tiếp tục phát sau khi ra ngoài vùng nhìn.
- Cleanup disconnect observer, bỏ visibility listener, pause video và abort request frontend.
- Browser không có IntersectionObserver vẫn phát thủ công được bằng nút hoặc native controls.
- Không cần ticker; không cài react-ticker/MUI v4.

Kiểm tra thủ công:

1. Mở Reels, chờ media tải; video đủ 75% tự phát, mặc định tắt tiếng.
2. Cuộn chậm: reel cũ dưới 75% phải pause, reel mới đủ 75% phải phát.
   Có thể xem `paused` của từng video trong DevTools để xác nhận thay vì chỉ nhìn poster.
3. Thử Dừng/Phát, Bật/Tắt tiếng. Nếu autoplay bị chặn, dùng nút Phát hoặc native controls.
4. Đổi browser tab hoặc chuyển Evidence/Chat: video cũ phải ngừng.
5. API mode: nhấn Endorse, chờ phản hồi, reload vẫn giữ số. Tắt server thử lại phải báo lỗi.
6. Thử mobile/đổi hướng màn hình: feed theo viewport động. Thanh điều hướng mobile nằm trước feed;
   có thể cần cuộn trang để feed chiếm đủ viewport. Nút có vùng chạm ít nhất 44px.
7. Đổi theme rồi mở Evidence/Chat để kiểm tra màu; Reels giữ nền tối cho media.

## Test và kết quả thực tế

```sh
npm run lint
npm test
npm run build
npm run test:integration
```

- Lint/build đã chạy đạt; 40 test thông thường và 3 test tích hợp đạt.
- Playback test dùng observer/video mô phỏng: threshold, lỗi autoplay, Promise trễ,
  manual pause, hidden tab và cleanup. Không phải kiểm tra media pipeline/cuộn thực trên browser.
- HTTP test thường dùng model stub để kiểm tra contract và lỗi 500/503.
- Integration đã chạy với **mongod thật được mongodb-memory-server khởi động cách ly**:
  GET thành công, ID sai 400, không tồn tại 404, 25 PATCH đồng thời tăng từ **0 lên 25**.
  Seed lại giữ nguyên title sửa tay, số đếm và timestamps.
- Integration không dùng MONGODB_URI của người dùng; database tạm dừng/thu hồi sau test.
  Lần đầu có thể tải binary MongoDB và cần Internet.
- Không có MongoDB local ở 27017 trước phiên này, Docker daemon chưa chạy.
  Không tự khởi động Docker hoặc tạo database bền vững trên máy người dùng.
- Kiểm tra trực tiếp Chrome chưa hoàn tất: Computer Use chặn vì không xác định chắc chắn URL
  hiện tại để thực thi chính sách. Chưa khẳng định đã kiểm tra cuộn/autoplay trên browser thật.

## Evidence — Exercise 0.2

15 clip có `_id` ổn định, ảnh local, lọc trò chơi/tìm theo tiêu đề, người chơi và mô tả.
6 clip/trang; totalPages, startIdx, visibleItems tính trong render, không effect/state lưu mảng phân trang.
Dữ liệu giảm tự clamp page về trang cuối hợp lệ. Rỗng: Trang 0/0, Previous và Next disabled.
Container queries ở 36rem/58rem cho 1/2/3 cột, fallback auto-fit.

Kiểm tra: Next qua 3 trang (6/6/3 card); trang 3 lọc VALORANT về trang 1/1 với 5 clip;
tìm `khong-co-clip-xyz` để xem rỗng, Xóa bộ lọc phục hồi. Thử viewport 390px cho một cột.

## State — Exercise 0.1

useReducer với appReducer thuần: theme dark, activeTab reels; action lạ/payload sai giữ nguyên state.
AppProvider tách AppStateContext và AppDispatchContext; effect đồng bộ dataset.theme ngoài reducer.
ThemeToggle/GoToChat chỉ subscribe dispatch. Không cam kết loại bỏ render do parent/props/local state.
JSX dùng className. Theme/tab không lưu localStorage, reload về dark/Reels.

## File chính

```text
client/src/
  state/                     # Reducer, split context, AppProvider
  features/evidence/         # Card và pagination không effect
  features/reels/
    Reels.jsx                # Feed, API/mẫu, controls, errors
    playback.js              # Observer và lifecycle
    api.js                   # GET/PATCH, validation, timeout/abort
    reels.css                # 100dvh, scroll snap, responsive
  App.jsx                    # Navigation/theme/layout, trạng thái Firebase và Chat
  styles.css
client/public/images/        # SVG minh họa
client/tests/                # State, pagination, playback, API client
server/src/
  app.js                     # Express app, error handler
  index.js                   # Startup/shutdown
  db.js                      # Mongoose connection
  models/Reel.js             # Schema
  routes/reels.js            # List và atomic endorsement
  seedReels.js               # Seed chỉ chèn
server/tests/                # HTTP contract/schema, API mẫu
server/integration/          # MongoDB thật cách ly + concurrency
shared/sampleData.js         # Evidence/Chat fixtures
shared/reelSamples.js        # Reels fixtures và seed
client/.env.example
server/.env.example
package.json
package-lock.json
```

Chưa có upload gameplay, bình luận, endorsement theo tài khoản hoặc phân quyền thành viên riêng từng phòng.
Chat login/gửi tin/realtime đã có code; cloud end-to-end cần cấu hình theo docs/CHAT_SETUP.md.

Tham khảo: [Mongoose 8 atomic updates](https://mongoosejs.com/docs/8.x/docs/tutorials/findoneandupdate.html),
[Express 5 error handling](https://expressjs.com/en/5x/guide/error-handling/),
[IntersectionObserver](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API),
[React reducer/context](https://react.dev/learn/scaling-up-with-reducer-and-context).
