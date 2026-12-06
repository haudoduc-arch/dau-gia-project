# Hướng dẫn chạy và phát triển

Tài liệu dành cho người mới nhận source. Đọc [tổng quan và bảng công nghệ](./01-TONG-QUAN.md) để hiểu các chức năng trước khi sửa code.

Nếu máy chưa cài PostgreSQL hoặc chưa chạy dự án lần nào, bắt đầu từ [05 — Cài đặt máy mới](./05-CAI-DAT-MAY-MOI.md). Có lựa chọn chạy cả BE và DB bằng Docker; hướng dẫn dưới đây tập trung vào phát triển bằng Node.js.

## 1. Source và môi trường

Cả hai bản source dùng repo `https://github.com/haudoduc-arch/dau-gia-project.git`, nhưng làm việc trên hai nhánh riêng:

| Phần | Nhánh | Thư mục đang dùng trên máy                |
| ---- | ----- | ----------------------------------------- |
| BE   | `Be`  | `D:/Source/do-an/BE/auctionweb123/server` |
| FE   | `FE`  | `D:/Source/do-an/FE/auctionweb123/client` |

Nhánh `Be` giữ cấu trúc Express MVC hiện có. Thư mục client còn trong bản BE là giao diện cũ; sửa giao diện ở bản FE nêu trên. Dự án hiện dùng Express, không dùng Next.js.

Chuẩn bị Node.js 24, npm, Docker Desktop để chạy PostgreSQL 17 local và Chrome để chạy kiểm thử giao diện. Trên PowerShell dùng `npm.cmd` nếu máy chặn `npm.ps1`. Phiên bản thư viện cụ thể được khóa trong package-lock.json của từng phần.

## 2. Chạy local lần đầu

Tại `BE/auctionweb123`, chạy DB:

```powershell
docker compose up -d db
cd server
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd ci
npm.cmd run db:migrate:deploy
npm.cmd run db:seed
npm.cmd run dev
```

Giữ nguyên .env đã có; kiểm tra DATABASE_URL trỏ đến DB local đúng của bạn. PostgreSQL trong Docker mở cổng 55432; API mặc định cổng 5000. Mở `http://localhost:5000/api/health` để kiểm tra API.

Tại terminal khác trong `FE/auctionweb123/client`:

```powershell
npm.cmd ci
npm.cmd run dev
```

Mở `http://127.0.0.1:5173`. FE mặc định gọi `http://localhost:5000`; có thể đổi bằng VITE_API_URL trong .env của FE rồi khởi động lại Vite. Dùng nhất quán một địa chỉ FE để các tab chia sẻ phiên đăng nhập.

## 3. Cấu hình theo chức năng

Chỉ điền giá trị bí mật vào .env local hoặc Environment trên Render. File .env.example là danh sách mẫu, không phải cấu hình deploy. Biến bắt đầu bằng VITE_ được đóng gói vào FE nên không chứa khóa bí mật.

| Biến BE                                                          | Tác dụng                                                                                                 |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| PORT                                                             | Cổng API, mặc định 5000; Render cấp cổng khi chạy dịch vụ.                                               |
| DATABASE_URL                                                     | Chuỗi kết nối PostgreSQL. Trên Render dùng DB của môi trường deploy; localhost:55432 chỉ dành cho local. |
| CORS_ORIGINS                                                     | Các địa chỉ FE được phép gọi API, phân cách bằng dấu phẩy.                                               |
| FRONTEND_URL                                                     | Địa chỉ FE để quay về sau thanh toán Sandbox.                                                            |
| SEED_PASSWORD                                                    | Mật khẩu khi tạo mới tài khoản mẫu; đổi biến này không đổi mật khẩu tài khoản đã tồn tại.                |
| ENABLE_DEMO_TOPUP                                                | true cho phép nạp tiền giả phục vụ demo.                                                                 |
| ALLOW_REMOTE_DEMO_SEED                                           | Chỉ bật khi chủ động muốn script khởi động thêm dữ liệu demo trên Render; bản dùng DB hiện có để false.  |
| VNPAY_TMN_CODE, VNPAY_HASH_SECRET                                | Mã merchant Sandbox và khóa ký do VNPAY cấp.                                                             |
| VNPAY_RETURN_URL                                                 | API nhận trình duyệt quay về từ VNPAY.                                                                   |
| CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET | Cấu hình kho ảnh; cả ba được đọc ở BE.                                                                   |
| GEOAPIFY_API_KEY                                                 | Khi có giá trị, tìm địa điểm và tra địa chỉ GPS dùng Geoapify.                                           |
| GEOCODING_SEARCH_URL, GEOCODING_REVERSE_URL                      | Endpoint tương thích Nominatim khi không đặt key Geoapify.                                               |

FE dùng VITE_API_URL là địa chỉ gốc BE, không thêm /api. VITE_API_TIMEOUT_MS cấu hình thời gian chờ, bản Render dùng 75000 ms. Đổi biến VITE_ cần build lại FE.

### Upload ảnh và tick duyệt

Form đăng bán chỉ nhận ảnh từ máy, đã bỏ ô nhập link ảnh. Mỗi sản phẩm tối đa 8 ảnh JPG/PNG/WebP, mỗi ảnh tối đa 5 MB. FE tải lần lượt qua POST /api/uploads/images; Multer đọc một file trong bộ nhớ, BE kiểm tra dung lượng, MIME và dấu hiệu định dạng trong nội dung rồi ký yêu cầu lên Cloudinary. DB lưu URL ảnh trả về để dùng khi tạo sản phẩm.

Giới hạn tại mỗi instance: 30 lượt upload/người/10 phút và tối đa 3 lượt đang xử lý. Đây là giới hạn bộ nhớ của tiến trình, chưa phải bộ đếm dùng chung nhiều máy chủ. Thiếu cấu hình Cloudinary thì nút upload không sẵn sàng. Bỏ ảnh khỏi form không tự xóa file trên Cloudinary; ảnh chưa dùng cần được dọn trong kho ảnh. Hạn mức tài khoản xem tại trang quản lý Cloudinary.

Tick xanh nằm trên ảnh của sản phẩm đã duyệt, có nhãn hỗ trợ trình đọc màn hình. Nó xác nhận đã duyệt đăng bán, không chứng nhận chất lượng hàng.

### Địa điểm, GPS và lọc khoảng cách

Người bán chọn địa điểm giao nhận khi đăng sản phẩm. Người mua nhập tên, bấm tìm rồi chọn kết quả, hoặc bấm dùng vị trí hiện tại và cho phép trình duyệt truy cập GPS. Khối lọc luôn hiện ở trang khám phá; chọn bán kính 0,1–500 km rồi áp dụng, có thể kết hợp từ khóa/danh mục và sắp xếp gần nhất.

BE gọi Geoapify khi có key, còn không dùng Nominatim. Hai loại tra cứu dùng chung hàng đợi cách nhau ít nhất 1,1 giây và cache kết quả một giờ trong tiến trình. Không có autocomplete hoặc geocode hàng loạt. FE ghi nguồn OpenStreetMap và Geoapify theo kết quả; giữ attribution khi sửa giao diện.

Reverse geocoding nghĩa là đổi tọa độ sang tên địa chỉ. BE gửi tọa độ làm tròn ba chữ số thập phân để tra tên khu vực, nhưng trả lại tọa độ GPS gốc để tính khoảng cách. Nếu tra tên lỗi, FE vẫn giữ GPS và báo có thể lọc tiếp; kết quả đến muộn không được ghi đè lựa chọn mới. API key chỉ ở BE; log lỗi chỉ ghi provider/status.

Khoảng cách là đường thẳng tính bằng công thức khoảng cách trên mặt cầu trong PostgreSQL; lọc trước khi đếm và phân trang, chưa dùng PostGIS hoặc API chỉ đường. Sản phẩm thiếu tọa độ bị loại khi bật bán kính. GPS tìm kiếm của người mua không được ghi vào DB sản phẩm/tài khoản. Địa điểm giao nhận của người bán là thông tin công khai. Các sản phẩm mẫu ghi rõ vị trí minh họa.

### Nạp tiền VNPAY Sandbox

Ví và tiền Sandbox phục vụ chạy thử. Điền merchant và khóa BE, khởi động lại API; nếu chưa có cấu hình, dùng nạp demo khi được bật. Các địa chỉ của bản deploy hiện tại:

| Loại                      | URL                                                           |
| ------------------------- | ------------------------------------------------------------- |
| FE                        | https://auctionweb-ui.onrender.com                            |
| BE                        | https://auctionweb-api.onrender.com                           |
| Return URL                | https://auctionweb-api.onrender.com/api/payments/vnpay/return |
| IPN URL đăng ký với VNPAY | https://auctionweb-api.onrender.com/api/payments/vnpay/ipn    |

Return URL nhận trình duyệt quay về; IPN là thông báo giữa máy chủ VNPAY và BE. Không có biến IPN riêng ở FE. FRONTEND_URL phải trùng địa chỉ FE người dùng đang đăng nhập.

Yêu cầu nạp từ 5.000 đến 100.000.000 VND, có hạn mở cổng 15 phút. Chỉ IPN có chữ ký, merchant và số tiền hợp lệ mới được ghi tăng ví trong giao dịch DB. Gửi lại IPN không cộng lặp. Kết quả trên URL trình duyệt chỉ dùng mở màn hình theo dõi; FE đọc trạng thái từ API. Nếu IPN hợp lệ đến muộn sau khi yêu cầu chuyển hết hạn, BE vẫn đối chiếu và ghi nhận thành công một lần. Xem [tài liệu VNPAY](https://sandbox.vnpayment.vn/apis/docs/faqs/) khi kiểm tra với cổng.

### Phiên đăng nhập và số tiền

BE cấp token ngẫu nhiên, lưu bản băm SHA-256 trong refresh_tokens, hạn 7 ngày; không dùng JWT. Mỗi API cần tài khoản gửi Authorization: Bearer và được kiểm tra quyền tại BE.

FE lưu phiên bằng localStorage khóa auction-session; tab mới đọc phiên rồi gọi auth/me xác minh. Sự kiện storage đồng bộ đăng nhập/đăng xuất giữa các tab cùng origin. Dữ liệu sessionStorage bản cũ được chuyển một lần; dấu mốc chuyển đổi ngăn tab cũ khôi phục phiên đã logout. Phản hồi 401 đến muộn của token cũ không được xóa phiên mới. Nếu localStorage bị chặn, FE dự phòng phiên theo tab.

Đổi domain, cổng, trình duyệt hoặc hồ sơ trình duyệt cần đăng nhập lại. Dùng cùng DB vẫn giữ tài khoản và ví, nhưng không chuyển phiên trình duyệt sang domain mới.

MoneyInput hiển thị 1.000.000 nhưng trả chuỗi thô 1000000 cho state/API. Tiền không gửi kèm dấu phân cách hoặc ký hiệu đ; min/max được kiểm tra cả FE và BE. Noto Sans Variable dùng cho nội dung/form và Noto Serif cho tiêu đề; font được đóng gói với FE, có bộ ký tự tiếng Việt.

## 4. Tài khoản và dữ liệu mẫu

Tài khoản cơ bản: admin@auction.local, seller@auction.local, buyer@auction.local và buyer2@auction.local. Mật khẩu lấy từ SEED_PASSWORD khi tạo mới. DB local và DB deploy độc lập nên có thể không cùng tài khoản/mật khẩu.

Đổi riêng biến môi trường không đổi mật khẩu trong DB. Tuy nhiên, chạy lại **db:seed** sẽ đặt lại mật khẩu và xác minh của bốn email cơ bản; **db:seed:demo** không đổi mật khẩu tài khoản đã có. Bộ Docker local chỉ tự seed khi users còn trống, không seed lại khi restart DB có dữ liệu.

Trong server có thể chạy:

```powershell
npm.cmd run db:seed:demo
```

Một đợt mẫu gồm 48 sản phẩm/phiên, 96 ảnh, 234 lượt trả giá và 12 đơn. Trạng thái thay đổi theo thời gian, không phải lúc nào cũng có cùng số phiên đang mở. Chạy lại cùng đợt showcase-v1 không nhân đôi; dùng `-- --batch=dot-2` nếu chủ động tạo đợt mới. Người mua mẫu đã xác minh được cấp tiền demo một lần, không reset số dư khi chạy lại. Người dùng mở rộng có email demo.seller.1 đến demo.seller.6 và demo.buyer.1 đến demo.buyer.6 tại auction.local; buyer.6 dùng thử luồng chưa xác minh.

Script mặc định chỉ cho DB local; trên Render phải bật rõ ALLOW_REMOTE_DEMO_SEED và chạy trong môi trường Render. Không bật seed tự động khi chỉ muốn đổi URL mà giữ DB hiện tại.

## 5. Đọc và mở rộng cấu trúc code

BE giữ các tầng: routes khai báo URL/quyền → controllers nhận request/trả response → services điều phối → repositories truy vấn DB. domain chứa quy tắc giá/giờ, validators kiểm tra đầu vào, realtime phát sự kiện và workers chốt phiên/đơn quá hạn.

FE tổ chức theo trang trong pages: home, product-detail, create-auction, dashboard, auth. Mỗi trang gom api.js, duck.js, hooks và components của riêng trang. Duck chứa action/reducer/selector, hook dùng useReducer và điều phối API; không có Redux. Component chỉ dùng ở một trang đặt trong components của trang đó. Component dùng chung đặt ở components/ui; chức năng dùng qua nhiều trang như địa điểm và thông báo đặt trong features.

| Muốn tìm phần nào?             | Điểm bắt đầu đọc                                                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Quyền truy cập API             | BE src/routes/index.js, routes/express-router.js                                                                               |
| Giá đồng thời, gửi lại yêu cầu | BE repositories/realtime-bid.repository.js, auction/locking.js, domain/auction-rules.js                                        |
| Giữ/hoàn cọc, chốt phiên       | BE repositories/deposit.repository.js, auction-settlement.repository.js                                                        |
| Thanh toán đơn/quá hạn         | BE repositories/order-payment.repository.js, auction-lifecycle.repository.js                                                   |
| Nạp online và chữ ký           | BE services/topup.service.js, repositories/topup.repository.js, payments/vnpay.js                                              |
| Upload ảnh                     | BE controllers/discovery.controller.js, services/image-upload.service.js; FE pages/create-auction/components/ImageUploader.jsx |
| Tìm địa điểm và tên GPS        | BE services/location.service.js; FE features/location/hooks/useLocationSearch.js                                               |
| Lọc khoảng cách                | BE repositories/catalog.repository.js; FE pages/home và features/location                                                      |
| Phiên nhiều tab                | FE shared/auth/session.js, app/hooks/useApplication.js, shared/api/client.js                                                   |
| Nhập/hiển thị VND              | FE components/ui/MoneyInput.jsx, shared/lib/format.js                                                                          |

Khi trả giá đồng thời, DB khóa dòng phiên và kiểm tra lại giá/giờ trước khi ghi. Thứ tự được máy chủ ghi nhận quyết định, không phải giờ bấm ở điện thoại. Socket.IO gửi giá/bid mới sau khi transaction thành công, FE áp dụng trực tiếp khi bidVersion liên tiếp; FE đọc lại dữ liệu khi kết nối lại. Giữ kiểm tra phụ thuộc số dư/giá ở trong giao dịch DB khi thêm tính năng.

**Bắt buộc hiểu trước khi sửa luồng trả giá:** [06 — Đấu giá realtime và xử lý đồng thời](./06-DAU-GIA-REALTIME-VA-DONG-THOI.md). Tài liệu giải thích thứ tự khóa/kiểm tra/commit, requestKey, clock_timestamp, snapshot, reconnect, các bài test và giới hạn khi chạy nhiều instance.

Comment đầu file nói rõ trách nhiệm; comment trước hàm lớn giải thích luồng và điều kiện quan trọng. Tránh viết lại logic nghiệp vụ ở component hoặc sao chép các module tương thích import cũ trong lib.

## 6. Deploy và các lỗi đã gặp

render-public.yaml ở gốc nhánh Be mô tả API và Static Site với tên trung tính, dùng DB hiện có, không tạo DB mới. render.yaml là cấu hình Blueprint cũ có cả DB; không dùng lẫn hai file khi chỉ chuyển tên dịch vụ. Có thể deploy từ hai nhánh Be/FE mà chưa merge.

| Dịch vụ               | Root Directory | Build Command                         | Start / Publish               |
| --------------------- | -------------- | ------------------------------------- | ----------------------------- |
| API, nhánh Be         | server         | npm ci --include=dev && npm run check | node scripts/start-render.mjs |
| Static Site, nhánh FE | client         | npm ci && npm run build               | dist                          |

API chạy migration trước khi nhận request. API dùng DATABASE_URL của PostgreSQL deploy và cấu hình CORS_ORIGINS/FRONTEND_URL theo FE thực tế. FE dùng VITE_API_URL trỏ đến API. Nếu tạo API mới, sao chép các biến tích hợp cần dùng từ Environment cũ; không đổi DB chỉ để đổi tên website.

**Static Site tạo thủ công phải có Redirects/Rewrites:** Source `/*`, Destination `/index.html`, Action **Rewrite**. File Blueprint có khai báo này, nhưng push code không tự thêm quy tắc vào dịch vụ tạo thủ công. Thiếu rewrite sẽ vào trực tiếp /profile?tab=wallet hoặc quay về từ VNPAY bị Not Found dù bấm từ trang chủ vẫn mở được.

- P1001 kèm localhost:55432: DATABASE_URL trên hosting đang trỏ DB local; thay bằng chuỗi kết nối DB Render của dự án.
- Empty build command / dist does not exist: kiểm tra đúng nhánh FE, Root client, Build npm ci && npm run build, Publish dist.
- Trang gốc hiện Auction API: đang mở URL BE; dùng URL của Static Site FE.
- GPS lấy được nhưng chưa có tên: kiểm tra GEOAPIFY_API_KEY ở BE và log [Geocoding] provider/status, không ghi key vào log. GPS vẫn dùng được để lọc.
- Nạp báo thành công nhưng ví chưa tăng: xem trạng thái yêu cầu ở BE và IPN; không cộng ví từ tham số response=00.

Gói hosting miễn phí có hạn mức, có thể ngủ khi ít truy cập; worker chốt phiên cũng dừng lúc tiến trình ngủ. Khi thức dậy worker xử lý tiếp, còn API trả giá luôn kiểm tra hạn tại DB. Xem điều kiện hiện hành trong tài khoản Render trước buổi demo, mở website trước và kiểm tra /api/health. Không xem file cấu hình hoặc push thành công là bằng chứng deploy đã Live.

## 7. Format, kiểm tra và đồng bộ docs

Trong server:

```powershell
npm.cmd run format
npm.cmd run format:check
npm.cmd run check
npm.cmd test
```

Trong client:

```powershell
npm.cmd run format
npm.cmd run format:check
npm.cmd run lint
npm.cmd run build
npm.cmd run test:e2e
```

Bộ test hiện có 33 test BE và 16 kịch bản giao diện: cạnh tranh trả giá, thời gian kết thúc, hoàn cọc, thanh toán, quản trị, upload, vị trí, nhập số tiền và phiên nhiều tab. Có kiểm tra nút quản trị/khối giá trên mobile, tablet, desktop và payload/bước giá khi nhập VND đã định dạng. BE cần DB local; test trình duyệt cần BE/DB và Chrome, có thể đặt PLAYWRIGHT_CHROME. Không chạy test với DB thật; các kịch bản tạo và dọn dữ liệu kiểm thử.

Docs gốc ở BE/auctionweb123/Docs. Khi thay API, cập nhật scripts/docs/api-descriptions.mjs và chạy docs:api. Khi đổi schema, bổ sung giải thích vào scripts/docs/table-descriptions.mjs, áp dụng migration rồi chạy db:report; lệnh đọc cấu trúc DB để tạo lại Markdown, Word và ảnh ERD. Sau đó đồng bộ sang FE:

```powershell
npm.cmd run docs:api
npm.cmd run docs:sync
```

Bộ tài liệu giữ gọn: [tổng quan](./01-TONG-QUAN.md), file hướng dẫn này, [API](./03-API.md), [ERD và chi tiết bảng](./04-CO-SO-DU-LIEU.md). Bản Word chứa sơ đồ và bảng/field, không chứa SQL. Đổi thư mục đích docs bằng FE_DOCUMENTATION_DIR nếu máy người nhận có đường dẫn khác. Tài liệu trong _archive chỉ phục vụ đối chiếu lịch sử.

## 8. Sửa phiên, quản trị, giới hạn truy cập và giao nhận

Migration 20261206000000_delivery_and_reminders thêm tùy chọn nhắc cho users, các trường giao nhận trong orders, bảng order_delivery_events và khóa chống nhắc trùng trong notifications. Chạy db:migrate:deploy trước khi khởi động BE; không reset/seed lại DB hiện có. Trên Render, start-render.mjs tự chạy migration: deploy BE thành công trước, sau đó deploy FE. Không có API key mới cho bốn phần này.

Khi sửa/gửi duyệt lại, nội dung tạm ẩn cả trong danh sách đã lưu và API sản phẩm công khai, hiện lại sau khi được duyệt. Nếu một sản phẩm đã dùng cho phiên khác thì cần đăng sản phẩm mới, tránh sửa nội dung của lịch sử đấu giá.

Người bán mở Phiên của tôi → Sửa & gửi duyệt lại. Form nạp đầy đủ dữ liệu/ảnh, giữ mã phiên/sản phẩm và luôn cần duyệt lại. Phiên chưa công khai có thể đặt lại lịch quá hạn. Phiên đã mở công khai, có bất kỳ cọc/bid, kết thúc/hủy bị chặn sau khóa DB. Đọc listing-update.repository.js, PATCH auctions/:id/listing và useCreateAuction. Không nối form đầy đủ vào API PATCH phiên cũ chỉ sửa một phần điều kiện.

Quản trị dùng useAdminList với Duck của dashboard; AdminAuctionList, AdminUserList và AdminListFilters thuộc components của trang. FE gửi page/limit/search để lọc/đếm/phân trang toàn DB, mặc định 20 hàng/trang. API không query giữ mảng cũ cho client tương thích; không dùng dạng cũ cho bộ lọc mới.

Đơn vẫn có thanh toán PAID, tiến độ giao nhận riêng: AWAITING_DETAILS → READY → SHIPPED → DELIVERED. Người mua điền tên/điện thoại/địa chỉ; người bán nhập cách giao/mã vận đơn tùy chọn; người mua xác nhận nhận. Chi tiết giao nhận có lịch sử và nút Làm mới giao nhận. Chỉ các bên của đơn và admin được đọc địa chỉ; admin không thay các bên xác nhận. Không gọi API hãng vận chuyển hoặc chuyển thêm tiền.

Worker nhắc trong web cho người đã lưu/giữ cọc trước mở 10 phút hoặc kết thúc 5 phút. Loại người bán, tài khoản ngừng hoạt động và người tắt nhắc. Đổi tùy chọn ở Tài khoản rồi Lưu thông tin. Khóa DB chống trùng qua restart/nhiều worker; đổi lịch hợp lệ có lịch nhắc mới. Hosting ngủ thì worker dừng, chỉ nhắc lịch còn trong cửa sổ hợp lệ khi thức dậy. Chưa gửi SMS/email, không cần API Brevo.

Giới hạn trong auth-attempt-limits.js, cửa sổ 15 phút: 5 lượt sai/IP + email, 30 lượt sai/email qua nhiều IP, 100 lượt đăng nhập/IP; đăng ký tối đa 10 lượt/IP và 3 lượt/email. Đặt trước lượt đang xử lý để chặn gửi song song, chuẩn hóa chữ hoa/thường và dấu / cuối route. Email chuẩn hóa/băm cho khóa đếm, không log mật khẩu/email. Đăng nhập đúng không tăng bộ đếm sai. Giới hạn chung cũ 30 thao tác auth/phút và 300 thao tác ghi/phút vẫn áp dụng, có thể chặn sớm hơn.

BE trả 429 và Retry-After; FE khóa nút và đếm ngược. Bộ đếm ở bộ nhớ từng instance, hết khi restart; nhiều instance cần kho chung. Khi RENDER=true, Express tin một hop reverse proxy để đọc IP khách; local không tin X-Forwarded-For. Đổi hosting cần kiểm tra proxy theo [tài liệu Express](https://expressjs.com/en/guide/behind-proxies/), không bật trust proxy=true cho mọi nguồn.
