# Cơ sở dữ liệu và sơ đồ ERD

Tài liệu gồm sơ đồ quan hệ, mục đích từng bảng và chi tiết toàn bộ trường dữ liệu của hệ thống Found.

**24 bảng · 213 trường · 36 quan hệ khóa ngoại.**

[Tải bản Word đầy đủ](./04-CO-SO-DU-LIEU.docx) · [Mở ảnh PNG chất lượng cao](./assets/erd.png) · [Mở ảnh SVG để phóng to](./assets/erd.svg)

## Sơ đồ quan hệ giữa các bảng

![ERD của hệ thống Found](./assets/erd.png)

Sơ đồ hiển thị khóa và một số trường chính. Bố cục được thu gọn khoảng cách giữa các bảng; ảnh không có tiêu đề để dễ chèn vào báo cáo. Phần chi tiết bên dưới liệt kê đầy đủ mọi trường.

**Cách đọc:** PK là khóa chính; FK là trường liên kết sang bảng khác; UNIQUE là giá trị không được trùng. “Có thể trống” nghĩa là bản ghi có thể chưa có thông tin ở trường đó. Tiền được lưu bằng số nguyên VND.

**Ký hiệu quan hệ trên sơ đồ:** vòng tròn là có thể không có; vạch là một; chân quạ là nhiều. Màu tiêu đề bảng phân biệt các nhóm tài khoản, sản phẩm, đấu giá, tiền/đơn hàng và nạp tiền. Xem cột “Khóa / liên kết” bên dưới để biết chính xác trường được tham chiếu.

## Danh sách bảng

| Bảng                                                              | Nội dung                           |
| ----------------------------------------------------------------- | ---------------------------------- |
| [users](#table-users)                                             | Tài khoản                          |
| [email_verification_tickets](#table-email_verification_tickets)   | Vé xác thực email trước đăng nhập  |
| [refresh_tokens](#table-refresh_tokens)                           | Phiên đăng nhập                    |
| [auth_identities](#table-auth_identities)                         | Liên kết tài khoản bên ngoài       |
| [categories](#table-categories)                                   | Danh mục sản phẩm                  |
| [products](#table-products)                                       | Sản phẩm                           |
| [product_images](#table-product_images)                           | Ảnh sản phẩm                       |
| [auctions](#table-auctions)                                       | Phiên đấu giá                      |
| [bids](#table-bids)                                               | Lượt trả giá                       |
| [watchlists](#table-watchlists)                                   | Phiên đã lưu                       |
| [auction_moderation_reviews](#table-auction_moderation_reviews)   | Lịch sử duyệt phiên                |
| [auction_status_histories](#table-auction_status_histories)       | Lịch sử trạng thái phiên           |
| [wallets](#table-wallets)                                         | Ví nội bộ                          |
| [deposits](#table-deposits)                                       | Khoản đặt cọc                      |
| [orders](#table-orders)                                           | Đơn hàng sau đấu giá               |
| [order_payment_confirmations](#table-order_payment_confirmations) | Xác nhận email từng đơn thanh toán |
| [order_delivery_events](#table-order_delivery_events)             | Lịch sử giao nhận đơn              |
| [payments](#table-payments)                                       | Chứng từ thanh toán đơn            |
| [platform_fees](#table-platform_fees)                             | Sổ phí sàn đã thu                  |
| [payment_events](#table-payment_events)                           | Sự kiện thanh toán đơn dự phòng    |
| [wallet_transactions](#table-wallet_transactions)                 | Sổ giao dịch ví                    |
| [wallet_topups](#table-wallet_topups)                             | Yêu cầu nạp ví online              |
| [wallet_topup_events](#table-wallet_topup_events)                 | Thông báo nạp ví đã xác minh       |
| [notifications](#table-notifications)                             | Thông báo cho tài khoản            |

<a id="table-users"></a>

## 1. Tài khoản — `users`

Lưu người sử dụng hệ thống. Một người dùng thông thường có thể vừa mua vừa bán. Quản trị viên được duyệt phiên, xác minh tài khoản và xem báo cáo.

**Khóa chính:** `id`.

| Trường                          | Kiểu dữ liệu             | Khóa / liên kết | Có thể trống? | Ý nghĩa                                                                                                                                                                              |
| ------------------------------- | ------------------------ | --------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| id                              | uuid                     | PK              | Không         | Mã riêng của bản ghi.                                                                                                                                                                |
| email                           | character varying(320)   | —               | Không         | Địa chỉ email dùng để đăng nhập.                                                                                                                                                     |
| password_hash                   | character varying(255)   | —               | Có            | Mật khẩu đã băm; không phải mật khẩu gốc.                                                                                                                                            |
| full_name                       | character varying(150)   | —               | Không         | Tên hiển thị của người dùng.                                                                                                                                                         |
| phone                           | character varying(32)    | —               | Có            | Số điện thoại, có thể chưa khai báo.                                                                                                                                                 |
| avatar_url                      | text                     | —               | Có            | Đường dẫn ảnh đại diện.                                                                                                                                                              |
| role                            | user_role                | —               | Không         | Vai trò USER hoặc ADMIN.                                                                                                                                                             |
| status                          | user_status              | —               | Không         | Trạng thái của bản ghi; xem phần giải thích ngay dưới bảng.                                                                                                                          |
| created_at                      | timestamp with time zone | —               | Không         | Thời điểm tạo bản ghi.                                                                                                                                                               |
| updated_at                      | timestamp with time zone | —               | Không         | Thời điểm cập nhật gần nhất.                                                                                                                                                         |
| verified                        | boolean                  | —               | Không         | Đã được quản trị viên xác minh thủ công hay chưa.                                                                                                                                    |
| auction_reminders_enabled       | boolean                  | —               | Không         | Bật/tắt nhắc trong web cho phiên đã lưu hoặc đã cọc; mặc định bật. Không phải đăng ký nhận SMS/email.                                                                                |
| email_verified_at               | timestamp with time zone | —               | Có            | Thời điểm BE xác nhận quyền dùng email từ token Firebase hợp lệ hoặc mã PASSWORD_RESET đã được Google chấp nhận; để trống nếu chưa xác thực. Không thay thế verified do admin duyệt. |
| email_verification_requested_at | timestamp with time zone | —               | Có            | Lần yêu cầu gửi xác thực gần nhất, dùng giới hạn gửi lại 60 giây. Không chứng minh thư đã gửi hoặc người dùng đã bấm link.                                                           |
| password_reset_requested_at     | timestamp with time zone | —               | Có            | Lần yêu cầu email đặt lại mật khẩu gần nhất; dùng khoảng chờ 60 giây. Mã dùng một lần do Firebase quản lý, không lưu mã nguyên bản tại DB.                                           |
| email_verification_required     | boolean                  | —               | Không         | Tài khoản đăng ký mới phải xác thực email trước login. Tài khoản cũ được giữ false; không đồng nghĩa email đã xác thực.                                                              |

**Giải thích trạng thái và cách sử dụng:**

- USER là tài khoản mua/bán; ADMIN là quản trị viên.
- ACTIVE là đang hoạt động; BANNED là bị khóa.
- verified chỉ thể hiện việc quản trị viên đã xác minh thủ công, chưa phải định danh điện tử.

<a id="table-email_verification_tickets"></a>

## 2. Vé xác thực email trước đăng nhập — `email_verification_tickets`

Cho tài khoản mới gửi/kiểm email khi chưa có phiên đăng nhập. Chỉ lưu băm của vé, hết hạn sau 30 phút; không dùng vé làm bearer token.

**Khóa chính:** `id`.

| Trường      | Kiểu dữ liệu             | Khóa / liên kết | Có thể trống? | Ý nghĩa                                                                          |
| ----------- | ------------------------ | --------------- | ------------- | -------------------------------------------------------------------------------- |
| id          | uuid                     | PK              | Không         | Mã riêng của bản ghi.                                                            |
| user_id     | uuid                     | FK → users.id   | Không         | Tài khoản sở hữu hoặc nhận bản ghi này.                                          |
| token_hash  | character varying(64)    | UNIQUE          | Không         | Giá trị băm để kiểm tra token theo phạm vi của bảng; không lưu token nguyên bản. |
| expires_at  | timestamp with time zone | —               | Không         | Thời điểm hết hạn.                                                               |
| consumed_at | timestamp with time zone | —               | Có            | Thời điểm vé email được kết thúc; vé đã dùng không được gọi API email tiếp.      |
| created_at  | timestamp with time zone | —               | Không         | Thời điểm tạo bản ghi.                                                           |

**Giải thích trạng thái và cách sử dụng:**

- Sau email hợp lệ, mọi vé của tài khoản được đánh dấu đã dùng. Đăng nhập lại trước xác thực cấp vé mới thay vé cũ.

<a id="table-refresh_tokens"></a>

## 3. Phiên đăng nhập — `refresh_tokens`

Ghi nhận mỗi lần đăng nhập để máy chủ biết yêu cầu đang thuộc về tài khoản nào. Dù tên bảng là refresh_tokens, bản hiện tại dùng bảng này để lưu phiên bearer token; chưa có API cấp lại token riêng.

**Khóa chính:** `id`.

| Trường     | Kiểu dữ liệu             | Khóa / liên kết | Có thể trống? | Ý nghĩa                                                                          |
| ---------- | ------------------------ | --------------- | ------------- | -------------------------------------------------------------------------------- |
| id         | uuid                     | PK              | Không         | Mã riêng của bản ghi.                                                            |
| user_id    | uuid                     | FK → users.id   | Không         | Tài khoản sở hữu hoặc nhận bản ghi này.                                          |
| token_hash | character varying(255)   | —               | Không         | Giá trị băm để kiểm tra token theo phạm vi của bảng; không lưu token nguyên bản. |
| expires_at | timestamp with time zone | —               | Không         | Thời điểm hết hạn.                                                               |
| revoked_at | timestamp with time zone | —               | Có            | Thời điểm thu hồi phiên khi đăng xuất.                                           |
| created_at | timestamp with time zone | —               | Không         | Thời điểm tạo bản ghi.                                                           |

**Giải thích trạng thái và cách sử dụng:**

- Chỉ lưu giá trị băm của token. Không lưu token đăng nhập nguyên bản.
- Khi đăng xuất, revoked_at được điền để phiên không còn sử dụng được.

<a id="table-auth_identities"></a>

## 4. Liên kết tài khoản bên ngoài — `auth_identities`

Liên kết Firebase UID và project với tài khoản nội bộ để xác thực quyền dùng email. Đăng nhập website vẫn dùng phiên BE hiện tại.

**Khóa chính:** `id`.

| Trường           | Kiểu dữ liệu             | Khóa / liên kết | Có thể trống? | Ý nghĩa                                      |
| ---------------- | ------------------------ | --------------- | ------------- | -------------------------------------------- |
| id               | uuid                     | PK              | Không         | Mã riêng của bản ghi.                        |
| user_id          | uuid                     | FK → users.id   | Không         | Tài khoản sở hữu hoặc nhận bản ghi này.      |
| provider         | character varying(50)    | —               | Không         | Tên hệ thống cung cấp dịch vụ liên quan.     |
| provider_user_id | character varying(255)   | —               | Không         | Mã người dùng do nhà cung cấp đăng nhập cấp. |
| created_at       | timestamp with time zone | —               | Không         | Thời điểm tạo bản ghi.                       |

**Giải thích trạng thái và cách sử dụng:**

- Provider có dạng firebase:<projectId>; lần liên kết đầu yêu cầu mật khẩu tài khoản BE, không tự ghép theo email trùng.

<a id="table-categories"></a>

## 5. Danh mục sản phẩm — `categories`

Phân nhóm sản phẩm, ví dụ đồng hồ, máy ảnh hoặc đồ sưu tầm. Người bán chọn danh mục khi tạo sản phẩm; người xem dùng danh mục để lọc danh sách.

**Khóa chính:** `id`.

| Trường      | Kiểu dữ liệu             | Khóa / liên kết | Có thể trống? | Ý nghĩa                                                 |
| ----------- | ------------------------ | --------------- | ------------- | ------------------------------------------------------- |
| id          | uuid                     | PK              | Không         | Mã riêng của bản ghi.                                   |
| name        | character varying(120)   | —               | Không         | Tên danh mục, ví dụ Đồng hồ.                            |
| slug        | character varying(140)   | —               | Không         | Tên không dấu dùng làm định danh dễ đọc, ví dụ dong-ho. |
| description | text                     | —               | Có            | Nội dung mô tả chi tiết.                                |
| is_active   | boolean                  | —               | Không         | Danh mục có đang được phép sử dụng hay không.           |
| created_at  | timestamp with time zone | —               | Không         | Thời điểm tạo bản ghi.                                  |
| updated_at  | timestamp with time zone | —               | Không         | Thời điểm cập nhật gần nhất.                            |

<a id="table-products"></a>

## 6. Sản phẩm — `products`

Mô tả món hàng được bán: tên, tình trạng, câu chuyện, thông số và cách giao nhận. Giá và lịch đấu giá nằm ở bảng auctions để tách thông tin món hàng khỏi điều kiện của phiên.

**Khóa chính:** `id`.

| Trường              | Kiểu dữ liệu             | Khóa / liên kết    | Có thể trống? | Ý nghĩa                                                                                                                                                  |
| ------------------- | ------------------------ | ------------------ | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| id                  | uuid                     | PK                 | Không         | Mã riêng của bản ghi.                                                                                                                                    |
| seller_id           | uuid                     | FK → users.id      | Không         | Tài khoản người bán.                                                                                                                                     |
| category_id         | uuid                     | FK → categories.id | Không         | Danh mục của sản phẩm.                                                                                                                                   |
| name                | character varying(200)   | —                  | Không         | Tên món hàng mà người bán đăng.                                                                                                                          |
| condition           | character varying(100)   | —                  | Không         | Tình trạng món hàng do người bán mô tả.                                                                                                                  |
| description         | text                     | —                  | Có            | Nội dung mô tả chi tiết.                                                                                                                                 |
| status              | product_status           | —                  | Không         | Trạng thái của bản ghi; xem phần giải thích ngay dưới bảng.                                                                                              |
| created_at          | timestamp with time zone | —                  | Không         | Thời điểm tạo bản ghi.                                                                                                                                   |
| updated_at          | timestamp with time zone | —                  | Không         | Thời điểm cập nhật gần nhất.                                                                                                                             |
| specifications      | jsonb                    | —                  | Không         | Thông số sản phẩm dưới dạng dữ liệu JSON.                                                                                                                |
| story               | text                     | —                  | Không         | Câu chuyện hoặc nguồn gốc người bán giới thiệu.                                                                                                          |
| shipping_info       | text                     | —                  | Không         | Cách giao nhận và các thỏa thuận liên quan.                                                                                                              |
| location_label      | character varying(300)   | —                  | Có            | Tên địa điểm giao nhận công khai do người bán chọn; sản phẩm cũ có thể chưa có.                                                                          |
| latitude            | double precision         | —                  | Có            | Vĩ độ địa điểm giao nhận, từ -90 đến 90; dùng để tìm theo bán kính.                                                                                      |
| longitude           | double precision         | —                  | Có            | Kinh độ địa điểm giao nhận, từ -180 đến 180; đi cùng vĩ độ và tên địa điểm.                                                                              |
| quality_requested   | boolean                  | —                  | Không         | Người bán tích yêu cầu admin xác minh chất lượng; không chứng minh sản phẩm đã đạt chất lượng.                                                           |
| quality_verified    | boolean                  | —                  | Không         | Chỉ true sau thao tác xác minh chất lượng riêng của admin. Duyệt đăng bán thông thường không cấp cờ này; là điều kiện hiển thị tick xanh/lọc chất lượng. |
| quality_reviewed_at | timestamp with time zone | —                  | Có            | Lần admin kiểm tra chất lượng gần nhất, gồm xác minh hoặc từ chối/thu hồi; sửa sản phẩm đưa về trống.                                                    |
| quality_reviewer_id | uuid                     | FK → users.id      | Có            | User admin thực hiện kết quả chất lượng gần nhất; liên kết users, khác với người duyệt phiên đăng bán.                                                   |
| quality_review_note | character varying(2000)  | —                  | Không         | Ghi chú kết quả xác minh chất lượng; sản phẩm được sửa phải kiểm lại, nên xóa ghi chú/kết quả cũ.                                                        |

**Giải thích trạng thái và cách sử dụng:**

- ACTIVE là sản phẩm đang sử dụng; ARCHIVED là đã lưu trữ.
- specifications chứa các thông số như chất liệu, kích thước, xuất xứ và phụ kiện.
- quality_requested chỉ là yêu cầu của người bán. Duyệt đăng bán không tự cấp tick; admin xác minh riêng mới đặt quality_verified=true và ghi người kiểm tra, thời điểm, ghi chú.
- Sửa sản phẩm xóa kết quả chất lượng cũ để kiểm tra lại. Sản phẩm cũ mặc định chưa xác minh; bộ lọc chất lượng chỉ lấy quality_verified=true.

<a id="table-product_images"></a>

## 7. Ảnh sản phẩm — `product_images`

Mỗi dòng là một ảnh của sản phẩm. Một sản phẩm có thể có nhiều ảnh; số thứ tự giúp giao diện hiển thị ảnh đúng vị trí.

**Khóa chính:** `id`.

| Trường     | Kiểu dữ liệu             | Khóa / liên kết  | Có thể trống? | Ý nghĩa                                 |
| ---------- | ------------------------ | ---------------- | ------------- | --------------------------------------- |
| id         | uuid                     | PK               | Không         | Mã riêng của bản ghi.                   |
| product_id | uuid                     | FK → products.id | Không         | Sản phẩm liên quan.                     |
| image_url  | text                     | —                | Không         | Đường dẫn tới ảnh minh họa.             |
| sort_order | integer                  | —                | Không         | Thứ tự hiển thị ảnh; số nhỏ đứng trước. |
| created_at | timestamp with time zone | —                | Không         | Thời điểm tạo bản ghi.                  |

**Giải thích trạng thái và cách sử dụng:**

- BE kiểm tra và ký upload ảnh lên Cloudinary; bảng lưu URL trả về và thứ tự hiển thị. Không lưu dữ liệu nhị phân hoặc khóa Cloudinary trong DB.

<a id="table-auctions"></a>

## 8. Phiên đấu giá — `auctions`

Lưu điều kiện bán và diễn biến hiện tại của một phiên: sản phẩm nào, bắt đầu/kết thúc khi nào, giá khởi điểm, bước giá, tiền cọc và người đang dẫn đầu.

**Khóa chính:** `id`.

| Trường           | Kiểu dữ liệu             | Khóa / liên kết  | Có thể trống? | Ý nghĩa                                                           |
| ---------------- | ------------------------ | ---------------- | ------------- | ----------------------------------------------------------------- |
| id               | uuid                     | PK               | Không         | Mã riêng của bản ghi.                                             |
| product_id       | uuid                     | FK → products.id | Không         | Sản phẩm liên quan.                                               |
| starting_price   | numeric(18,0)            | —                | Không         | Giá thấp nhất được phép trả cho lượt đầu.                         |
| current_price    | numeric(18,0)            | —                | Không         | Giá khởi điểm khi chưa có bid; giá hợp lệ cao nhất khi đã có bid. |
| custom_increment | numeric(18,0)            | —                | Không         | Bước giá: khoảng tăng dùng để xác định mức trả giá hợp lệ.        |
| start_time       | timestamp with time zone | —                | Không         | Giờ bắt đầu nhận lượt trả giá.                                    |
| end_time         | timestamp with time zone | —                | Không         | Giờ dừng nhận lượt trả giá.                                       |
| status           | auction_status           | —                | Không         | Trạng thái của bản ghi; xem phần giải thích ngay dưới bảng.       |
| approval_status  | approval_status          | —                | Không         | Kết quả duyệt phiên, độc lập với trạng thái chạy của phiên.       |
| winner_id        | uuid                     | FK → users.id    | Có            | Người dẫn đầu, hoặc người thắng khi phiên đã chốt.                |
| created_at       | timestamp with time zone | —                | Không         | Thời điểm tạo bản ghi.                                            |
| updated_at       | timestamp with time zone | —                | Không         | Thời điểm cập nhật gần nhất.                                      |
| deposit_amount   | numeric(18,0)            | —                | Không         | Số tiền cọc cần giữ khi đăng ký phiên.                            |

**Giải thích trạng thái và cách sử dụng:**

- status: SCHEDULED = được lên lịch; ACTIVE = đang trả giá; ENDED = đã chốt; CANCELLED = đã hủy.
- approval_status độc lập với status: PENDING = chờ duyệt; APPROVED = đã duyệt; REJECTED = bị từ chối.
- Giao diện xét thêm thời gian và kết quả duyệt để hiển thị trạng thái thực tế.
- winner_id là người dẫn đầu trong lúc phiên diễn ra, và là người thắng sau khi chốt. Không có bid thì không có người thắng.
- Giá khởi điểm và bước giá phải lớn hơn 0; cọc từ 0 đến giá khởi điểm; giờ kết thúc phải sau giờ bắt đầu.

<a id="table-bids"></a>

## 9. Lượt trả giá — `bids`

Ghi từng mức giá đã được máy chủ chấp nhận. Giá bị từ chối vì quá thấp, sai bước hoặc quá giờ không được ghi vào bảng này.

**Khóa chính:** `id`.

| Trường      | Kiểu dữ liệu             | Khóa / liên kết  | Có thể trống? | Ý nghĩa                                                                        |
| ----------- | ------------------------ | ---------------- | ------------- | ------------------------------------------------------------------------------ |
| id          | uuid                     | PK               | Không         | Mã riêng của bản ghi.                                                          |
| auction_id  | uuid                     | FK → auctions.id | Không         | Phiên đấu giá liên quan.                                                       |
| bidder_id   | uuid                     | FK → users.id    | Không         | Tài khoản đã trả giá.                                                          |
| amount      | numeric(18,0)            | —                | Không         | Số tiền của nghiệp vụ này, tính bằng VND nguyên.                               |
| created_at  | timestamp with time zone | —                | Không         | Thời điểm tạo bản ghi.                                                         |
| sequence    | bigint                   | UNIQUE           | Không         | Số thứ tự máy chủ cấp để sắp xếp các lượt trả giá.                             |
| request_key | uuid                     | —                | Không         | Mã của lần gửi yêu cầu; dùng lại khi thử lại cùng thao tác để tránh tạo trùng. |

**Giải thích trạng thái và cách sử dụng:**

- sequence xác định thứ tự DB cấp cho các lượt; có thể có khoảng trống nếu một giao dịch bị hủy.
- request_key giúp nhận ra cùng một lần gửi lại, tránh tạo hai lượt trả giá.

<a id="table-watchlists"></a>

## 10. Phiên đã lưu — `watchlists`

Ghi phiên mà một tài khoản muốn theo dõi. Đây là dữ liệu lưu trên máy chủ nên còn tồn tại khi người dùng đăng nhập lại.

**Khóa chính:** `user_id` + `auction_id`.

| Trường     | Kiểu dữ liệu             | Khóa / liên kết      | Có thể trống? | Ý nghĩa                                 |
| ---------- | ------------------------ | -------------------- | ------------- | --------------------------------------- |
| user_id    | uuid                     | PK; FK → users.id    | Không         | Tài khoản sở hữu hoặc nhận bản ghi này. |
| auction_id | uuid                     | PK; FK → auctions.id | Không         | Phiên đấu giá liên quan.                |
| created_at | timestamp with time zone | —                    | Không         | Thời điểm tạo bản ghi.                  |

<a id="table-auction_moderation_reviews"></a>

## 11. Lịch sử duyệt phiên — `auction_moderation_reviews`

Lưu quyết định của quản trị viên đối với một phiên, người thực hiện và lý do. Người bán có thể xem ghi chú để biết vì sao sản phẩm được duyệt hoặc bị từ chối.

**Khóa chính:** `id`.

| Trường      | Kiểu dữ liệu             | Khóa / liên kết  | Có thể trống? | Ý nghĩa                                                     |
| ----------- | ------------------------ | ---------------- | ------------- | ----------------------------------------------------------- |
| id          | uuid                     | PK               | Không         | Mã riêng của bản ghi.                                       |
| auction_id  | uuid                     | FK → auctions.id | Không         | Phiên đấu giá liên quan.                                    |
| reviewer_id | uuid                     | FK → users.id    | Không         | Quản trị viên đưa ra quyết định duyệt.                      |
| status      | approval_status          | —                | Không         | Trạng thái của bản ghi; xem phần giải thích ngay dưới bảng. |
| reason      | text                     | —                | Có            | Lý do hoặc ghi chú của thao tác.                            |
| reviewed_at | timestamp with time zone | —                | Có            | Thời điểm quản trị viên duyệt hoặc từ chối.                 |
| created_at  | timestamp with time zone | —                | Không         | Thời điểm tạo bản ghi.                                      |

<a id="table-auction_status_histories"></a>

## 12. Lịch sử trạng thái phiên — `auction_status_histories`

Lưu lần chuyển trạng thái do nghiệp vụ thực hiện, ví dụ phiên kết thúc hoặc bị hủy. Không phải mọi thay đổi giá đều tạo một dòng ở đây; giá được ghi trong bids.

**Khóa chính:** `id`.

| Trường      | Kiểu dữ liệu             | Khóa / liên kết  | Có thể trống? | Ý nghĩa                          |
| ----------- | ------------------------ | ---------------- | ------------- | -------------------------------- |
| id          | uuid                     | PK               | Không         | Mã riêng của bản ghi.            |
| auction_id  | uuid                     | FK → auctions.id | Không         | Phiên đấu giá liên quan.         |
| from_status | auction_status           | —                | Có            | Trạng thái trước khi chuyển.     |
| to_status   | auction_status           | —                | Không         | Trạng thái sau khi chuyển.       |
| created_at  | timestamp with time zone | —                | Không         | Thời điểm tạo bản ghi.           |
| reason      | text                     | —                | Có            | Lý do hoặc ghi chú của thao tác. |

<a id="table-wallets"></a>

## 13. Ví nội bộ — `wallets`

Một tài khoản có một ví. Số dư khả dụng là tiền còn có thể sử dụng; tiền đang giữ là phần đã dành làm cọc cho các phiên.

**Khóa chính:** `user_id`.

| Trường     | Kiểu dữ liệu             | Khóa / liên kết   | Có thể trống? | Ý nghĩa                                                 |
| ---------- | ------------------------ | ----------------- | ------------- | ------------------------------------------------------- |
| user_id    | uuid                     | PK; FK → users.id | Không         | Tài khoản sở hữu hoặc nhận bản ghi này.                 |
| balance    | numeric(18,0)            | —                 | Không         | Tiền khả dụng, còn có thể dùng để đặt cọc hoặc trả đơn. |
| locked     | numeric(18,0)            | —                 | Không         | Tiền đang được giữ làm cọc, chưa thể chi cho việc khác. |
| updated_at | timestamp with time zone | —                 | Không         | Thời điểm cập nhật gần nhất.                            |

**Giải thích trạng thái và cách sử dụng:**

- Ví dụ: có 1.000.000đ, đặt cọc 100.000đ thì balance còn 900.000đ và locked là 100.000đ. Tổng vẫn là 1.000.000đ.
- Cả balance và locked đều không được âm. Đây là ví thử nghiệm của đồ án.

<a id="table-deposits"></a>

## 14. Khoản đặt cọc — `deposits`

Ghi số tiền một người đã giữ để tham gia một phiên. Một người chỉ có một khoản cọc cho mỗi phiên, kể cả khi bấm đăng ký nhiều lần.

**Khóa chính:** `id`.

| Trường            | Kiểu dữ liệu             | Khóa / liên kết  | Có thể trống? | Ý nghĩa                                                     |
| ----------------- | ------------------------ | ---------------- | ------------- | ----------------------------------------------------------- |
| id                | uuid                     | PK               | Không         | Mã riêng của bản ghi.                                       |
| auction_id        | uuid                     | FK → auctions.id | Không         | Phiên đấu giá liên quan.                                    |
| user_id           | uuid                     | FK → users.id    | Không         | Tài khoản sở hữu hoặc nhận bản ghi này.                     |
| amount            | numeric(18,0)            | —                | Không         | Số tiền của nghiệp vụ này, tính bằng VND nguyên.            |
| status            | character varying(20)    | —                | Không         | Trạng thái của bản ghi; xem phần giải thích ngay dưới bảng. |
| created_at        | timestamp with time zone | —                | Không         | Thời điểm tạo bản ghi.                                      |
| updated_at        | timestamp with time zone | —                | Không         | Thời điểm cập nhật gần nhất.                                |
| rules_version     | character varying(32)    | —                | Có            | Phiên bản quy chế người dùng đồng ý lúc đăng ký cọc mới.    |
| rules_accepted_at | timestamp with time zone | —                | Có            | Thời điểm ghi nhận sự đồng ý quy chế.                       |

**Giải thích trạng thái và cách sử dụng:**

- HELD = đang giữ; REFUNDED = đã hoàn về ví; APPLIED = đã dùng để trả đơn thắng; FORFEITED = mất cọc do quá hạn.
- rules_version và rules_accepted_at ghi quy chế đã đồng ý khi tạo cọc mới. Dữ liệu cũ để trống, không tự giả định người dùng đã đồng ý.
- Hai cột xác nhận quy chế phải cùng có giá trị hoặc cùng để trống.

<a id="table-orders"></a>

## 15. Đơn hàng sau đấu giá — `orders`

Khi phiên kết thúc có người thắng, hệ thống tạo một đơn hàng gắn với đúng phiên đó. Đơn ghi người mua, người bán, giá thắng và hạn thanh toán.

**Khóa chính:** `id`.

| Trường              | Kiểu dữ liệu             | Khóa / liên kết  | Có thể trống? | Ý nghĩa                                                                                                                                                                      |
| ------------------- | ------------------------ | ---------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| id                  | uuid                     | PK               | Không         | Mã riêng của bản ghi.                                                                                                                                                        |
| auction_id          | uuid                     | FK → auctions.id | Không         | Phiên đấu giá liên quan.                                                                                                                                                     |
| buyer_id            | uuid                     | FK → users.id    | Không         | Tài khoản người mua thắng phiên.                                                                                                                                             |
| seller_id           | uuid                     | FK → users.id    | Không         | Tài khoản người bán.                                                                                                                                                         |
| total_amount        | numeric(18,0)            | —                | Không         | Giá thắng cần trả cho đơn, đã bao gồm phần cọc được khấu trừ.                                                                                                                |
| status              | order_status             | —                | Không         | Trạng thái của bản ghi; xem phần giải thích ngay dưới bảng.                                                                                                                  |
| payment_deadline    | timestamp with time zone | —                | Có            | Hạn cuối để trả tiền đơn thắng.                                                                                                                                              |
| created_at          | timestamp with time zone | —                | Không         | Thời điểm tạo bản ghi.                                                                                                                                                       |
| updated_at          | timestamp with time zone | —                | Không         | Thời điểm cập nhật gần nhất.                                                                                                                                                 |
| delivery_status     | character varying(24)    | —                | Không         | Tiến độ giao nhận: AWAITING_DETAILS chờ địa chỉ, READY sẵn sàng giao, SHIPPED đang giao, DELIVERED đã nhận; độc lập với thanh toán.                                          |
| recipient_name      | character varying(150)   | —                | Có            | Tên người nhận do người mua cung cấp sau thanh toán; chỉ các bên của đơn và admin được xem.                                                                                  |
| recipient_phone     | character varying(32)    | —                | Có            | Số điện thoại nhận hàng, không công khai trên sản phẩm và không có nghĩa đã xác thực SMS.                                                                                    |
| delivery_address    | text                     | —                | Có            | Địa chỉ nhận hàng riêng của đơn, khác địa điểm giao nhận công khai dùng lọc bán kính.                                                                                        |
| carrier             | character varying(120)   | —                | Có            | Tên đơn vị hoặc cách giao hàng do người bán nhập, có thể là giao trực tiếp.                                                                                                  |
| tracking_code       | character varying(100)   | —                | Có            | Mã vận đơn do người bán cung cấp, có thể để trống nếu giao trực tiếp.                                                                                                        |
| shipped_at          | timestamp with time zone | —                | Có            | Thời điểm người bán xác nhận đã gửi hàng.                                                                                                                                    |
| delivered_at        | timestamp with time zone | —                | Có            | Thời điểm người mua xác nhận đã nhận hàng.                                                                                                                                   |
| funds_status        | character varying(20)    | —                | Không         | Trạng thái tiền đơn: NOT_PAID, HELD (hệ thống giữ), RELEASED (đã cộng ví người bán). Tách biệt tiền cọc wallets.locked.                                                      |
| funds_held_at       | timestamp with time zone | —                | Có            | Thời điểm người mua thanh toán và hệ thống bắt đầu giữ tổng tiền đơn.                                                                                                        |
| funds_released_at   | timestamp with time zone | —                | Có            | Thời điểm giải ngân khi người mua nhận hàng. Đơn cũ được chuyển trạng thái RELEASED từ dữ liệu đã trả trước migration; mốc dùng updated_at cũ.                               |
| platform_fee_bps    | integer                  | —                | Không         | Tỷ lệ phí chốt theo đơn: 500 = 5%. Mặc định 500 cho đơn mới/chưa giải ngân; đơn đã giải ngân trước migration giữ 0.                                                          |
| platform_fee_amount | numeric(18,0)            | —                | Có            | Phí dự kiến bằng 5% giá thắng theo tỷ lệ chốt của đơn; PostgreSQL tự tính, làm tròn đến 1 VND; client không ghi đè. Chỉ được thu khi có bản ghi platform_fees lúc giải ngân. |
| seller_net_amount   | numeric(18,0)            | —                | Có            | Tiền thực nhận của người bán = total_amount − platform_fee_amount; DB tự tính chính xác, không chấp nhận giá trị do client gửi.                                              |

**Giải thích trạng thái và cách sử dụng:**

- PENDING_PAYMENT = chờ trả tiền; PAID = đã trả; EXPIRED = quá hạn. CANCELLED có trong kiểu dữ liệu dự phòng, hiện chưa có luồng hủy đơn trong UI.
- Đồ án cho người thắng 24 giờ để thanh toán. Một phiên có tối đa một đơn.
- delivery_status độc lập với status thanh toán. Chỉ giao nhận khi PAID; người mua nhập địa chỉ và nhận hàng, người bán gửi hàng. Khi RECEIVE, HELD chuyển RELEASED và cộng đúng giá thắng vào ví người bán trong cùng transaction.
- funds_status: NOT_PAID chưa trả; HELD đã trừ ví người mua nhưng hệ thống giữ; RELEASED đã cộng người bán. Đơn PAID từ trước migration được giữ RELEASED, không thu hồi hoặc cộng lần nữa.

<a id="table-order_payment_confirmations"></a>

## 16. Xác nhận email từng đơn thanh toán — `order_payment_confirmations`

Mỗi lần gửi link thanh toán tạo vé ngẫu nhiên chỉ xuất hiện trong email Firebase. BE lưu băm vé và gắn người mua, đơn, email, số tiền; email đã xác thực tài khoản không thay thế vé này.

**Khóa chính:** `id`.

| Trường      | Kiểu dữ liệu             | Khóa / liên kết | Có thể trống? | Ý nghĩa                                                                          |
| ----------- | ------------------------ | --------------- | ------------- | -------------------------------------------------------------------------------- |
| id          | uuid                     | PK              | Không         | Mã riêng của bản ghi.                                                            |
| order_id    | uuid                     | FK → orders.id  | Không         | Đơn hàng được thanh toán.                                                        |
| user_id     | uuid                     | FK → users.id   | Không         | Tài khoản sở hữu hoặc nhận bản ghi này.                                          |
| token_hash  | character varying(64)    | UNIQUE          | Không         | Giá trị băm để kiểm tra token theo phạm vi của bảng; không lưu token nguyên bản. |
| email       | character varying(320)   | —               | Không         | Email người mua tại lúc gửi; phải vẫn khớp tài khoản lúc trả tiền.               |
| amount      | numeric(18,0)            | —               | Không         | Giá trị đơn lúc gửi; thay đổi số tiền làm vé mất hiệu lực.                       |
| expires_at  | timestamp with time zone | —               | Không         | Thời điểm hết hạn.                                                               |
| sent_at     | timestamp with time zone | —               | Có            | Google đã nhận yêu cầu gửi link; để trống nếu gửi lỗi/chưa gửi xong.             |
| verified_at | timestamp with time zone | —               | Có            | BE đã tiêu thụ mã email Firebase và kiểm đúng UID liên kết; chưa chuyển tiền.    |
| consumed_at | timestamp with time zone | —               | Có            | Thời điểm vé email được kết thúc; vé đã dùng không được gọi API email tiếp.      |
| created_at  | timestamp with time zone | —               | Không         | Thời điểm tạo bản ghi.                                                           |

**Giải thích trạng thái và cách sử dụng:**

- Vé hết hạn tối đa 10 phút và không vượt hạn trả đơn; gửi lại thu hồi vé cũ.
- sent_at: Google đã nhận yêu cầu gửi, không bảo đảm thư đã vào inbox. verified_at chỉ ghi sau khi BE tiêu thụ mã EMAIL_SIGNIN và kiểm đúng UID/email. consumed_at ghi cùng transaction trả tiền hoặc khi thu hồi.
- Chỉ trả ví khi người dùng bấm; khóa đơn/ví và tiêu thụ vé cùng transaction chống trừ tiền trùng. Mã Firebase và vé thô không lưu DB/log hoặc trả từ API gửi thư.

<a id="table-order_delivery_events"></a>

## 17. Lịch sử giao nhận đơn — `order_delivery_events`

Ghi người thực hiện và thời điểm cung cấp địa chỉ, gửi hàng hoặc xác nhận đã nhận. Chỉ các bên của đơn và quản trị viên được phép đối chiếu xem lịch sử.

**Khóa chính:** `id`.

| Trường     | Kiểu dữ liệu             | Khóa / liên kết | Có thể trống? | Ý nghĩa                                                      |
| ---------- | ------------------------ | --------------- | ------------- | ------------------------------------------------------------ |
| id         | uuid                     | PK              | Không         | Mã riêng của bản ghi.                                        |
| order_id   | uuid                     | FK → orders.id  | Không         | Đơn hàng có bước cập nhật giao nhận này.                     |
| actor_id   | uuid                     | FK → users.id   | Không         | Tài khoản thực hiện bước cập nhật giao nhận.                 |
| status     | character varying(24)    | —               | Không         | Trạng thái sau bước cập nhật: READY, SHIPPED hoặc DELIVERED. |
| note       | character varying(1000)  | —               | Không         | Nội dung mô tả bước giao nhận đã ghi nhận.                   |
| created_at | timestamp with time zone | —               | Không         | Thời điểm tạo bản ghi.                                       |

**Giải thích trạng thái và cách sử dụng:**

- READY: đã có thông tin nhận; SHIPPED: người bán đã gửi; DELIVERED: người mua đã nhận.
- Lịch sử không thay chứng từ thanh toán. RECEIVE của người mua giải ngân nếu funds_status=HELD; cùng khóa đơn nên gọi lặp không cộng tiền hoặc ghi lịch sử trùng.

<a id="table-payments"></a>

## 18. Chứng từ thanh toán đơn — `payments`

Ghi lần thanh toán cho đơn đấu giá. Bản hiện tại trả đơn bằng ví nội bộ; chứng từ này khác với yêu cầu nạp tiền từ VNPAY.

**Khóa chính:** `id`.

| Trường                  | Kiểu dữ liệu             | Khóa / liên kết | Có thể trống? | Ý nghĩa                                                     |
| ----------------------- | ------------------------ | --------------- | ------------- | ----------------------------------------------------------- |
| id                      | uuid                     | PK              | Không         | Mã riêng của bản ghi.                                       |
| order_id                | uuid                     | FK → orders.id  | Không         | Đơn hàng được thanh toán.                                   |
| payment_method          | character varying(50)    | —               | Không         | Cách thanh toán; hiện dùng WALLET cho đơn trả bằng ví.      |
| provider                | character varying(50)    | —               | Không         | INTERNAL khi thanh toán đơn bằng ví của website.            |
| provider_transaction_id | character varying(255)   | —               | Có            | Mã giao dịch do hệ thống thanh toán liên quan cấp.          |
| amount                  | numeric(18,0)            | —               | Không         | Số tiền của nghiệp vụ này, tính bằng VND nguyên.            |
| status                  | payment_status           | —               | Không         | Trạng thái của bản ghi; xem phần giải thích ngay dưới bảng. |
| paid_at                 | timestamp with time zone | —               | Có            | Thời điểm đơn được thanh toán bằng ví thành công.           |
| created_at              | timestamp with time zone | —               | Không         | Thời điểm tạo bản ghi.                                      |
| updated_at              | timestamp with time zone | —               | Không         | Thời điểm cập nhật gần nhất.                                |

**Giải thích trạng thái và cách sử dụng:**

- Luồng thanh toán ví thành công dùng payment_method=WALLET và provider=INTERNAL.
- Kiểu trạng thái có PENDING, SUCCESS, FAILED, CANCELLED, EXPIRED; luồng ví hiện tại ghi SUCCESS khi toàn bộ xử lý tiền đã thành công.

<a id="table-platform_fees"></a>

## 19. Sổ phí sàn đã thu — `platform_fees`

Ghi phí người bán khi người mua xác nhận nhận hàng và đơn được giải ngân. Mỗi đơn chỉ một dòng; không phải ví của admin, không phải khoản phí thu thêm từ người mua.

**Khóa chính:** `id`.

| Trường     | Kiểu dữ liệu             | Khóa / liên kết        | Có thể trống? | Ý nghĩa                                                                    |
| ---------- | ------------------------ | ---------------------- | ------------- | -------------------------------------------------------------------------- |
| id         | uuid                     | PK                     | Không         | Mã riêng của bản ghi.                                                      |
| order_id   | uuid                     | FK → orders.id; UNIQUE | Không         | Đơn hàng được thanh toán.                                                  |
| seller_id  | uuid                     | FK → users.id          | Không         | Tài khoản người bán.                                                       |
| amount     | numeric(18,0)            | —                      | Không         | Số tiền phí sàn thực tế đã thu từ phần tiền bán, không thu thêm người mua. |
| rate_bps   | integer                  | —                      | Không         | Tỷ lệ phí đã áp dụng tại lúc giải ngân: 500 basis points tương đương 5%.   |
| created_at | timestamp with time zone | —                      | Không         | Thời điểm tạo bản ghi.                                                     |

**Giải thích trạng thái và cách sử dụng:**

- Mặc định 500 basis points = 5% giá thắng, làm tròn VND 0,5 lên 1. Tiền thực nhận người bán + phí = tổng tiền đơn.
- Chỉ INSERT cùng transaction cộng tiền thực nhận/SALE và đổi HELD → RELEASED. Đơn chưa nhận hàng hoặc hủy/quá hạn không tạo phí; đơn đã giải ngân trước migration được giữ mức 0%, không truy thu.
- order_id UNIQUE chống thu trùng. Tổng amount của bảng mới là phí sàn đã thu; số phí tính sẵn ở orders trước giải ngân chỉ là dự kiến.

<a id="table-payment_events"></a>

## 20. Sự kiện thanh toán đơn dự phòng — `payment_events`

Bảng mở rộng để ghi sự kiện của chứng từ thanh toán đơn từ nhà cung cấp. Luồng VNPAY nạp ví hiện tại không ghi bảng này mà dùng wallet_topup_events.

**Khóa chính:** `id`.

| Trường            | Kiểu dữ liệu             | Khóa / liên kết  | Có thể trống? | Ý nghĩa                                        |
| ----------------- | ------------------------ | ---------------- | ------------- | ---------------------------------------------- |
| id                | uuid                     | PK               | Không         | Mã riêng của bản ghi.                          |
| payment_id        | uuid                     | FK → payments.id | Không         | Chứng từ thanh toán liên quan.                 |
| provider_event_id | character varying(255)   | —                | Không         | Mã sự kiện do nhà cung cấp thanh toán đơn cấp. |
| event_type        | character varying(100)   | —                | Không         | Loại sự kiện thanh toán đơn.                   |
| payload           | jsonb                    | —                | Không         | Dữ liệu chi tiết của sự kiện dưới dạng JSON.   |
| created_at        | timestamp with time zone | —                | Không         | Thời điểm tạo bản ghi.                         |

**Giải thích trạng thái và cách sử dụng:**

- Chưa có luồng thanh toán đơn trực tiếp qua cổng bên ngoài.

<a id="table-wallet_transactions"></a>

## 21. Sổ giao dịch ví — `wallet_transactions`

Ghi lại vì sao tiền trong ví thay đổi. Nhờ bảng này có thể đối chiếu số dư với nạp tiền, giữ cọc, hoàn cọc, trả đơn và nhận tiền bán.

**Khóa chính:** `id`.

| Trường      | Kiểu dữ liệu             | Khóa / liên kết               | Có thể trống? | Ý nghĩa                                                                        |
| ----------- | ------------------------ | ----------------------------- | ------------- | ------------------------------------------------------------------------------ |
| id          | uuid                     | PK                            | Không         | Mã riêng của bản ghi.                                                          |
| user_id     | uuid                     | FK → wallets.user_id          | Không         | Tài khoản sở hữu hoặc nhận bản ghi này.                                        |
| auction_id  | uuid                     | FK → auctions.id              | Có            | Phiên đấu giá liên quan.                                                       |
| kind        | character varying(30)    | —                             | Không         | Loại giao dịch, cho biết vì sao số tiền thay đổi.                              |
| amount      | numeric(18,0)            | —                             | Không         | Số tiền của nghiệp vụ này, tính bằng VND nguyên.                               |
| request_key | uuid                     | UNIQUE                        | Không         | Mã của lần gửi yêu cầu; dùng lại khi thử lại cùng thao tác để tránh tạo trùng. |
| created_at  | timestamp with time zone | —                             | Không         | Thời điểm tạo bản ghi.                                                         |
| topup_id    | uuid                     | FK → wallet_topups.id; UNIQUE | Có            | Yêu cầu nạp ví online liên quan.                                               |

**Giải thích trạng thái và cách sử dụng:**

- amount là số tiền không âm; kind cho biết chiều và lý do thay đổi.
- TOPUP = nạp; DEPOSIT_HOLD = giữ cọc; DEPOSIT_REFUND = hoàn; PAYMENT = trả đơn; SALE = nhận tiền bán hoặc cọc được chuyển; FORFEIT = mất cọc.
- Một yêu cầu nạp online chỉ được liên kết tối đa một bút toán, nhằm ngăn cộng tiền hai lần.

<a id="table-wallet_topups"></a>

## 22. Yêu cầu nạp ví online — `wallet_topups`

Ghi mỗi yêu cầu nạp qua VNPAY Sandbox: số tiền, đường dẫn thanh toán, mã giao dịch và kết quả xác minh từ cổng.

**Khóa chính:** `id`.

| Trường                  | Kiểu dữ liệu             | Khóa / liên kết | Có thể trống? | Ý nghĩa                                                                                         |
| ----------------------- | ------------------------ | --------------- | ------------- | ----------------------------------------------------------------------------------------------- |
| id                      | uuid                     | PK              | Không         | Mã riêng của bản ghi.                                                                           |
| user_id                 | uuid                     | FK → users.id   | Không         | Tài khoản sở hữu hoặc nhận bản ghi này.                                                         |
| provider                | character varying(32)    | —               | Không         | Luôn là VNPAY_SANDBOX trong phiên bản đồ án hiện tại.                                           |
| amount                  | numeric(18,0)            | —               | Không         | Số tiền của nghiệp vụ này, tính bằng VND nguyên.                                                |
| status                  | character varying(20)    | —               | Không         | Trạng thái của bản ghi; xem phần giải thích ngay dưới bảng.                                     |
| request_key             | uuid                     | —               | Không         | Mã của lần gửi yêu cầu; dùng lại khi thử lại cùng thao tác để tránh tạo trùng.                  |
| merchant_ref            | character varying(100)   | UNIQUE          | Không         | Mã yêu cầu mà website gửi sang VNPAY.                                                           |
| provider_transaction_id | character varying(100)   | UNIQUE          | Có            | Mã giao dịch do hệ thống thanh toán liên quan cấp.                                              |
| checkout_url            | text                     | —               | Không         | Đường dẫn thanh toán đã được máy chủ ký.                                                        |
| response_code           | character varying(10)    | —               | Có            | Mã phản hồi do cổng thanh toán gửi.                                                             |
| bank_code               | character varying(30)    | —               | Có            | Mã ngân hàng trong thông báo từ cổng.                                                           |
| paid_at                 | timestamp with time zone | —               | Có            | Thời điểm máy chủ xử lý IPN thành công và cộng tiền vào ví; không phải giờ trình duyệt quay về. |
| expires_at              | timestamp with time zone | —               | Không         | Thời điểm hết hạn.                                                                              |
| created_at              | timestamp with time zone | —               | Không         | Thời điểm tạo bản ghi.                                                                          |
| updated_at              | timestamp with time zone | —               | Không         | Thời điểm cập nhật gần nhất.                                                                    |

**Giải thích trạng thái và cách sử dụng:**

- PENDING = chờ cổng; SUCCESS = đã cộng ví; FAILED = thất bại; CANCELLED = hủy; EXPIRED = hết hạn trên hệ thống.
- Chỉ dùng VNPAY_SANDBOX; số tiền từ 5.000đ đến 100.000.000đ.
- Người dùng quay lại trang không làm tăng ví. Chỉ thông báo từ cổng có chữ ký hợp lệ mới được xử lý cộng tiền.

<a id="table-wallet_topup_events"></a>

## 23. Thông báo nạp ví đã xác minh — `wallet_topup_events`

Lưu thông báo từ cổng đã kiểm tra chữ ký để đối chiếu yêu cầu nạp tiền. Cùng một thông báo gửi lại không tạo thêm bản ghi giống hệt.

**Khóa chính:** `id`.

| Trường        | Kiểu dữ liệu             | Khóa / liên kết       | Có thể trống? | Ý nghĩa                                                     |
| ------------- | ------------------------ | --------------------- | ------------- | ----------------------------------------------------------- |
| id            | uuid                     | PK                    | Không         | Mã riêng của bản ghi.                                       |
| topup_id      | uuid                     | FK → wallet_topups.id | Không         | Yêu cầu nạp ví online liên quan.                            |
| event_key     | character varying(64)    | —                     | Không         | Mã băm nội dung thông báo để nhận biết thông báo gửi trùng. |
| response_code | character varying(10)    | —                     | Không         | Mã phản hồi do cổng thanh toán gửi.                         |
| payload       | jsonb                    | —                     | Không         | Dữ liệu chi tiết của sự kiện dưới dạng JSON.                |
| created_at    | timestamp with time zone | —                     | Không         | Thời điểm tạo bản ghi.                                      |

**Giải thích trạng thái và cách sử dụng:**

- payload lưu tham số xác minh, bỏ chữ ký. Không lưu dữ liệu thẻ ngân hàng trong bảng này.

<a id="table-notifications"></a>

## 24. Thông báo cho tài khoản — `notifications`

Lưu thông báo để người dùng xem lại, chẳng hạn bị vượt giá, thắng phiên, hoàn cọc, trả tiền hoặc nhận kết quả duyệt. Socket.IO báo cho giao diện biết khi có thông báo mới.

**Khóa chính:** `id`.

| Trường     | Kiểu dữ liệu             | Khóa / liên kết | Có thể trống? | Ý nghĩa                                                      |
| ---------- | ------------------------ | --------------- | ------------- | ------------------------------------------------------------ |
| id         | uuid                     | PK              | Không         | Mã riêng của bản ghi.                                        |
| user_id    | uuid                     | FK → users.id   | Không         | Tài khoản sở hữu hoặc nhận bản ghi này.                      |
| type       | character varying(80)    | —               | Không         | Loại thông báo, ví dụ bị vượt giá, thắng hoặc hoàn cọc.      |
| title      | character varying(200)   | —               | Không         | Tiêu đề ngắn của thông báo.                                  |
| content    | text                     | —               | Không         | Nội dung người dùng đọc được.                                |
| data       | jsonb                    | —               | Có            | Thông tin giúp mở đúng màn hình, ví dụ mã phiên hoặc mã đơn. |
| read_at    | timestamp with time zone | —               | Có            | Thời điểm đã đọc; để trống nghĩa là chưa đọc.                |
| created_at | timestamp with time zone | —               | Không         | Thời điểm tạo bản ghi.                                       |
