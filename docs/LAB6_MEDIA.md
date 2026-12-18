# Lab 6 · Bài 1.1 và 1.2

## Phạm vi và lựa chọn

Phát triển trực tiếp từ Lab 5 tại `D:\New folder`. Tái sử dụng Express 5, Mongoose 8,
Firebase ID token, React/Vite và AuthProvider. Repo không có GridFS hoặc multer-gridfs-storage;
không có dữ liệu GridFS cần di chuyển, không xóa collection/binary cũ.

Chọn AWS S3 vì signed POST policy có điều kiện content-length-range. Không dùng presigned PUT
và không tuyên bố PUT tự giới hạn 5 MiB. MIME khai báo bị ràng buộc bởi chữ ký nhưng vẫn là dữ liệu
client cung cấp, không chứng minh nội dung là ảnh. Không dùng Multer vì binary upload đi thẳng S3.

## Kiến trúc

1. Firebase login → POST `/api/v2/media/uploads/sign` với `{mimeType,size}`.
2. Server tạo UUID, prefix quarantine theo SHA-256 UID, lưu MediaUpload gắn chủ sở hữu và hạn 300 giây.
3. Client POST multipart trực tiếp tới S3 với signed fields; file là field cuối cùng. Không gửi Firebase token sang S3.
4. POST `/api/v2/media/posts` chỉ nhận `{uploadId,caption}`. Không chấp nhận URL/key/authorId từ client.
5. Server kiểm tra chủ sở hữu, hạn, khóa pending → verifying bằng atomic update; đọc tối đa 5 MiB,
   đối chiếu dung lượng và magic bytes, giải mã ảnh hoàn chỉnh bằng sharp giới hạn 20 megapixel.
   Chấp nhận JPEG/PNG/WebP tĩnh, tái mã hóa WebP và bỏ metadata. SVG/video không hỗ trợ.
6. Ghi snapshot đã xử lý vào key verified UUID riêng. Chữ ký upload không cho ghi key verified.
   Dù quarantine bị ghi đè khi chữ ký còn hạn, ảnh bài đăng vẫn là snapshot đã kiểm tra.
7. MongoDB chỉ chứa metadata Post (authorId, mediaUrl, storageKey, mimeType, size, caption, timestamps).
   Index createdAt/_id phục vụ feed; authorId/createdAt phục vụ lọc theo tác giả; uploadId unique chống trùng.
8. GET `/api/v2/media/posts` trả 30 bài mới nhất và displayUrl GET có chữ ký 300 giây.
   mediaUrl lưu trong DB là đường dẫn API ổn định, không lưu URL có chữ ký hết hạn.
   Endpoint mediaUrl cần Bearer token; UI dùng displayUrl để hiển thị ảnh.

Cả bucket riêng tư, bật toàn bộ S3 Block Public Access, Object Ownership bucket-owner-enforced,
không cấp public ACL/policy. Người đã đăng nhập được xem feed cộng đồng; không phải album riêng từng người.
Link GET là bearer capability có thể chia sẻ trong 300 giây. UI có nút làm mới khi link hết hạn.

## Cấu hình

Node >=22.12. Chạy từ root:

```sh
npm ci
npm run dev
```

Chỉ sao chép `.env.example` nếu `.env` chưa tồn tại, không ghi đè cấu hình đã có.
`server/.env`: PORT, CLIENT_ORIGIN, MONGODB_URI, thông số Firebase Admin như hướng dẫn
[CHAT_SETUP.md](CHAT_SETUP.md), AWS_REGION, MEDIA_S3_BUCKET và AWS credentials.
Dùng AWS default credential chain/IAM role khi hosting; local có thể dùng AWS profile hoặc
AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY/AWS_SESSION_TOKEN. Không đặt chúng trong VITE_*.
`client/.env`: VITE_API_URL=http://localhost:3001 và cấu hình Firebase Web như file mẫu.
Pusher không cần cho tính năng media.

Tạo bucket S3 general purpose trong region đã cấu hình, giữ private và default encryption.
CORS bucket (sửa origin cho đúng frontend; 127.0.0.1 khác localhost):

```json
[{"AllowedOrigins":["http://localhost:5173"],"AllowedMethods":["POST","GET","HEAD"],"AllowedHeaders":["*"],"ExposeHeaders":["ETag"],"MaxAgeSeconds":300}]
```

IAM identity policy tối thiểu (thay YOUR_BUCKET bằng tên thật):

```json
{"Version":"2012-10-17","Statement":[
 {"Effect":"Allow","Action":["s3:PutObject","s3:GetObject"],"Resource":"arn:aws:s3:::YOUR_BUCKET/quarantine/*"},
 {"Effect":"Allow","Action":["s3:PutObject","s3:GetObject"],"Resource":"arn:aws:s3:::YOUR_BUCKET/verified/*"}
]}
```

Không cấp quyền ghi anonymous. Chỉ server nắm credentials có thể ký request; client chỉ có capability
cho một key quarantine với MIME và số byte chính xác. Cấu hình lifecycle riêng cho prefix quarantine/
để hết hạn sau 1 ngày (và noncurrent versions nếu bật versioning). Code không tự bật lifecycle hoặc xóa
object/dữ liệu trên tài khoản. Không đặt lifecycle xóa toàn bộ verified vì chứa ảnh bài đăng.

## Kiểm tra bảo mật và giới hạn

- Firebase token bắt buộc cho mọi route media; xác minh server-side, không tin UID ở body.
- Rate limit theo UID: 30 yêu cầu/phút cho cả nhóm media; memory store phù hợp một instance.
  Cần shared store khi chạy nhiều instance. Firebase verification xảy ra trước limiter theo UID;
  triển khai public cần thêm giới hạn lưu lượng ở reverse proxy.
- Signed POST có key chính xác, MIME chính xác, content-length-range bằng kích thước đã khai báo
  (1..5242880 bytes), hạn 300 giây. Backend vẫn kiểm tra lại byte thực.
- JSON tối đa 16 KiB; caption tối đa 2000 ký tự. Lỗi backend bất ngờ không lộ stack/credentials.
- Binary upload không đi qua Express nhưng bước xác minh có tải ảnh về bộ nhớ backend, tối đa 5 MiB
  input mỗi request; giải mã ảnh cần thêm RAM. Không tuyên bố toàn bộ pipeline bỏ qua bộ nhớ server.
- Sharp decode/re-encode không phải antivirus tổng quát. Có giới hạn pixel và không hỗ trợ ảnh động.
- Khi response lưu bài bị mất, tải lại danh sách trước khi đăng lại. Hoàn tất lại cùng uploadId trả
  bài đã có; thao tác đồng thời bị 409 khi đang xử lý.
- Nếu process chết trong verifying, phiên đó có thể bị kẹt; người dùng tạo phiên mới.
  TTL dọn metadata upload sau expiresAt + 1 ngày. Lifecycle S3 phải cấu hình riêng.
- Nếu storage write thành công nhưng DB write thất bại, có thể còn object verified mồ côi;
  chưa có worker đối soát/thu hồi. Không tự động xóa object để tránh xóa nhầm dữ liệu.
- Không có credentials S3/Firebase trong phiên: chưa xác minh cloud E2E hoặc thao tác browser thật.

## Kiểm chứng phiên bản và điểm khác slide

Dependency thực tế sau cài: Express 5.3.0, Mongoose 8.24.12, AWS SDK 3.1193.0,
sharp 0.35.6, express-rate-limit 8.7.6; phiên bản chính xác được khóa trong package-lock.json.
Express 5 tự chuyển rejected async handler tới error middleware; db.connect dùng Promise,
không có callback, useNewUrlParser hoặc useUnifiedTopology.

Không cần Multer. Slide ghép tiêu đề v2.5 với mốc >=2.3.0 và một advisory cụ thể;
mốc này không phải cam kết đã vá mọi lỗi. Danh sách advisory chính thức còn có lỗi công bố sau đó.
Không thêm package không dùng chỉ để khớp số phiên bản.

npm audit hiện còn 4 high ở Firebase/gRPC và 4 critical ở cây MongoDB/Mongoose/test server.
Không force-upgrade Mongoose 9 trái yêu cầu. Mongoose 8.24.14 hiện vẫn pin driver ~6.20.0.
Theo advisory SRV, dùng mongodb:// với host list tránh nhánh DNS SRV bị ảnh hưởng;
server/src/db.js từ chối mongodb+srv:// và tham số timeoutMS. Atlas cần lấy standard connection
string chứa danh sách host, TLS và replicaSet từ Atlas, không tự suy đoán hostname.
Không bật OIDC callback/ENVIRONMENT tùy ý; ứng dụng dùng credentials MongoDB do người vận hành cấu hình.
Đây là giảm rủi ro theo cấu hình, không phải đã vá driver hay audit sạch.
Báo cáo audit tại [LAB6_AUDIT.json](LAB6_AUDIT.json).

Nguồn chính thức đã kiểm tra ngày 18/12/2026:
- [Express 5 async error handling](https://expressjs.com/en/5x/guide/error-handling/)
- [Mongoose 8 migration](https://mongoosejs.com/docs/migrating_to_8.html)
- [AWS SDK presigned POST](https://github.com/aws/aws-sdk-js-v3/tree/main/packages/s3-presigned-post)
- [S3 CORS](https://docs.aws.amazon.com/AmazonS3/latest/userguide/enabling-cors-examples.html)
- [S3 presigned URLs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html)
- [Sharp input metadata](https://sharp.pixelplumbing.com/api-input/)
- [Multer advisories](https://github.com/expressjs/multer/security/advisories)
- [MongoDB SRV advisory](https://github.com/advisories/GHSA-qmhq-mh7j-xr7c)
- [MongoDB timeout advisory](https://github.com/advisories/GHSA-77w5-j825-v4qm)

## Kiểm thử và demo

```sh
npm run lint
npm test
npm run test:integration
npm run build
```

Đã chạy đạt: lint, build, 44 unit/HTTP contract tests và 4 integration tests.
Integration khởi động mongod thật tạm cách ly, không kết nối MONGODB_URI người dùng;
S3 và Firebase verification là test doubles. AWS SDK ký POST thật offline bằng credentials giả,
kiểm tra policy key/MIME/dung lượng/hạn; chưa gửi request thật lên S3.
Kiểm thử media bao gồm token thiếu/sai, định dạng/size metadata sai, giả URL, sai chủ sở hữu,
caption dài, magic bytes giả, ảnh hỏng, dung lượng thực sai/quá hạn, upload hết hạn,
rate limit, concurrent completion, replay, WebP decode thật và snapshot không đổi sau quarantine overwrite.
Client tests kiểm tra không gửi Firebase token tới S3 và không hoàn tất khi S3 lỗi.

Demo thủ công sau cấu hình: mở Evidence → Chia sẻ ảnh → đăng nhập Google → chọn PNG/JPEG/WebP
<=5 MiB → nhập chú thích → Upload và đăng bài. Quan sát ba trạng thái; reload còn bài trong MongoDB.
Thử file SVG/ảnh hỏng, tắt mạng, hết hạn link; lỗi phải hiển thị, không có thành công giả.
DevTools Network phải có POST trực tiếp S3, còn Express chỉ nhận JSON cho luồng upload chính.
