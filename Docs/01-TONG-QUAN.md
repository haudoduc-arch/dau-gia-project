# Hệ thống đấu giá trực tuyến Found

## Website này giải quyết việc gì?

Found giúp người bán đăng sản phẩm để nhiều người mua cùng trả giá trong một khoảng thời gian. Mức giá hợp lệ cao nhất được máy chủ ghi nhận trước giờ kết thúc sẽ thắng. Người thắng thanh toán đơn; những người không thắng được hoàn tiền cọc vào ví của website.

Ví dụ: một chiếc đồng hồ có giá khởi điểm 1.000.000đ, bước giá 50.000đ và cọc 100.000đ. Lượt đầu có thể trả 1.000.000đ. Khi đã có người trả mức đó, người tiếp theo cần trả ít nhất 1.050.000đ. Nếu thắng ở 1.200.000đ, người mua dùng 100.000đ cọc và trả thêm 1.100.000đ từ ví.

Đây là hệ thống phục vụ đồ án. Tiền nạp demo và tiền qua VNPAY Sandbox đều là tiền thử nghiệm. Website chưa được triển khai để xử lý tiền ngân hàng thật.

## Những ai sử dụng hệ thống?

| Người sử dụng        | Có thể làm gì?                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------ |
| Khách chưa đăng nhập | Xem sản phẩm, điều kiện phiên, giá và lịch sử trả giá công khai.                           |
| Người mua            | Đăng nhập, được xác minh, nạp ví, đăng ký cọc, trả giá, xem kết quả và trả tiền đơn thắng. |
| Người bán            | Đăng sản phẩm, đặt điều kiện phiên, chờ duyệt và theo dõi đơn bán.                         |
| Quản trị viên        | Duyệt/từ chối phiên, ghi lý do, xác minh tài khoản và xem báo cáo.                         |

Sau khi trả tiền, người mua cung cấp tên/số điện thoại/địa chỉ nhận. Người bán xác nhận đã gửi, người mua xác nhận đã nhận; mỗi bước được lưu lịch sử. Địa chỉ nhận riêng của đơn không thay vị trí công khai, chỉ bước người mua xác nhận đã nhận mới giải ngân tiền đang giữ cho người bán.

Một tài khoản thông thường có thể vừa mua vừa bán. Người bán không được trả giá cho sản phẩm của chính mình.

## Một phiên đấu giá diễn ra như thế nào?

1. **Người bán đăng món hàng.** Nhập tên, ảnh, tình trạng, mô tả và cách giao nhận. Đồng thời đặt giá khởi điểm, bước giá, cọc và giờ bắt đầu/kết thúc.
2. **Quản trị viên xét duyệt.** Chỉ phiên đã duyệt mới được đưa ra cho mọi người tham gia. Nếu bị từ chối, người bán xem được lý do.
3. **Người mua chuẩn bị.** Tài khoản cần được xác minh. Người mua nạp ví, đọc quy chế và chọn đồng ý trước khi giữ cọc. Có thể đăng ký cọc trước giờ mở phiên.
4. **Mọi người trả giá.** Chỉ nhận giá trong thời gian phiên diễn ra. Mỗi lần trả giá phải phù hợp với giá hiện tại và bước giá đã công bố.
5. **Máy chủ chốt kết quả.** Khi hết giờ, hệ thống xác định người thắng, công bố kết quả và hoàn cọc cho những người còn lại. Không có lượt hợp lệ thì không có người thắng và không tạo đơn.
6. **Người thắng trả tiền.** Có 24 giờ để thanh toán. Cọc được khấu trừ, phần còn lại lấy từ ví người mua; hệ thống giữ tổng tiền đơn. Sau khi giao hàng, người mua xác nhận đã nhận thì người bán mới được cộng ví.

## Những quy tắc người tham gia cần biết

| Quy tắc                      | Cách hiểu                                                                                                        |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Trả giá lên thủ công         | Người mua nhập và xác nhận đúng số tiền muốn trả. Website không tự tăng giá thay người mua.                      |
| Giá hợp lệ                   | Giá khởi điểm cộng một số nguyên lần bước giá. Sau lượt đầu, mức mới phải cao hơn giá hiện tại ít nhất một bước. |
| Kết thúc đúng giờ            | Website không tự gia hạn khi có người trả giá ở giây cuối.                                                       |
| Hai người cùng trả một giá   | Máy chủ chỉ nhận lượt còn hợp lệ được ghi trước; người còn lại nhận thông báo cần xem lại giá.                   |
| Thời gian quyết định         | Dùng giờ và thứ tự ghi nhận tại máy chủ, không dùng thời điểm bấm trên từng điện thoại hoặc máy tính.            |
| Sửa phiên                    | Khi đã có người đặt cọc, cấu hình phiên được khóa. Sửa phiên chưa có cọc sẽ đưa phiên về chờ duyệt lại.          |
| Hủy phiên                    | Chỉ cho hủy khi chưa có lượt trả giá và chưa kết thúc; các khoản cọc đang giữ được hoàn lại.                     |
| Người thắng không thanh toán | Đơn quá hạn; cọc chuyển cho người bán theo quy chế đồ án. Hệ thống không tự chọn người về nhì.                   |

Khi người mua giữ cọc mới, hệ thống lưu phiên bản quy chế và thời điểm đồng ý. Các khoản cọc cũ chưa có dữ liệu này vẫn để trống, không tự tạo bằng chứng đồng ý.

## Tiền trong ví đi đâu?

Ví có hai phần: **tiền khả dụng** là tiền còn dùng được; **tiền đang giữ** là tiền dành làm cọc.

| Tình huống                    | Kết quả                                                      |
| ----------------------------- | ------------------------------------------------------------ |
| Nạp 1.000.000đ                | Tiền khả dụng tăng 1.000.000đ.                               |
| Đăng ký phiên có cọc 100.000đ | Tiền khả dụng còn 900.000đ; tiền đang giữ là 100.000đ.       |
| Không thắng                   | 100.000đ được chuyển từ tiền đang giữ trở lại tiền khả dụng. |
| Thắng và thanh toán           | Cọc được dùng trả đơn, phần còn lại trừ từ tiền khả dụng.    |
| Thắng nhưng quá hạn           | Cọc được chuyển cho người bán, đơn ghi quá hạn.              |

Hoàn cọc ở đây là hoàn về ví nội bộ. Hệ thống chưa có chức năng rút tiền hoặc hoàn tiền về ngân hàng. Người mua có thể mở lịch sử ví để xem từng thay đổi; quản trị viên xem số liệu cọc và đơn trong báo cáo.

## Vì sao giá thay đổi ngay trên màn hình?

Giao diện kết nối với máy chủ bằng Socket.IO. Sau khi một giá được chấp nhận và lưu thành công, máy chủ gửi giá và lượt mới cho những người đang xem phiên. Giao diện cập nhật trực tiếp khi phiên bản liên tiếp; nếu thiếu dữ liệu hoặc kết nối lại thì lấy snapshot từ API.

Nếu mất kết nối, giao diện báo trạng thái và tự đồng bộ lại khi có mạng. Đồng hồ đếm ngược hỗ trợ người xem; nó không quyết định một giá có hợp lệ hay không. Nếu mất phản hồi lúc gửi, thử lại cùng yêu cầu sẽ không tạo thêm một lượt trả giá giống hệt.

**Phần quan trọng của báo cáo:** Socket.IO báo cập nhật; PostgreSQL quyết định giá nào được nhận bằng transaction và khóa dòng phiên. “Ai trước” là lượt còn hợp lệ được DB chấp nhận theo thứ tự xử lý, không phải giờ bấm ở máy người dùng. Đọc [06 — Đấu giá realtime và đồng thời](./06-DAU-GIA-REALTIME-VA-DONG-THOI.md) để có sơ đồ, ví dụ cạnh tranh, xử lý giây cuối và cách chứng minh bằng test.

## Những màn hình đã có

- **Khám phá:** tìm sản phẩm, lọc theo danh mục/trạng thái, chọn vị trí và bán kính 0,1–500 km, sắp xếp gần nhất.
- **Đăng bán:** tạo hoặc sửa/gửi duyệt lại khi còn đủ điều kiện, tải ảnh từ máy lên Cloudinary, chọn địa điểm giao nhận và thiết lập điều kiện phiên. Người bán có thể yêu cầu xác minh chất lượng. Duyệt đăng bán chỉ cho phép hiển thị; admin phải xác minh chất lượng riêng thì ảnh mới có tick xanh.
- **Chi tiết sản phẩm:** ảnh, mô tả, thông số, quy chế, đồng hồ, giá, lịch sử, kết quả và sản phẩm liên quan.
- **Hồ sơ:** tài khoản, ví/cọc, phiên đã tham gia, phiên đã bán, đơn hàng, lịch sử trả giá và danh sách đã lưu.
- **Quản trị:** tìm tên/email/người bán, lọc trạng thái/thời hạn và phân trang toàn DB; duyệt/xác minh, kết quả đấu giá, thống kê dòng tiền, xuất CSV và đối chiếu nạp online.
- **Thông báo:** xem thay đổi quan trọng, nhắc lịch phiên đã lưu/đã cọc và đánh dấu đã đọc; có tùy chọn tắt nhắc. Thông báo thao tác được hiển thị phía trên cửa sổ xác nhận.

## Phạm vi và những phần còn mở rộng

Đã có đăng nhập dùng chung giữa các tab, đấu giá trực tiếp, ví/cọc, thanh toán đơn bằng ví, quản trị, upload ảnh và tìm sản phẩm quanh một địa điểm. FE và BE có địa chỉ công khai; VNPAY được tích hợp ở môi trường Sandbox. Trạng thái thành công trên trang quay về chưa xác nhận đã cộng ví: máy chủ phải nhận và kiểm tra IPN hợp lệ trước.

Chưa có vận chuyển tự động, rút tiền, tranh chấp, đăng nhập Google hoặc định danh điện tử. Khoảng cách trên bộ lọc là đường thẳng, không phải đường đi thực tế. Khi dịch vụ tra địa chỉ lỗi, vẫn có thể lọc bằng tọa độ GPS đã lấy được. Một số bảng được giữ để mở rộng về sau; tài liệu DB ghi rõ bảng nào đang dùng và bảng nào dự phòng.

## Công nghệ nào được dùng cho từng phần?

| Phần hệ thống         | Công nghệ đang dùng                                                | Vai trò dễ hiểu                                                                                                                            |
| --------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Giao diện             | React 19, React Router 7, Vite 8, Tailwind CSS 4 và CSS riêng      | Dựng màn hình, chuyển trang, đóng gói giao diện và giữ khung thiết kế hiện có.                                                             |
| Tổ chức FE            | Duck pattern và React useReducer                                   | Mỗi trang gom API, trạng thái, hook và component riêng; không dùng Redux.                                                                  |
| Máy chủ               | Node.js 24, Express 5, JavaScript ES Modules                       | Nhận API và xử lý nghiệp vụ theo cấu trúc MVC có service/repository.                                                                       |
| Lưu dữ liệu           | PostgreSQL 17, Prisma 7, node-postgres (pg)                        | Prisma quản lý schema/migration; pg thực hiện nhiều truy vấn và giao dịch nghiệp vụ trực tiếp.                                             |
| Giá trực tiếp         | Socket.IO 4 và transaction/khóa dòng PostgreSQL                    | Socket.IO báo có cập nhật; DB kiểm tra và quyết định lượt trả giá hợp lệ.                                                                  |
| Kiểm tra đầu vào      | Zod 4                                                              | Chặn dữ liệu sai kiểu, thiếu trường hoặc vượt giới hạn trước khi xử lý.                                                                    |
| Ví và cọc             | Giao dịch DB, sổ lịch sử ví và mã yêu cầu chống trùng              | Giữ, trừ, hoàn cọc nhất quán và tránh ghi tiền hai lần khi gửi lại yêu cầu.                                                                |
| Nạp online            | VNPAY Sandbox, chữ ký HMAC-SHA512, IPN                             | Tạo URL thanh toán thử nghiệm và xác minh thông báo từ cổng trước khi cộng ví.                                                             |
| Ảnh sản phẩm          | Multer và Cloudinary                                               | BE nhận file có giới hạn, kiểm tra nội dung và ký upload; DB chỉ lưu địa chỉ ảnh.                                                          |
| Địa điểm              | Geolocation của trình duyệt, Geoapify hoặc Nominatim/OpenStreetMap | Xin GPS khi người dùng bấm, tìm tên địa điểm và đổi tọa độ sang tên địa chỉ. BE tính khoảng cách ngay trong PostgreSQL, chưa dùng PostGIS. |
| Phiên đăng nhập       | Token ngẫu nhiên, SHA-256 tại BE, localStorage tại FE              | DB lưu bản băm có hạn; các tab cùng địa chỉ FE chia sẻ phiên và đồng bộ đăng xuất. Đây không phải JWT.                                     |
| Chữ và số tiền        | Noto Sans/Noto Serif đóng gói trong FE, định dạng vi-VN            | Hiển thị tiếng Việt đồng nhất; màn hình có phân cách hàng nghìn nhưng API nhận chuỗi số nguyên VND.                                        |
| Kiểm thử và định dạng | Node test runner, Playwright, Oxlint, Prettier                     | Kiểm tra nghiệp vụ/API, thao tác trình duyệt, lỗi code và cách trình bày source.                                                           |
| Triển khai và báo cáo | Render, Graphviz/Viz, resvg, docx                                  | Chạy bản demo; tạo ảnh ERD và file Word từ cấu trúc DB.                                                                                    |

Ví dụ một lượt trả giá: React gửi HTTP tới Express → BE khóa phiên và kiểm tra trong PostgreSQL → DB lưu thành công → Socket.IO gửi giá/lượt mới để các màn hình cập nhật trực tiếp; API phục hồi khi thiếu dữ liệu. Không dùng thời điểm bấm ở FE để quyết định người thắng. Chi tiết file cần đọc và cấu hình từng dịch vụ nằm trong [hướng dẫn phát triển](./02-PHAT-TRIEN.md).

## Cơ sở lựa chọn cách đấu giá

Không có một bộ quy tắc giống nhau cho mọi sàn. [eBay](https://www.ebay.com/help/buying/auctions-bidding/bidding-works?id=4014) hỗ trợ tự trả giá trong giới hạn tối đa; [Sotheby’s](https://sothebyshelp.freshdesk.com/en/support/solutions/articles/44002518078-guide-for-buyers-global) có quy tắc riêng cho các phiên trực tuyến, trong đó có gia hạn cuối phiên. Website đồ án chọn cách trả thủ công và đóng đúng giờ, rồi công bố rõ cho người mua.

Các cách như đặt giá xuống, bỏ giá kín hoặc thanh toán theo giá cao thứ hai là mô hình khác, không phải phần còn thiếu của thuật toán hiện tại. Tham khảo [tài liệu nền tảng Nobel Kinh tế 2020](https://www.nobelprize.org/uploads/2020/09/advanced-economicsciencesprize2020.pdf).

Nếu chuyển thành hệ thống đấu giá tài sản theo quy trình pháp lý, cần đặc tả riêng tư cách tổ chức, loại tài sản, hồ sơ, định danh, tiền đặt trước và biên bản. Đây chưa phải phần đã hoàn thành của đồ án. Văn bản tham khảo: [Nghị định 172/2024/NĐ-CP trên Cổng Chính phủ](https://congbao.chinhphu.vn/van-ban/nghi-dinh-so-172-2024-nd-cp-43688/53926.htm).

**Đọc tiếp:** [Cách chạy và phát triển](./02-PHAT-TRIEN.md), [API](./03-API.md), [ERD và chi tiết bảng](./04-CO-SO-DU-LIEU.md).

## Rà soát UI và phạm vi chức năng ngày 06/12/2026

Đợt rà soát thực hiện trên môi trường local: trang khám phá, đăng nhập/đăng ký, chi tiết sản phẩm, đăng bán và 11 tab hồ sơ/quản trị; tổng cộng 64 lượt mở ở chiều rộng 360, 390, 768 và 1440 px. Không ghi nhận lỗi JavaScript ở các lượt này. Kiểm thử các thao tác và cạnh tranh trả giá được thực hiện riêng bằng bộ test, không chỉ xem ảnh màn hình.

### Những điểm đã chỉnh trong đợt này

- Giá hiện tại, lượt trả giá và bước giá xuống dòng riêng, tránh chồng nhau trên điện thoại.
- Tiêu đề dài và nút Xuất CSV/Cập nhật ở trang quản trị nằm trong khung; hàng tab hồ sơ tự cuộn đến tab đang chọn.
- Menu mobile dùng biểu tượng ba gạch; điều hướng đánh dấu đúng mục đang mở.
- Có nút xóa tất cả bộ lọc; danh sách đã lưu phân biệt chưa lưu sản phẩm với không có kết quả theo bộ lọc.
- Đăng nhập/đăng ký có nút hiện/ẩn mật khẩu. Chi tiết sản phẩm có ảnh lớn và chuyển ảnh trong hộp thoại.
- Ô tiền ở form đăng bán và trả giá dùng định dạng VND như ví. Giá gửi lên API vẫn là chuỗi số nguyên; ô trả giá vẫn kiểm tra mức tối thiểu và bước giá, kể cả giá khởi điểm không phải số tròn.

Bộ test hiện có 53 test BE, 6 unit test FE và 24 kịch bản trình duyệt. Các kịch bản bảo vệ bố cục, số tiền, sửa/gửi duyệt lại, giao nhận và đếm ngược khi bị giới hạn đăng nhập. Kiểm thử local không thay thế việc kiểm tra cấu hình, email, kho ảnh hoặc cổng thanh toán thật trên môi trường deploy.

### Đối chiếu với năm nhóm yêu cầu thực hành

| Nhóm yêu cầu           | Đã có trong source                                                                                                 | Phần cần tiếp tục                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| Phân tích và thiết kế  | Các vai trò mua/bán/quản trị, luồng nghiệp vụ, kiến trúc MVC/Duck, ERD và chi tiết 24 bảng.                        | Bổ sung đặc tả khi mở rộng email, giao nhận hoặc tranh chấp; không coi các phần này đã triển khai.              |
| Sản phẩm và phiên      | Đăng sản phẩm, ảnh, địa điểm, giá/cọc, thời gian, duyệt và hủy theo điều kiện.                                     | Đã có sửa/gửi duyệt lại đầy đủ; có thể mở rộng lưu nháp và dọn ảnh không dùng.                                  |
| Đấu giá trực tiếp      | Countdown, Socket.IO, lịch sử, kiểm tra bước giá, khóa DB, chống yêu cầu trùng và phục hồi kết nối.                | Đánh giá tải HTTP/WebSocket có đo độ trễ ở quy mô lớn hơn.                                                      |
| Thanh toán và quản trị | Ví demo, VNPAY Sandbox, giữ/trừ/hoàn cọc, trả đơn, xét duyệt, thống kê và CSV.                                     | Đã có giao nhận và quản trị phân trang; có thể mở rộng API vận chuyển và khiếu nại.                             |
| Kiểm thử và triển khai | Test BE/E2E, cạnh tranh 40 lượt trả giá ở giây cuối tại tầng nghiệp vụ, cấu hình Render và các nhánh deploy riêng. | Báo cáo tải ở môi trường tương đương demo, đo độ trễ và số kết nối; kiểm tra lại dịch vụ online sau mỗi deploy. |

### Bốn phần đã bổ sung sau rà soát

| Phần                    | Cách dùng và điều kiện                                                                                                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Sửa/gửi duyệt lại       | Vào Phiên của tôi hoặc chi tiết → Sửa & gửi duyệt lại. Giữ mã phiên/sản phẩm, sửa cả ảnh/mô tả/địa điểm/giá/lịch; luôn về chờ duyệt. Chặn sau cọc/bid hoặc đã mở công khai. Phiên chưa được duyệt có thể đặt lại lịch quá hạn. |
| Quản trị đầy đủ dữ liệu | Tìm tên/email/người bán, lọc trạng thái/thời hạn và phân trang tại DB. Có tổng kết quả; phiên quá hạn không duyệt được. UI mới không còn chỉ tìm trong 100 bản ghi.                                                            |
| Giới hạn truy cập       | Ngoài giới hạn IP chung đã có, thêm đếm IP + tài khoản và hạn mức đăng ký riêng. BE trả thời gian chờ; UI khóa nút/đếm ngược, không tự gửi lại.                                                                                |
| Giao nhận và nhắc lịch  | Đơn đã trả có thông tin nhận, bước gửi/nhận và lịch sử/thông báo. Nhắc trong web trước mở 10 phút/kết thúc 5 phút, có tùy chọn tắt và chống trùng tại DB. Không cần Brevo.                                                     |

### Những phần còn mở rộng

| Ưu tiên | Phần còn thiếu                    | Phạm vi tiếp theo                                                                                                                                      |
| ------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1       | Xác thực email, quên/đổi mật khẩu | Đã có xác thực email bằng Firebase, độc lập với admin xác minh. Đã có quên mật khẩu qua email; đổi mật khẩu trong hồ sơ là phần tiếp theo.             |
| 2       | Vận chuyển tự động và khiếu nại   | Hiện người bán nhập cách giao/mã vận đơn; chưa gọi hãng vận chuyển, tính cước, xử lý tranh chấp hoặc hoàn tiền ngân hàng.                              |
| 2       | Ngôn ngữ đồng bộ                  | Nhiều form nghiệp vụ còn tiếng Việt; cần đưa toàn bộ chuỗi vào từ điển trước khi coi website đa ngôn ngữ hoàn chỉnh.                                   |
| 2       | Đánh giá tải và nhiều instance    | Có cạnh tranh 40 lượt ở tầng nghiệp vụ; cần đo HTTP/WebSocket ở tải lớn hơn. Bộ đếm đăng nhập/upload đang ở bộ nhớ từng instance, chưa dùng kho chung. |

Rút tiền và thanh toán tiền thật là phần mở rộng riêng. Vòng đời hiện tại dùng ví demo/VNPAY Sandbox; đơn mới giữ tiền sau thanh toán và chỉ cộng ví người bán khi người mua xác nhận nhận hàng. Đơn cũ đã cộng tiền không bị thu hồi hoặc cộng lại.

## Rà soát chức năng đấu giá sau nâng cấp realtime — 06/12/2026

Đây là rà soát source đang dùng trên hai nhánh Be/FE và bộ test local, không phải xác nhận mọi dịch vụ bên ngoài đã cấu hình hoặc hoạt động trên Render. Các API công khai được đối chiếu từ bảng routes/index.js; một số hàm MVC cũ còn trong source nhưng không phải luồng trả giá đang được mở.

### Chức năng đã có

| Nhóm                    | Tình trạng và giới hạn                                                                                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tài khoản               | Đăng ký/đăng nhập/đăng xuất, phiên dùng chung giữa tab, băm mật khẩu và token, phân quyền, giới hạn thử đăng nhập. Phiên hết hạn sau 7 ngày; chưa có cấp lại token riêng.                         |
| Xác minh người tham gia | Admin cấp/thu hồi verified; BE kiểm lại trước cọc/bid. verified không phải xác thực email/số điện thoại/giấy tờ. Email có trạng thái riêng do Firebase và BE kiểm.                                |
| Sản phẩm                | Đăng bán, upload Cloudinary khi có cấu hình, ảnh lớn, mô tả/thông số, vị trí, tick chất lượng đã xác minh, tìm kiếm/danh mục/khoảng cách/chất lượng. Chưa có lưu nháp và dọn ảnh upload bị bỏ dở. |
| Phiên                   | Giá khởi điểm, bước giá, cọc, lịch bắt đầu/kết thúc; duyệt/từ chối; sửa và gửi duyệt lại trước khi có cọc/bid và trước khi mở công khai. Hủy hợp lệ có hoàn cọc.                                  |
| Đấu giá                 | Trả tăng thủ công, kết thúc giờ cố định, chống tự trả giá, kiểm cọc/giá/giờ DB, khóa phiên và mã yêu cầu chống trùng. Không cam kết FIFO theo giờ bấm hoặc giờ tới Express.                       |
| Realtime                | Sau commit gửi trực tiếp giá và bid công khai; FE bỏ event cũ/trùng, phát hiện khoảng thiếu, không để HTTP cũ hạ giá; reconnect và API dự phòng. Chưa có adapter nhiều instance/outbox bền vững.  |
| Kết quả/cọc             | Chốt người thắng, hoàn người thua, giữ cọc người thắng, phiên không có bid không sinh đơn mua. Gọi chốt lặp không hoàn tiền hoặc tạo đơn thêm.                                                    |
| Thanh toán thử nghiệm   | Ví demo/VNPAY Sandbox, kiểm chữ ký và số tiền IPN, cộng ví một lần; return của trình duyệt không cộng tiền. Trả đơn dùng cọc cộng phần còn lại; quá hạn xử lý cọc theo quy chế.                   |
| Sau mua                 | Người mua nhập địa chỉ, người bán xác nhận gửi/mã vận đơn, người mua xác nhận nhận; có lịch sử và phân quyền. Chưa tích hợp hãng vận chuyển hoặc tranh chấp.                                      |
| Quản trị/thông báo      | Duyệt sản phẩm, xác minh, tìm/lọc/phân trang, thống kê kết quả/CSV, giao dịch nạp; thông báo trong web và nhắc lịch có chống trùng. Chưa có UI/API khóa tài khoản riêng hoặc hộp xử lý khiếu nại. |

Không coi trả giá tự động, mua ngay hoặc tự gia hạn cuối phiên là tính năng bắt buộc bị thiếu: chúng thay đổi mô hình đấu giá đã công bố. Chỉ thêm khi sửa quy chế, đặc tả và test tương ứng.

### Việc nên làm tiếp, theo thứ tự

1. **Hoàn thiện tài khoản:** email_verified_at đã tách khỏi verified do admin cấp; đã có gửi link, giới hạn gửi lại và kiểm token Firebase. Đã có quên mật khẩu qua email; đổi mật khẩu trong hồ sơ là phần tiếp theo. Token xác thực/khôi phục chỉ lưu băm, có hạn và dùng một lần; đổi/reset mật khẩu cần thu hồi phiên theo chính sách. Không tự nâng quyền tham gia chỉ vì email đã được xác thực.
2. **Rà chặt các đường ghi đồng thời còn lại:** API sản phẩm MVC cũ kiểm điều kiện ở product.service.js/updateSellerProduct rồi gọi product.repository.js/updateProductRecord thành hai bước không chung khóa. Có nguy cơ sản phẩm vừa được kiểm tra xong lại có phiên mới trước lúc ghi; cần gom kiểm tra và ghi dưới cùng khóa sản phẩm, thống nhất với luồng tạo phiên. Đây là phát hiện từ đọc code, chưa có test tái hiện tình huống cạnh tranh đó trong đợt này.
3. **Chốt mốc hạn thanh toán:** order-payment.repository.js/payOrder kiểm clock_timestamp trước khi đợi khóa cọc/ví, chưa kiểm lại ngay lúc trừ ví. Cần thống nhất thời điểm chấp nhận thanh toán và thêm test giữ khóa ví qua hạn. Không nhầm với luồng bid: bid đã có kiểm giờ tại thao tác ghi.
4. **Bảo vệ người mua/bán:** thêm báo cáo sản phẩm, khóa tài khoản có lý do/lịch sử và khiếu nại đơn. Đơn mới đã giữ tiền sau thanh toán và chỉ giải ngân khi người mua nhận hàng. Chưa có luồng tranh chấp, tự hoàn tiền hoặc tự giải ngân khi người mua không xác nhận.
5. **Hoàn thiện vận hành:** báo cáo tải HTTP/WebSocket có p95/thời gian chờ khóa, thử nhiều phiên đồng thời; sao lưu/khôi phục dữ liệu demo, dọn ảnh bỏ dở, kiểm tra worker khi hosting ngủ và cấu hình online. Bộ test hiện có không chứng minh chịu được hàng nghìn người dùng.

Hai mục về cạnh tranh ở trên là việc cần harden/kiểm chứng thêm, chưa được sửa trong lần rà soát này. Không thay đổi chính sách tiền hoặc tích hợp nhà cung cấp xác thực khi chưa chốt cách dùng.

### Thay Brevo bằng cách nào?

| Cách                      | Phù hợp khi nào?                                                           | Điều kiện cần biết                                                                                                                                                                                                                            |
| ------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mailjet qua HTTPS API     | Giữ form đăng ký hiện tại, gửi email xác thực và khôi phục mật khẩu từ BE. | Có gói Free; cần tạo tài khoản, API key/secret và xác nhận người gửi. Gói miễn phí hiện công bố 200 email/ngày, 6.000/tháng, không cần thẻ. Khả năng duyệt tài khoản/gửi thư thực tế vẫn phải thử với tài khoản của dự án.                    |
| Đăng nhập/liên kết Google | Muốn giảm phụ thuộc dịch vụ gửi mail, nhất là người dùng Gmail.            | Cần cấu hình OAuth client và origin; BE kiểm token, chữ ký, audience/issuer/hạn, dùng sub làm định danh. Không tự nối vào tài khoản có sẵn chỉ dựa trên email trùng. Không thay thế cơ chế quên mật khẩu cho tài khoản đăng ký bằng mật khẩu. |
| Resend                    | Có tên miền riêng quản lý được DNS.                                        | Địa chỉ onboarding@resend.dev chỉ gửi thử tới email tài khoản Resend; muốn xác thực email nhiều người cần xác minh tên miền.                                                                                                                  |
| Gmail SMTP                | Chạy local hoặc hosting cho phép SMTP.                                     | Gmail cần cấu hình phù hợp, thường là xác minh hai bước và App Password. Render Free chặn cổng 25/465/587 nên không chọn làm đường gửi cho BE hiện tại.                                                                                       |

Xác thực email chứng minh quyền dùng hộp thư, không chứng minh danh tính hoặc đủ điều kiện tham gia. Đăng nhập Google cũng không tự thay admin xác minh. Nếu Google không là bên quản lý hộp thư đó (email ngoài Gmail/Workspace), cần cân nhắc xác thực quyền sở hữu email riêng như tài liệu của Google nêu.

Nguồn đối chiếu chính thức:

- [Mailjet: gói Free và giới hạn](https://documentation.mailjet.com/hc/en-us/articles/8625025643803-Mailjet-Subscription-Management), [gửi bằng HTTPS API](https://dev.mailjet.com/docs/email-api/send-api-v31/send-basic-email), [xác nhận người gửi](https://dev.mailjet.com/docs/email-api/senders-domains/sender-validation). Người gửi Gmail/Yahoo có thể gặp lỗi chuyển phát vì không cấu hình SPF/DKIM cho tên miền của mình: [lưu ý Mailjet](https://documentation.mailjet.com/hc/en-us/articles/19308800104091-Why-you-should-avoid-free-webmail-as-a-sender-address).
- [Google: kiểm ID token ở BE, email_verified và quyền quản lý email](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token).
- [Render: chặn SMTP trên Free, dùng HTTP API](https://render.com/articles/can-i-send-email-over-smtp-from-render).
- [Resend: giới hạn địa chỉ gửi thử](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain).

### Xác thực email đã triển khai bằng Firebase

Tài khoản mới xác thực email ngay sau đăng ký, trước khi được đăng nhập. Tài khoản cũ chưa xác thực có thể mở Hồ sơ → Tài khoản → Xác thực email, nhập mật khẩu hiện tại rồi bấm gửi. Lần đầu BE kiểm mật khẩu, ứng dụng tạo/đăng nhập tài khoản Firebase email/password và gắn UID với tài khoản nội bộ. Firebase gửi link bằng dịch vụ của họ. Sau khi bấm link, quay lại bấm kiểm tra; BE chỉ ghi email_verified_at khi token được Google ký đúng project, còn hạn, trùng email và UID liên kết, có email_verified=true.

Đăng nhập chính, ví và đấu giá vẫn ở Express/PostgreSQL. Email không tự cấp admin verified. Tài khoản cũ vẫn giữ chính sách đăng nhập; tài khoản mẫu dùng email giả không được đánh dấu đã xác thực email. Tài khoản mới phải xác thực email trước đăng nhập, sau đó chờ admin duyệt để giao dịch. Không thêm Analytics/Firestore. Cấu hình Web public có mặc định project do-an-dau-gia; không cần Service Account/private key. Xem mục Firebase trong [hướng dẫn phát triển](./02-PHAT-TRIEN.md).

Mailjet không dùng ở bản này vì tài khoản thực tế của chủ dự án đang yêu cầu thêm thẻ. Thông tin Free trên trang giá không bảo đảm kích hoạt và gửi được thư. Quên mật khẩu BE đã nối mã reset Firebase; đổi mật khẩu chủ động trong hồ sơ chưa triển khai.

### Chính sách email và quên mật khẩu mới

- Bắt buộc emailVerified khi tạo/sửa/gửi duyệt lại sản phẩm hoặc phiên, gồm cả API MVC cũ, và khi người thắng thanh toán đơn. Kiểm tra tại BE sau xác thực phiên, không tin cờ do FE tự gửi. FE có đường dẫn tới Hồ sơ → Tài khoản.
- Đặt cọc/trả giá cần admin verified. Tài khoản mới đã phải xác thực email ở bước đăng nhập; tài khoản cũ không bị bổ sung điều kiện email riêng cho hai thao tác này. Nạp ví giữ nguyên điều kiện hiện tại. Hủy phiên/hoàn cọc và callback VNPAY không bị chặn để tránh làm mất các giao dịch đã khởi tạo.
- Quên mật khẩu: từ Đăng nhập → Quên mật khẩu → nhập email → nhận link → chọn mật khẩu mới. Firebase kiểm/tiêu thụ mã, BE gắn đúng UID, cập nhật mật khẩu băm và thu hồi mọi phiên cũ. Chứng minh bằng mã reset email hợp lệ cũng xác nhận quyền dùng email, nhưng không cấp admin verified hay đổi số dư ví.
- Email giả không nhận được link. Tài khoản mẫu email giả vẫn có thể đăng nhập/cọc/bid và xem dữ liệu; không được đăng/sửa sản phẩm hoặc trả đơn khi chưa xác thực email thật.
- Cần đổi Action URL của mẫu Password reset trong Firebase thành https://auctionweb-ui.onrender.com/reset-password. Handler cũng xử lý verifyEmail nếu Firebase dùng chung URL cho các mẫu.

## Đăng ký hai bước: email trước, admin sau

Thanh toán đơn thắng đấu giá có thêm bước riêng: gửi link email của đúng đơn → mở thư → xác nhận email → xác nhận số tiền và thanh toán. Email tài khoản đã xác thực không bỏ qua bước này. Vé dùng một lần, tối đa 10 phút; mở link chưa trừ tiền. Firebase gửi link, BE kiểm mã và ghi DB trước khi cho trả ví. Gói Spark chỉ cho 5 email sign-in link/ngày nên phù hợp thử demo ít lượt; xem [cấu hình và sơ đồ luồng](./02-PHAT-TRIEN.md).

Chính sách mới áp dụng cho tài khoản đăng ký mới sau khi triển khai. Tài khoản cũ giữ đăng nhập theo chính sách trước; không tự xác thực email giả hoặc đổi trạng thái admin của tài khoản cũ.

1. Đăng ký tạo tài khoản/ví với email_verification_required=true, verified=false; chỉ trả user/verificationToken/emailVerificationRequired. Không tạo refresh_tokens, không tự đăng nhập.
2. FE gửi thư và hiển thị bước xác thực ngay trong hộp thoại. Người dùng chưa xác thực không có bearer token hoặc quyền API tài khoản. Vé email lưu trong bộ nhớ màn hình, chỉ được gửi/kiểm email, DB chỉ lưu băm và hết hạn sau 30 phút.
3. Sau khi bấm link, chọn kiểm tra lại. BE kiểm token Firebase đúng project/email/UID, ghi email_verified_at, kết thúc các vé email. Không cấp admin verified hoặc tự tạo phiên ở API sync.
4. Bấm Tiếp tục đăng nhập để gọi login. Lúc này BE mới cấp phiên. FE đưa tài khoản chưa được admin duyệt về Hồ sơ → Tài khoản, hiển thị Bước 2: Chờ quản trị viên xác minh.
5. Admin chỉ duyệt tài khoản mới sau khi email đã xác thực. Chưa được duyệt thì không được đăng/sửa sản phẩm, đặt cọc, trả giá hoặc trả đơn. Nạp ví vẫn giữ điều kiện trước. Quản trị viên không có ngoại lệ bỏ qua yêu cầu email cho tài khoản mới.

Đóng/tải lại màn hình thì nhập email/mật khẩu ở Login để cấp vé mới và tiếp tục; chưa có email hợp lệ vẫn không được cấp phiên. API pending/prepare nhận verificationToken/currentPassword; pending/sync thêm idToken. Vé không dùng được tại auth/me hoặc làm bearer token. Các API email cũ có bearer vẫn phục vụ tài khoản cũ đang đăng nhập. Quên mật khẩu bằng mã email hợp lệ cũng chứng minh quyền dùng hộp thư, nhưng vẫn không cấp quyền admin.

Không lưu mật khẩu hoặc vé email trong localStorage. Test BE kiểm không tạo phiên trước email, vé không được dùng như session, vé hết hiệu lực khi xong, admin không duyệt sớm và tài khoản cũ vẫn login được. E2E mô phỏng thư Google, kiểm không có session trước email và sau sync cho tới khi người dùng bấm login, rồi kiểm gate admin và được duyệt.

## Phí sàn của người bán

Phí người bán là **5% giá thắng**, khấu trừ khi người mua xác nhận đã nhận hàng và hệ thống giải ngân. Người mua vẫn trả đúng giá thắng, tiền cọc được khấu trừ; không trả thêm phí này. Ví dụ giá thắng 500.000₫ → phí 25.000₫ → ví người bán nhận 475.000₫. Phí làm tròn đến 1₫, phần 0,5 trở lên làm tròn lên. Đơn thua/hủy/quá hạn không thu phí thành công.

Các đơn chưa giải ngân khi nâng cấp dùng mức 5%; đơn đã giải ngân giữ nguyên mức 0% cũ, không truy thu. Phiên bản này chưa hỗ trợ người bán tự sửa tỷ lệ. UI hiển thị giá bán, phí và tiền thực nhận trước giao dịch; admin xem riêng phí đã thu, không gộp với tổng người mua thanh toán.
