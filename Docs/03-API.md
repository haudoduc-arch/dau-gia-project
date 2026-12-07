# Hướng dẫn API

API là các địa chỉ để giao diện trao đổi với máy chủ. Tài liệu dành cho người nối FE hoặc kiểm tra bằng Postman. Máy chủ local mặc định là `http://localhost:5000`; tất cả đường dẫn bên dưới bắt đầu bằng `/api`.

## 1. Cách đọc một API

Ví dụ `POST /api/auctions/:auctionId/bids`: POST là gửi một thao tác; thay `:auctionId` bằng mã phiên thật. Dữ liệu gửi trong body dạng JSON, riêng API upload dùng multipart/form-data. Tên khóa trong JSON viết đúng như ví dụ.

Sau khi đăng nhập, máy chủ trả `token`. Gửi token ở header cho các API cần tài khoản:

```http
Authorization: Bearer <token nhận từ đăng nhập>
Content-Type: application/json
```

Token xác định ai đang thao tác. Không gửi userId hoặc role trong body để tự chọn người thực hiện. Đây là token ngẫu nhiên có hạn 7 ngày, BE lưu bản băm và kiểm tra quyền trong DB; không phải JWT. FE lưu phiên trong localStorage để dùng chung giữa các tab cùng origin.

## 2. Kết quả trả về

Phần lớn API trả theo cấu trúc sau; dữ liệu thực nằm trong data:

```json
{ "success": true, "data": { "balance": "1000000", "locked": "100000" } }
```

Khi không thực hiện được:

```json
{ "success": false, "error": "Số dư không đủ đặt cọc." }
```

Một số API gốc trả error dưới dạng object có message. FE đã xử lý cả hai dạng. Hai ngoại lệ chủ động là CSV trả file và VNPAY callback dùng giao thức riêng.

Tiền được gửi/nhận bằng chuỗi số nguyên VND như `"1000000"`; thời gian gửi bằng chuỗi ISO có múi giờ như `2026-12-10T02:00:00.000Z`. Không gửi chuỗi đã định dạng như `1.000.000đ`.

| Mã HTTP   | Cách hiểu                                                   |
| --------- | ----------------------------------------------------------- |
| 200 / 201 | Đã xử lý hoặc đã tạo dữ liệu.                               |
| 401       | Chưa đăng nhập hoặc phiên không còn hợp lệ.                 |
| 403       | Thiếu quyền, chưa xác minh hoặc chưa đủ điều kiện tham gia. |
| 404       | Không tìm thấy hoặc không được xem dữ liệu đó.              |
| 409       | Giá/trạng thái đã thay đổi, hết giờ hoặc không đủ tiền.     |
| 422       | Dữ liệu gửi lên không hợp lệ hoặc chưa đồng ý đúng quy chế. |
| 429       | Gửi quá nhiều yêu cầu; chờ rồi thử lại.                     |
| 503       | Dịch vụ chưa sẵn sàng, ví dụ VNPAY chưa có cấu hình.        |

## 3. Luồng tích hợp thường dùng

1. Gọi auth/register: tài khoản mới nhận verificationToken, chưa có phiên. Hoàn tất email qua auth/email/pending/prepare và pending/sync, sau đó gọi auth/login để nhận token. Tài khoản cũ giữ chính sách login trước.
2. Đọc categories và auctions; mở chi tiết bằng **mã phiên**.
3. Đọc wallet và detail.rules.version. Người dùng phải tự chọn đồng ý quy chế.
4. Gọi join để giữ cọc. Đăng ký sớm được phép nếu phiên đã duyệt.
5. Trong giờ mở, gửi bid với amount và một requestKey mới.
6. Hết giờ, đọc result và orders. Người thắng yêu cầu payment-email, mở link của đúng đơn, gọi payment-email/confirm bằng token/oobCode rồi mới gọi pay với token vé đã xác nhận.

### Đăng ký, email và admin

Register trả user/emailVerificationRequired/verificationToken, không có token đăng nhập. Login của tài khoản mới chưa xác thực cũng trả vé email. POST auth/email/pending/prepare nhận verificationToken/currentPassword; pending/sync nhận thêm idToken Firebase. Vé chỉ có quyền email, không làm bearer token. Email hợp lệ kết thúc vé; người dùng gọi login lại để nhận phiên và chờ admin. Admin không được duyệt tài khoản mới khi email chưa xong. Đăng/sửa sản phẩm, cọc/bid và trả đơn cần admin verified; nạp ví giữ chính sách trước.

### Quên mật khẩu và yêu cầu email

POST auth/password/forgot nhận {"email":"<email đã đăng ký>"}, trả thông điệp chung và thời gian chờ. POST auth/password/reset nhận {"oobCode":"<mã từ thư>","newPassword":"<8–128 ký tự>"}; BE kiểm/tiêu thụ mã Google, cập nhật mật khẩu Firebase/BE, thu hồi mọi phiên cũ, trả ok/userId/message. Không tự đăng nhập. Link dùng /reset-password với mode/oobCode; Action URL cần cấu hình trên Firebase.

Đăng/sửa sản phẩm, tạo/sửa phiên và trả đơn bắt buộc email_verified_at có giá trị; chỉ đổi emailVerified trong body không cấp quyền. Cọc/bid và nạp ví giữ điều kiện cũ. Callback VNPAY vẫn xử lý giao dịch đã khởi tạo.

### Xác thực email Firebase

GET auth/email/config đọc enabled/projectId/cooldownSeconds. POST auth/email/prepare cần bearer token và body {"currentPassword":"<mật khẩu hiện tại>"}; giữ lượt yêu cầu 60 giây, chưa gửi thư. FE dùng Firebase SDK để gửi. POST auth/email/sync nhận {"idToken":"<Firebase ID token>","currentPassword":"<cần khi liên kết đầu>"}; BE kiểm chữ ký/claims, email và UID trước khi ghi email_verified_at. User có emailVerified/emailVerifiedAt; verified vẫn do admin cấp. Chưa bắt buộc emailVerified khi cọc/bid. Không nhận emailVerified=true từ FE làm bằng chứng. Xem [hướng dẫn phát triển](./02-PHAT-TRIEN.md).

### Đăng nhập

```http
POST /api/auth/login
```

```json
{ "email": "buyer@auction.local", "password": "<mật khẩu tài khoản của bạn>" }
```

### Tạo sản phẩm và phiên trong một thao tác

Lấy categoryId thật từ GET categories. Tài khoản tạo là người bán; phiên mới cần được quản trị viên duyệt.

```json
{
  "categoryId": "<UUID danh mục>",
  "name": "Đồng hồ đã qua sử dụng",
  "condition": "Hoạt động tốt",
  "description": "Mô tả tình trạng và phụ kiện",
  "qualityRequested": true,
  "images": ["https://example.com/anh.jpg"],
  "startingPrice": "1000000",
  "customIncrement": "50000",
  "depositAmount": "100000",
  "startTime": "2026-12-10T02:00:00.000Z",
  "endTime": "2026-12-10T03:00:00.000Z"
}
```

Gửi body trên đến POST auctions. Giờ kết thúc phải ở tương lai và sau giờ bắt đầu. Có thể bổ sung story, shippingInfo và specifications. URL ảnh trong ví dụ là chỗ thay bằng URL trả về từ upload, không phải ô nhập link trên UI.

### Xác minh chất lượng độc lập với duyệt đăng bán

Người bán gửi qualityRequested=true nếu muốn kiểm tra chất lượng; mặc định false. Yêu cầu không tự cấp tick. Admin duyệt đăng bán qua POST admin/auctions/:auctionId/review trước; sau đó POST admin/auctions/:auctionId/quality với {"verified":true,"reason":"Đã kiểm tra tình trạng và thông tin sản phẩm"}. Chỉ admin được cấp hoặc thu hồi, không cho phép khi chưa yêu cầu, chưa duyệt hoặc đã hủy. verified=false kèm lý do thu hồi tick nhưng không hủy duyệt đăng bán.

Dữ liệu catalog/detail trả quality_requested, quality_verified, quality_reviewed_at và quality_review_note. UI chỉ hiện tick khi quality_verified=true. Sửa sản phẩm/phiên sẽ xóa kết quả chất lượng cũ để kiểm tra lại; trường qualityVerified gửi từ người bán không có quyền cấp tick.

GET auctions?qualityOnly=true chỉ trả sản phẩm được xác minh chất lượng, kết hợp search/category/status/latitude/longitude/radiusKm trước phân trang. false hoặc bỏ tham số giữ mọi sản phẩm được phép xem. GET products cũng nhận qualityOnly=true|false theo bộ lọc MVC hiện tại.

### Upload ảnh trước khi tạo phiên

1. Gọi GET uploads/config với Bearer token để đọc enabled, maxBytes, maxImages và mimeTypes.
2. Gửi từng file đến POST uploads/images, dạng multipart/form-data, field tên file, kèm Bearer token. Nếu dùng FormData, để trình duyệt tự đặt Content-Type và boundary.
3. Lấy data.url từ kết quả, gom vào mảng images của POST auctions. Mỗi ảnh tối đa 5 MB, mỗi sản phẩm tối đa 8 ảnh JPG/PNG/WebP. BE kiểm tra nội dung và ký upload Cloudinary; không đưa API Secret vào FE.
4. UI chọn địa điểm giao nhận và gửi location có label, latitude, longitude trong body tạo phiên. API còn chấp nhận thiếu location cho dữ liệu cũ.

Tìm địa điểm bằng GET locations/search?q=... hoặc tra tên GPS bằng GET locations/reverse?latitude=...&longitude=... . Kết quả có label và tọa độ; khi dùng Geoapify có thêm provider=geoapify để hiển thị nguồn. Reverse giữ tọa độ GPS gốc để tính khoảng cách, không thay bằng tọa độ của địa danh. Xem ví dụ cấu hình provider tại hướng dẫn phát triển.

### Đồng ý quy chế và giữ cọc

```http
POST /api/auctions/<mã phiên>/join
```

```json
{ "acceptRules": true, "rulesVersion": "2026-12-04" }
```

Version trong ví dụ là bản hiện tại. Client phải lấy version từ detail.rules.version hoặc GET auctions/rules thay vì coi ví dụ là giá trị cố định mãi mãi. Khi chưa mở giờ, có thể giữ cọc nhưng chưa được trả giá.

### Trả giá

```http
POST /api/auctions/<mã phiên>/bids
```

```json
{ "amount": "1050000", "requestKey": "734923b7-d8fc-45bc-a619-75d126f2253d" }
```

Mỗi thao tác mới tạo một UUID mới. Nếu mất phản hồi và kiểm tra lại cùng lượt gửi, dùng lại đúng requestKey và amount; máy chủ không tạo bid trùng. Nếu nhận 409 do giá mới, đọc lại detail.nextMinimum, cho người dùng xem và xác nhận mức mới. Không tự nâng giá thay họ.

### Nạp tiền và trả đơn

- Demo: POST wallet/topups với amount và requestKey, chỉ dùng khi được bật.
- Sandbox: POST wallet/topups/online với amount và requestKey, mở checkout_url trong cùng tab. Tạo yêu cầu chưa làm tăng ví.
- Trả đơn: POST orders/:orderId/payment-email với body rỗng để Firebase gửi link. API này không trả token/URL bí mật. Sau khi mở thư, POST orders/:orderId/payment-email/details với {token} để đọc số tiền; POST orders/:orderId/payment-email/confirm với {token,oobCode} để BE tiêu thụ mã Firebase và xác nhận vé. Cuối cùng POST orders/:orderId/pay với {token}. Cọc được khấu trừ, phần còn lại trừ ví người mua, vé được tiêu thụ và đơn chuyển HELD trong cùng transaction; chưa cộng người bán. RECEIVE mới chuyển RELEASED, cộng tiền thực nhận sau phí 5%, ghi SALE và platform_fees. Người mua không trả thêm phí. Không có đường trả đơn bỏ qua email; ví nạp demo/VNPAY giữ nguyên.

## 4. Danh sách API đầy đủ

Danh sách được tạo từ route đang đăng ký trong source. Quyền “cần đăng nhập” không có nghĩa được xem dữ liệu của người khác; API vẫn kiểm tra chủ sở hữu và điều kiện nghiệp vụ.

### Tài khoản và đăng nhập

| Method | Đường dẫn sau /api         | Quyền                                             | Tác dụng                                                                                                                                                              |
| ------ | -------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | auth/email/pending/prepare | Không cần đăng nhập                               | Vé email và mật khẩu cho tài khoản chưa đăng nhập; giữ lượt yêu cầu gửi email, không cấp bearer token.                                                                |
| POST   | auth/email/pending/sync    | Không cần đăng nhập                               | Kiểm token Firebase bằng vé email, cập nhật email và kết thúc vé sau xác thực; không tự login hoặc cấp admin verified.                                                |
| POST   | auth/password/forgot       | Không cần đăng nhập                               | Yêu cầu Firebase gửi email đặt lại mật khẩu, trả cùng thông điệp cho email có/không tồn tại; giới hạn gửi lại và chống thử dồn.                                       |
| POST   | auth/password/reset        | Không cần đăng nhập                               | Kiểm và tiêu thụ mã PASSWORD_RESET của Firebase, xác nhận UID/project, đổi mật khẩu băm BE và thu hồi mọi phiên cũ; không tự cấp admin verified.                      |
| GET    | auth/email/config          | Không cần đăng nhập                               | Đọc trạng thái Firebase, project ID và thời gian chờ gửi lại; không trả khóa bí mật.                                                                                  |
| POST   | auth/email/prepare         | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Kiểm mật khẩu hiện tại và giữ lượt yêu cầu gửi xác thực email, giới hạn 60 giây/tài khoản; thư được Firebase SDK gửi.                                                 |
| POST   | auth/email/sync            | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | BE kiểm chữ ký/audience/issuer/hạn của Firebase ID token, email và UID liên kết; chỉ cập nhật emailVerified khi token đã xác thực email. Không tự đổi admin verified. |
| POST   | auth/register              | Không cần đăng nhập                               | Tạo tài khoản/ví và trả verificationToken giới hạn quyền; không trả token đăng nhập trước xác thực email.                                                             |
| POST   | auth/login                 | Không cần đăng nhập                               | Kiểm email/mật khẩu; tài khoản mới chưa xác thực nhận vé email, chỉ người đã đủ điều kiện mới nhận token phiên.                                                       |
| GET    | auth/me                    | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Lấy thông tin tài khoản đang đăng nhập.                                                                                                                               |
| POST   | auth/logout                | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Thu hồi phiên đăng nhập hiện tại.                                                                                                                                     |
| POST   | auth/profile               | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Cập nhật fullName và tùy chọn remindersEnabled (boolean) của chính người đang đăng nhập.                                                                              |

### Sản phẩm và đấu giá

| Method | Đường dẫn sau /api          | Quyền                                             | Tác dụng                                                                                                                  |
| ------ | --------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| GET    | auctions/rules              | Không cần đăng nhập                               | Công bố phương thức và phiên bản quy chế hiện hành.                                                                       |
| GET    | auctions/:auctionId/result  | Khách được xem; đăng nhập để có thông tin riêng   | Công bố kết quả sau khi phiên đã chốt; dùng mã người tham gia.                                                            |
| GET    | auctions                    | Không cần đăng nhập                               | Tìm, lọc và phân trang các phiên đã được duyệt.                                                                           |
| POST   | auctions                    | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Đăng sản phẩm cùng phiên mới để chờ duyệt; hỗ trợ input productId của API gốc.                                            |
| GET    | auctions/:auctionId         | Khách được xem; đăng nhập để có thông tin riêng   | Xem chi tiết sản phẩm, giá, lịch sử và thông tin tham gia của người xem.                                                  |
| GET    | auctions/:auctionId/bids    | Khách được xem; đăng nhập để có thông tin riêng   | Xem lịch sử những lượt trả giá đã được chấp nhận, có phân trang.                                                          |
| POST   | auctions/:auctionId/join    | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Xác nhận quy chế và giữ cọc cho phiên đã duyệt, kể cả trước giờ mở.                                                       |
| POST   | auctions/:auctionId/bids    | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Kiểm tra và ghi một lượt trả giá; chống ghi trùng khi gửi lại.                                                            |
| POST   | auctions/:auctionId/cancel  | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Hủy phiên đủ điều kiện và hoàn các khoản cọc đang giữ.                                                                    |
| PATCH  | auctions/:auctionId/cancel  | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Đường dẫn tương thích để hủy phiên, cùng quy tắc hoàn cọc.                                                                |
| PATCH  | auctions/:auctionId         | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Sửa phiên chưa mở và chưa có cọc/bid; đưa về chờ duyệt lại.                                                               |
| PATCH  | auctions/:auctionId/listing | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Người bán sửa toàn bộ sản phẩm, ảnh, địa điểm và điều kiện phiên chưa mở/chưa có cọc hoặc bid; luôn đưa về chờ duyệt lại. |
| GET    | me/auctions                 | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Xem những phiên do chính tài khoản đăng bán.                                                                              |
| GET    | me/bids                     | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Xem các lượt trả giá gần nhất của chính tài khoản.                                                                        |
| GET    | health                      | Không cần đăng nhập                               | Kiểm tra API và khả năng kết nối cơ sở dữ liệu.                                                                           |
| GET    | locations/search            | Không cần đăng nhập                               | Tra địa điểm theo tên khi người dùng bấm tìm, trả nhãn và tọa độ từ OpenStreetMap.                                        |
| GET    | locations/reverse           | Không cần đăng nhập                               | Tra tên khu vực gần vị trí GPS, giữ nguyên tọa độ gốc để lọc khoảng cách; không ghi DB.                                   |
| GET    | uploads/config              | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Kiểm tra upload đã cấu hình và giới hạn ảnh; không trả khóa Cloudinary.                                                   |
| POST   | uploads/images              | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Upload một ảnh JPG/PNG/WebP tối đa 5 MB từ máy, cần đăng nhập; trả URL Cloudinary.                                        |
| GET    | categories                  | Không cần đăng nhập                               | Lấy danh mục đang dùng cho form và bộ lọc.                                                                                |
| GET    | categories/:categoryId      | Không cần đăng nhập                               | Xem chi tiết một danh mục.                                                                                                |
| POST   | categories                  | Chỉ quản trị viên                                 | Quản trị viên tạo danh mục sản phẩm.                                                                                      |
| PATCH  | categories/:categoryId      | Chỉ quản trị viên                                 | Quản trị viên cập nhật danh mục.                                                                                          |
| GET    | products                    | Không cần đăng nhập                               | Tra cứu sản phẩm theo API quản lý sản phẩm gốc.                                                                           |
| GET    | products/:productId         | Không cần đăng nhập                               | Xem sản phẩm theo mã sản phẩm, khác với mã phiên đấu giá.                                                                 |
| POST   | products                    | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Tạo riêng sản phẩm theo API gốc trước khi tạo phiên bằng productId.                                                       |
| PATCH  | products/:productId         | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Sửa sản phẩm nếu có quyền và không bị khóa bởi phiên liên quan.                                                           |
| GET    | users/:userId               | Không cần đăng nhập                               | Xem hồ sơ công khai được phép hiển thị của một người dùng.                                                                |
| GET    | bids/auctions/:auctionId    | Khách được xem; đăng nhập để có thông tin riêng   | Đường dẫn tương thích của lịch sử trả giá công khai.                                                                      |
| POST   | bids/auctions/:auctionId    | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Đường dẫn tương thích để trả giá; vẫn yêu cầu xác minh và cọc.                                                            |

### Quản trị và báo cáo

| Method | Đường dẫn sau /api                   | Quyền             | Tác dụng                                                                                                                                                           |
| ------ | ------------------------------------ | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GET    | admin/reports/auctions               | Chỉ quản trị viên | Lọc kết quả phiên và tổng hợp giá thắng, đơn trả tiền và tình hình cọc.                                                                                            |
| GET    | admin/reports/auctions.csv           | Chỉ quản trị viên | Tải báo cáo theo bộ lọc thành CSV UTF-8, tối đa 5.000 phiên.                                                                                                       |
| GET    | admin/auctions                       | Chỉ quản trị viên | Có query page/search/approval/time: tìm/lọc/phân trang toàn DB, trả items và pagination. Không query giữ mảng 100 phiên gần nhất cho client cũ.                    |
| GET    | admin/auctions/pending               | Chỉ quản trị viên | Xem danh sách phiên chờ quản trị viên duyệt.                                                                                                                       |
| GET    | admin/auctions/:auctionId            | Chỉ quản trị viên | Xem thông tin một phiên trong màn quản trị.                                                                                                                        |
| POST   | admin/auctions/:auctionId/review     | Chỉ quản trị viên | Duyệt hoặc từ chối phiên kèm lý do, thông báo cho người bán.                                                                                                       |
| POST   | admin/auctions/:auctionId/quality    | Chỉ quản trị viên | Admin xác minh/thu hồi chất lượng sau duyệt đăng bán, chỉ khi người bán đã yêu cầu; ghi người kiểm, thời điểm, ghi chú và thông báo. Duyệt đăng không tự cấp tick. |
| PATCH  | admin/auctions/:auctionId/moderation | Chỉ quản trị viên | Đường dẫn tương thích của thao tác duyệt/từ chối phiên.                                                                                                            |
| GET    | admin/users                          | Chỉ quản trị viên | Có query page/search/verified: tìm tên/email và phân trang toàn DB. Không query giữ mảng 100 tài khoản gần nhất cho client cũ.                                     |
| POST   | admin/users/:userId/verify           | Chỉ quản trị viên | Xác nhận hoặc gỡ trạng thái đã xác minh thủ công của tài khoản.                                                                                                    |
| GET    | admin/stats                          | Chỉ quản trị viên | Xem số tài khoản/phiên/bid và doanh số các đơn đã thanh toán.                                                                                                      |
| GET    | admin/topups                         | Chỉ quản trị viên | Xem 200 yêu cầu nạp online gần nhất để đối chiếu.                                                                                                                  |

### Ví, cọc và nạp tiền

| Method | Đường dẫn sau /api            | Quyền                                             | Tác dụng                                                               |
| ------ | ----------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------- |
| GET    | wallet                        | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Xem số dư khả dụng, tiền đang giữ và lịch sử ví của chính tài khoản.   |
| POST   | wallet/topups                 | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Nạp tiền giả vào ví khi chế độ nạp demo được bật.                      |
| GET    | me/deposits                   | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Xem các khoản đặt cọc và trạng thái giữ/hoàn/khấu trừ/mất cọc.         |
| GET    | me/participations             | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Xem các phiên mà chính tài khoản đã đăng ký cọc.                       |
| GET    | wallet/payment-methods        | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Cho biết nạp demo và VNPAY Sandbox đã được bật/cấu hình hay chưa.      |
| GET    | wallet/topups/online          | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Xem 100 yêu cầu nạp online gần nhất của chính tài khoản.               |
| POST   | wallet/topups/online          | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Tạo yêu cầu nạp VNPAY Sandbox và trả đường dẫn thanh toán đã ký.       |
| GET    | wallet/topups/online/:topupId | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Xem chi tiết yêu cầu nạp nếu là chủ sở hữu hoặc quản trị viên.         |
| GET    | payments/vnpay/ipn            | Không cần đăng nhập                               | Nhận IPN; kiểm chữ ký và số tiền trước khi cộng ví trong giao dịch DB. |
| GET    | payments/vnpay/return         | Không cần đăng nhập                               | Nhận trình duyệt quay về từ cổng, điều hướng về ví; không cộng tiền.   |

### Đơn và thanh toán

| Method | Đường dẫn sau /api                    | Quyền                                             | Tác dụng                                                                                                                                                                                                                          |
| ------ | ------------------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | orders                                | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Xem đơn mua và đơn bán của chính tài khoản.                                                                                                                                                                                       |
| GET    | orders/:orderId                       | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Xem một đơn hàng nếu có quyền truy cập.                                                                                                                                                                                           |
| POST   | orders/:orderId/pay                   | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Bắt buộc vé email đúng đơn; khóa đơn/ví, khấu trừ cọc và số tiền còn lại, tiêu thụ vé, ghi PAID/funds_status=HELD. Chưa cộng ví người bán. Gọi lại PAID không trừ thêm; RECEIVE mới giải ngân.                                    |
| POST   | orders/:orderId/payment-email         | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Gửi link EMAIL_SIGNIN Firebase cho từng đơn chờ trả: vé 10 phút gắn người mua/email/số tiền, không trả vé bí mật qua API. Gửi lại hủy link cũ, chờ 60 giây và tối đa 5 lượt/15 phút/tài khoản.                                    |
| POST   | orders/:orderId/payment-email/details | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Nhận token từ email trong body, kiểm quyền người mua và vé còn hạn, trả tên sản phẩm/số tiền/cọc/số dư/trạng thái xác nhận. Không tiêu thụ mã hoặc chuyển tiền.                                                                   |
| POST   | orders/:orderId/payment-email/confirm | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Nhận token và oobCode; BE tiêu thụ EMAIL_SIGNIN tại Google và kiểm chữ ký token/UID liên kết/email. Chỉ xác nhận vé của đúng đơn, chưa trừ ví; gọi lặp vé đã xác nhận không tiêu thụ mã lần nữa.                                  |
| GET    | orders/:orderId/delivery              | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Các bên của đơn và admin đọc thông tin nhận/gửi hàng cùng lịch sử; không công khai địa chỉ.                                                                                                                                       |
| POST   | orders/:orderId/delivery              | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Sau thanh toán: người mua ADDRESS/RECEIVE; người bán SHIP. RECEIVE giải ngân HELD: cộng tiền thực nhận sau phí 5%, ghi SALE và platform_fees cùng transaction. Người mua không trả thêm; đơn cũ RELEASED không cộng hoặc thu lại. |
| GET    | payments/:paymentId                   | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Xem chứng từ thanh toán nếu có quyền truy cập.                                                                                                                                                                                    |

### Thông báo và danh sách đã lưu

| Method | Đường dẫn sau /api                 | Quyền                                             | Tác dụng                                                      |
| ------ | ---------------------------------- | ------------------------------------------------- | ------------------------------------------------------------- |
| GET    | notifications                      | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Xem thông báo của chính tài khoản, phân trang và số chưa đọc. |
| POST   | notifications/read                 | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Đánh dấu một thông báo đã đọc; body rỗng để đánh dấu tất cả.  |
| PATCH  | notifications/read-all             | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Đường dẫn tương thích để đánh dấu tất cả thông báo đã đọc.    |
| PATCH  | notifications/:notificationId/read | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Đường dẫn tương thích để đánh dấu một thông báo đã đọc.       |
| GET    | watchlist                          | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Xem danh sách phiên mà chính tài khoản đã lưu.                |
| POST   | watchlist                          | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Thêm/bỏ lưu một phiên bằng auctionId và saved.                |
| POST   | watchlist/:auctionId               | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Đường dẫn tương thích để thêm một phiên vào danh sách lưu.    |
| DELETE | watchlist/:auctionId               | Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu | Bỏ lưu một phiên khỏi danh sách của chính tài khoản.          |

## 5. Bộ lọc và phân trang

| Nhóm                  | Tham số                                                                                                                                                                                                                                                                                                                                  |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET auctions          | page, limit, search, category (UUID), status (ALL/ACTIVE/SCHEDULED/ENDED), sort (ending/newest/price-low/price-high/bids/nearest). Lọc quanh vị trí cần đồng thời latitude (-90..90), longitude (-180..180), radiusKm (0.1..500). nearest cần vị trí. Kết quả có distance_km theo đường thẳng; không lọc vị trí thì giá trị này là null. |
| GET locations/search  | q: tên địa điểm 3–200 ký tự; chỉ gọi khi bấm tìm, không autocomplete. Trả tối đa 5 lựa chọn với label, latitude, longitude.                                                                                                                                                                                                              |
| GET locations/reverse | latitude và longitude bắt buộc, trong giới hạn tọa độ hợp lệ. Trả label của khu vực gần GPS và giữ tọa độ gốc để lọc bán kính. 404 nếu không có địa chỉ, 503 khi dịch vụ tra cứu tạm thời không hoạt động.                                                                                                                               |
| POST uploads/images   | multipart/form-data, đúng một field file; bearer token; JPG/PNG/WebP tối đa 5 MB. Trả url HTTPS của Cloudinary. Lỗi 503 nếu chưa cấu hình kho ảnh, 413 khi quá dung lượng, 422 nếu sai định dạng, 429 khi tải quá nhiều.                                                                                                                 |
| Lịch sử bids          | page và limit.                                                                                                                                                                                                                                                                                                                           |
| Notifications         | page và limit.                                                                                                                                                                                                                                                                                                                           |
| Báo cáo admin         | from, to (YYYY-MM-DD); categoryId; search; status; page; limit.                                                                                                                                                                                                                                                                          |

Giới hạn page size ở các API phân trang chính là 100. Một số API danh sách cá nhân trả tối đa 100 bản ghi gần nhất; admin/topups trả 200. Bộ lọc báo cáo dựa trên **ngày kết thúc phiên theo giờ Việt Nam**, không phải ngày nạp tiền. CSV tối đa 5.000 phiên; header X-Export-Truncated cho biết có bị cắt bớt không.

## 6. Cập nhật theo thời gian thực

Socket.IO kết nối cùng địa chỉ/cổng của BE. Kết nối socket không thay cho API trả giá.

**Giải thích kỹ thuật cốt lõi:** [06 — Đấu giá realtime và xử lý yêu cầu đồng thời](./06-DAU-GIA-REALTIME-VA-DONG-THOI.md). Đọc để hiểu vì sao khóa DB quyết định lượt hợp lệ, vì sao phát sau commit và cách khôi phục khi bỏ lỡ event.

| Chiều   | Tên sự kiện           | Nội dung / cách dùng                                                                                                                                                                            |
| ------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FE → BE | auction:join          | Gửi UUID phiên để theo dõi.                                                                                                                                                                     |
| FE → BE | auction:leave         | Gửi UUID phiên để ngừng theo dõi.                                                                                                                                                               |
| BE → FE | auction:updated       | Bid mang kind=bid, schemaVersion=1, bidVersion, bidCount, currentPrice, nextMinimum, leaderKey và bid công khai; FE cập nhật trực tiếp. Thay đổi khác chỉ có auctionId/serverTime, cần đọc API. |
| BE → FE | notifications:changed | Chỉ gửi cho tài khoản đã xác thực; đọc lại danh sách thông báo.                                                                                                                                 |

Sau khi kết nối lại, tham gia phòng lại và đọc snapshot mới. Trong lúc mất mạng, không hiển thị một lượt chưa được máy chủ xác nhận như thể đã thành công. Phòng chi tiết áp dụng bid liên tiếp ngay từ socket, bỏ event cũ/trùng và gọi API khi nhảy phiên bản. bidVersion bằng số lượt của phiên, không phải sequence toàn bảng. bid chỉ có id/amount/sequence/created_at/bidder_label, không chứa bidder_id/request_key/email. Snapshot có viewerBidderKey để FE so với leaderKey cho nhãn dẫn đầu; hai mã này không cấp quyền. Phòng chi tiết đối chiếu API khoảng 30 giây khi socket kết nối, 5 giây khi mất kết nối. Trang lịch sử đầu dùng dữ liệu snapshot/socket; trang cũ hơn vẫn phân trang API.

## 7. Hai địa chỉ VNPAY cần phân biệt

- IPN là thông báo máy chủ cổng gửi về BE. Chỉ xử lý khi chữ ký, merchant và số tiền hợp lệ. API trả HTTP 200 với JSON RspCode/Message theo giao thức VNPAY.
- Return là lượt trình duyệt quay lại. API trả chuyển hướng về trang ví, không cộng tiền.

Cùng một IPN thành công gửi lại chỉ được cộng một lần. RspCode 00 là đã xác nhận, 02 là yêu cầu đã được xác nhận trước đó, 01 không tìm thấy, 04 sai tiền, 97 sai chữ ký, 99 lỗi xử lý. Thông tin cấu hình ở [hướng dẫn phát triển](./02-PHAT-TRIEN.md).

## 8. Đường dẫn tương thích của source gốc

Source giữ một số API quản lý products, categories và đường dẫn bids/auctions để tương thích MVC cũ. Với UI hiện tại, ưu tiên auctions cho danh sách/chi tiết và POST auctions để tạo cả món hàng lẫn phiên. Mã sản phẩm và mã phiên là hai ID khác nhau. Nếu tạo phiên theo productId của API gốc, input tiền có thể là số nguyên theo hợp đồng cũ; không trộn hợp đồng đó với body của form tạo mới.

## 9. Sửa sản phẩm, quản trị, giao nhận và nhắc lịch

### Sửa và gửi duyệt lại

PATCH auctions/:auctionId/listing nhận cùng body đầy đủ như POST auctions, thay thế nội dung sản phẩm, ảnh, địa điểm và điều kiện phiên trong một transaction. Mã sản phẩm/phiên được giữ nguyên. Chỉ người bán được sửa; chặn nếu có bất kỳ cọc/bid, phiên đã mở công khai hoặc đã kết thúc/hủy. Sản phẩm dùng chung với phiên khác không được sửa metadata để giữ nguyên lịch sử; cần đăng sản phẩm mới. Phiên PENDING/REJECTED chưa công khai có thể sửa lại lịch quá hạn. Sau khi lưu luôn chuyển approval_status về PENDING và cần admin duyệt lại; tạm ẩn khỏi danh sách đã lưu và API sản phẩm công khai cho tới khi được duyệt. Cờ editable trong chi tiết và me/auctions hỗ trợ UI; BE vẫn kiểm lại sau khi khóa dòng phiên.

### Quản trị có phân trang

- GET admin/auctions?page=1&limit=20&search=...&approval=PENDING&time=ALL. approval: ALL/PENDING/APPROVED/REJECTED; time: ALL/ELIGIBLE/EXPIRED, dựa trên giờ kết thúc. ELIGIBLE loại phiên đã hủy.
- GET admin/users?page=1&limit=20&search=...&verified=ALL. verified: ALL/VERIFIED/UNVERIFIED. Tìm tên/email trước khi phân trang.
- Khi có query, data gồm items và pagination (page, limit, total, totalPages). Không query giữ mảng cũ giới hạn 100; FE mới luôn gửi page. Không trộn hai hợp đồng này.

### Giao nhận sau khi đã trả đơn

GET orders/:orderId/delivery trả thông tin riêng của đơn và events. Chỉ người mua, người bán và admin được đọc; người ngoài nhận 404. POST cùng đường dẫn kiểm quyền theo action:

| Action  | Ai thực hiện? | Body bổ sung                           | Điều kiện                                                 |
| ------- | ------------- | -------------------------------------- | --------------------------------------------------------- |
| ADDRESS | Người mua     | recipientName, recipientPhone, address | Đơn PAID, chưa gửi hàng; chuyển READY.                    |
| SHIP    | Người bán     | carrier, trackingCode (có thể trống)   | Đã có địa chỉ; chuyển SHIPPED. Có thể ghi Giao trực tiếp. |
| RECEIVE | Người mua     | Không cần                              | Đã SHIPPED; chuyển DELIVERED.                             |

Tiến độ giao nhận độc lập với orders.status=PAID. RECEIVE giải ngân HELD, cộng seller_net_amount (giá thắng trừ phí 5%), ghi SALE và sổ platform_fees cùng transaction. Gọi lại cùng bước không thêm lịch sử hoặc chuyển tiền lần nữa; đơn cũ RELEASED không cộng lại. Địa chỉ đã gửi hàng không được đổi; trả 409 nếu thứ tự không đúng. Không phải API tự động của hãng vận chuyển.

### Nhắc lịch và giới hạn đăng nhập

POST auth/profile nhận fullName và remindersEnabled dạng boolean. Worker tạo thông báo trong web trước giờ mở 10 phút hoặc trước kết thúc 5 phút cho người đã lưu/giữ cọc, loại người bán và tài khoản tắt nhắc. notifications dùng khóa chống nhắc trùng theo user/loại/phiên/giờ dự kiến; không gửi SMS/email. API ngủ thì worker cũng dừng, khi thức dậy chỉ nhắc lịch còn ở trong cửa sổ hợp lệ.

Đăng nhập sai được giới hạn theo IP và email chuẩn hóa; đăng ký có giới hạn riêng. Phản hồi 429 có header Retry-After và có thể có retryAfterSeconds trong JSON. FE khóa nút gửi lại và đếm ngược; không tự gọi lại đăng nhập. Xem hạn mức và giới hạn bộ nhớ theo instance trong hướng dẫn phát triển.

**Đọc thêm:** [quy tắc sử dụng](./01-TONG-QUAN.md), [cách chạy source](./02-PHAT-TRIEN.md), [chi tiết dữ liệu](./04-CO-SO-DU-LIEU.md).
