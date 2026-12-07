# Phân công tính năng cho nhóm 3 người

Tài liệu này chia các tính năng hiện có thành ba nhóm công việc để tiếp tục hoàn thiện, kiểm thử, viết báo cáo và trình bày đồ án. Điền tên thật vào cột thành viên khi nhóm thống nhất. Mỗi người phụ trách cả giao diện và API của phần mình để có thể trình bày một luồng hoàn chỉnh.

## 1. Phân chia tổng thể

| Thành viên      | Nhóm tính năng chính                                 | Kết quả cần bàn giao                                                                                                |
| --------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Thành viên 1: … | Tài khoản, sản phẩm, tìm kiếm và quản trị chất lượng | Người dùng đăng ký/xác thực, đăng bán, tìm được sản phẩm; admin duyệt đăng và xác minh chất lượng riêng.            |
| Thành viên 2: … | Phiên đấu giá và cập nhật thời gian thực             | Đăng ký cọc, trả giá đúng thứ tự, cập nhật giá qua Socket.IO, chốt kết quả và hoàn cọc chính xác.                   |
| Thành viên 3: … | Ví, thanh toán, giao nhận, phí sàn và báo cáo        | Thanh toán có xác nhận email, tiền được giữ đến khi nhận hàng, người bán nhận sau phí 5%, admin xem được dòng tiền. |

Quản trị viên là một vai trò của website, không phải một người làm riêng toàn bộ trang quản trị. Thành viên 1 phụ trách duyệt tài khoản/sản phẩm/chất lượng; thành viên 3 phụ trách giao dịch, kết quả và báo cáo tài chính.

## 2. Thành viên 1 — Tài khoản và sản phẩm

### Các tính năng phụ trách

| Nhóm                 | Đầu việc cụ thể                                                                                                                                                      |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tài khoản            | Đăng ký, đăng nhập, đăng xuất; băm mật khẩu; phiên dùng chung giữa các tab; hồ sơ cá nhân và phân quyền.                                                             |
| Email tài khoản      | Xác thực email đăng ký bằng Firebase trước đăng nhập; liên kết UID đúng tài khoản; quên mật khẩu và thu hồi phiên cũ; không tự nâng quyền admin.                     |
| Duyệt người tham gia | Admin duyệt tài khoản sau xác thực email đối với đăng ký mới; hiển thị rõ trạng thái chờ duyệt và các thao tác bị giới hạn.                                          |
| Sản phẩm             | Tên, mô tả, tình trạng, thông số, ảnh, câu chuyện, vị trí và thông tin giao nhận; upload Cloudinary; sửa và gửi duyệt lại đúng điều kiện.                            |
| Duyệt đăng bán       | Admin xét duyệt hoặc từ chối kèm lý do; sản phẩm chờ duyệt không công khai; thời gian phiên phải còn hợp lệ.                                                         |
| Chất lượng           | Checkbox yêu cầu xác minh khi đăng/sửa; admin xác minh chất lượng riêng sau duyệt đăng; chỉ sản phẩm đã xác minh mới có tick xanh; sửa sản phẩm thu hồi xác minh cũ. |
| Tra cứu              | Tìm theo tên, danh mục, trạng thái, thứ tự; chọn địa điểm/GPS, đổi tọa độ thành địa chỉ, lọc khoảng cách; lọc sản phẩm chất lượng đã xác minh.                       |

### Source cần nắm

- BE: `server/src/controllers`, `services`, `repositories` của auth, email-verification, password-recovery, product, catalog, discovery, listing-update, product-quality và admin-list; các validator tương ứng.
- FE: `client/src/pages/auth`, `password-recovery`, `create-auction`, `home`; `features/location`; các component tài khoản, duyệt phiên, duyệt người dùng và chất lượng trong `pages/dashboard/components`.
- DB chính: `users`, `refresh_tokens`, `email_verification_tickets`, `auth_identities`, `categories`, `products`, `product_images`, `auction_moderation_reviews`.

### Kiểm thử và nội dung trình bày

1. Đăng ký mới không có phiên trước khi xác thực email; xác thực email không tự được admin duyệt.
2. Người khác không sửa được sản phẩm; sửa sản phẩm làm mất kết quả xác minh chất lượng trước đó.
3. Duyệt đăng bán thường không cấp tick. Người bán không thể tự gửi `quality_verified=true` để có tick.
4. Bộ lọc chất lượng kết hợp được tìm kiếm, danh mục, khoảng cách và phân trang.
5. Upload kiểm loại/size ảnh ở BE; không đưa secret Cloudinary vào FE hoặc Git.

Phần báo cáo: vai trò người dùng, luồng tài khoản, use case quản lý sản phẩm, hai loại xác minh, giao diện tìm kiếm và tích hợp kho ảnh/tra địa chỉ.

## 3. Thành viên 2 — Đấu giá và realtime

### Các tính năng phụ trách

| Nhóm                | Đầu việc cụ thể                                                                                                                                           |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phòng đấu giá       | Lịch bắt đầu/kết thúc, giá khởi điểm, bước giá, tiền cọc và đồng hồ đếm ngược theo giờ máy chủ.                                                           |
| Quy chế             | Công bố quy tắc, ghi nhận người tham gia đồng ý trước khi cọc; chặn chủ sản phẩm tự trả giá, giá sai bước và trả giá ngoài giờ.                           |
| Đăng ký/cọc         | Kiểm tài khoản đã được duyệt và số dư; giữ đúng cọc một lần; phối hợp với thành viên 3 về ledger và ví.                                                   |
| Nhiều người trả giá | Khóa phiên trong transaction PostgreSQL; kiểm lại giá và giờ sau khi có khóa; requestKey chống gửi lặp; sequence xác định thứ tự giá hợp lệ.              |
| Socket.IO           | Join/leave phòng; chỉ phát giá sau COMMIT; FE áp dụng bidVersion liên tiếp, bỏ event cũ/trùng, lấy lại snapshot khi thiếu dữ liệu hoặc kết nối lại.       |
| Lịch sử/kết quả     | Lịch sử giá công khai dùng mã người tham gia; lịch sử cá nhân; chốt đúng người thắng và tạo tối đa một đơn.                                               |
| Worker              | Kết thúc phiên; hoàn cọc người thua; phiên không có bid không tạo đơn; xử lý quá hạn chưa thanh toán theo quy chế; nhắc trước mở/kết thúc có chống trùng. |
| Theo dõi            | Phiên đã lưu, phiên đã tham gia, các thay đổi cần tải lại và thông báo realtime.                                                                          |

### Source cần nắm

- BE: `server/src/realtime`, `domain/auction-rules.js`, `domain/auction-state.js`; các repository realtime-bid, realtime-auction, deposit, auction-settlement, auction-lifecycle, reminder và watchlist.
- FE: `client/src/pages/product-detail`, `features/auction`; card giá ở `pages/home`; các tab phiên tham gia, lịch sử trả giá và đã lưu trong dashboard.
- DB chính: `auctions`, `bids`, `deposits`, `auction_status_histories`, `watchlists`, `notifications`; ghi `orders` khi chốt người thắng, phối hợp người 3.

### Kiểm thử và nội dung trình bày

1. Nhiều request cùng mức giá chỉ có một lượt được nhận; request trùng không thêm bid hoặc trừ cọc lần nữa.
2. Không nhận giá quá giờ kể cả request đã đến máy chủ nhưng còn chờ khóa DB.
3. Chốt phiên hai lần không tạo hai đơn/hoàn cọc hai lần.
4. Mất mạng, reconnect hoặc HTTP cũ đến muộn không làm giá quay về mức thấp hơn.
5. Chỉ dữ liệu đã COMMIT được phát qua Socket.IO; socket không thay thế kiểm tra quyền/giá tại BE.

Phần báo cáo: kiến trúc Client–Server, sequence diagram trả giá, transaction/khóa DB, vai trò Socket.IO, thứ tự request và kết quả thử đồng thời. Dùng [06 — Đấu giá realtime và đồng thời](./06-DAU-GIA-REALTIME-VA-DONG-THOI.md) làm tài liệu kỹ thuật chính.

## 4. Thành viên 3 — Thanh toán và hoàn tất giao dịch

### Các tính năng phụ trách

| Nhóm             | Đầu việc cụ thể                                                                                                                                                                                           |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ví demo          | Số dư khả dụng, tiền đang giữ cọc, lịch sử ledger, nạp demo và chống nạp lặp bằng requestKey.                                                                                                             |
| VNPAY Sandbox    | Tạo yêu cầu nạp, ký/kiểm HMAC, kiểm số tiền và mã giao dịch, IPN cộng một lần; return của trình duyệt không tự cộng tiền.                                                                                 |
| Xác nhận trả đơn | Mỗi đơn cần link email Firebase riêng; vé ngẫu nhiên chỉ gửi trong email, hết hạn/dùng một lần, gắn đúng người mua/đơn/số tiền; không dùng cờ email tài khoản để bỏ qua bước này.                         |
| Giữ tiền         | Thanh toán dùng cọc và trừ phần còn lại từ ví người mua; PAID/HELD chưa cộng người bán. Phân biệt tiền giữ ở đơn với `wallets.locked` giữ cọc.                                                            |
| Giao nhận        | Người mua nhập tên/điện thoại/địa chỉ; người bán nhìn thấy thông tin để gửi hàng; nhập cách giao/mã vận đơn; chỉ người mua xác nhận đã nhận.                                                              |
| Giải ngân/phí    | RECEIVE chuyển HELD → RELEASED một lần; người bán nhận giá thắng trừ 5% phí sàn; ghi SALE theo tiền thực nhận và `platform_fees` theo phí thực thu. Đơn đã giải ngân trước chính sách mới không truy thu. |
| Quản trị tiền    | Danh sách topup, kết quả phiên, tổng đã thanh toán, phí đã thu, tiền đã giải ngân và CSV; không gọi phí dự kiến là phí đã thu.                                                                            |
| Triển khai       | Docker BE + PostgreSQL, migration/startup, volume giữ dữ liệu; cấu hình Render FE/BE, URL callback và hướng dẫn máy mới. Phối hợp cả nhóm khi ghép source.                                                |

### Source cần nắm

- BE: `server/src/payments`, các service/repository wallet, topup, order-payment, order-payment-email, firebase-payment-email, delivery, auction-report; `server/scripts/start-*`, `docker-compose.yml`, `server/Dockerfile`.
- FE: các tab ví, nạp online, đơn hàng, popup giao nhận, kết quả trong `client/src/pages/dashboard`; `client/src/pages/payment-confirmation`.
- DB chính: `wallets`, `wallet_transactions`, `wallet_topups`, `wallet_topup_events`, `orders`, `order_payment_confirmations`, `payments`, `payment_events`, `order_delivery_events`, `platform_fees`.

### Kiểm thử và nội dung trình bày

1. Callback VNPAY sai chữ ký/số tiền không cộng ví; nhiều IPN hợp lệ của cùng giao dịch chỉ cộng một lần.
2. API pay thiếu link email đã xác nhận của đúng đơn bị chặn; mở link chưa tự trừ ví.
3. Người bán chưa nhận tiền khi người mua mới thanh toán; chỉ RECEIVE đúng quyền/thứ tự mới giải ngân.
4. Nhiều request nhận hàng đồng thời không cộng/thu phí trùng; phí VND làm tròn chính xác, thực nhận + phí bằng tổng giá thắng.
5. Thông tin nhận hàng không lộ cho người ngoài đơn; đơn cũ không bị cộng/trừ lần nữa.
6. Máy mới có thể dựng BE/DB từ source; restart container giữ được dữ liệu và không reset tài khoản/ví.

Phần báo cáo: activity/sequence diagram nạp tiền, xác nhận email, thanh toán, giao nhận và giải ngân; bảng dòng tiền; ERD các bảng liên quan; kiểm thử callback/giao dịch lặp và hướng dẫn triển khai. Các khoản tiền trong đồ án là demo/VNPAY Sandbox.

## 5. Điểm giao nhau cần thống nhất

| Hợp đồng giữa các phần             | Người chính | Người phối hợp | Quy tắc thống nhất                                                                                  |
| ---------------------------------- | ----------- | -------------- | --------------------------------------------------------------------------------------------------- |
| Tài khoản đủ điều kiện giao dịch   | 1           | 2, 3           | Dùng trạng thái đọc từ DB; FE chỉ hỗ trợ hiển thị, không tự cấp quyền.                              |
| Tạo/sửa sản phẩm và cấu hình phiên | 1           | 2              | Một transaction; sửa đúng điều kiện, đưa về chờ duyệt và thu hồi chất lượng.                        |
| Cọc và ledger                      | 2           | 3              | Giữ/hoàn cọc và ghi sổ trong cùng transaction, dùng khóa nhất quán.                                 |
| Chốt phiên tạo đơn                 | 2           | 3              | Giá thắng, người mua/người bán và cọc khớp; một phiên tối đa một đơn.                               |
| Giao nhận và giải ngân             | 3           | 1              | Trạng thái PAID, giao nhận và tiền HELD/RELEASED riêng biệt, người dùng nhìn rõ đang ở bước nào.    |
| Thông báo và socket                | 2           | 1, 3           | Ghi DB trước, phát sau COMMIT; không bỏ kiểm tra nghiệp vụ do đã có socket.                         |
| DB/migration và tài liệu           | Cả 3        | Cả 3           | Người sửa schema phải thêm migration, mô tả field, cập nhật ERD/Word và hợp đồng API của phần mình. |

## 6. Kiểm tra chéo và nghiệm thu

| Người thực hiện phần chính | Người kiểm tra chéo | Kịch bản bắt buộc demo                                                                                         |
| -------------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------- |
| Thành viên 1               | Thành viên 2        | Đăng ký → email → admin duyệt; đăng sản phẩm thường và có yêu cầu chất lượng; xác minh riêng và lọc tick xanh. |
| Thành viên 2               | Thành viên 3        | Hai người cùng trả giá, cập nhật realtime, kết thúc phiên, người thắng có đơn và người thua được hoàn cọc.     |
| Thành viên 3               | Thành viên 1        | Nạp demo/Sandbox → email từng đơn → thanh toán → gửi hàng → nhận hàng → giải ngân sau phí 5%.                  |

Mỗi người bàn giao source FE/BE của phần mình, migration nếu có, test tương ứng, ảnh minh họa luồng và nội dung báo cáo. Khi ghép, cả nhóm chạy kiểm thử BE, lint/build FE và các kịch bản trình duyệt liên quan. Đối chiếu chức năng thực tế với [01](./01-TONG-QUAN.md), hợp đồng [03](./03-API.md), bảng/quan hệ [04](./04-CO-SO-DU-LIEU.md) và hướng dẫn chạy [05](./05-CAI-DAT-MAY-MOI.md).
