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

### Upload ảnh và xác minh chất lượng

Form đăng bán chỉ nhận ảnh từ máy, đã bỏ ô nhập link ảnh. Mỗi sản phẩm tối đa 8 ảnh JPG/PNG/WebP, mỗi ảnh tối đa 5 MB. FE tải lần lượt qua POST /api/uploads/images; Multer đọc một file trong bộ nhớ, BE kiểm tra dung lượng, MIME và dấu hiệu định dạng trong nội dung rồi ký yêu cầu lên Cloudinary. DB lưu URL ảnh trả về để dùng khi tạo sản phẩm.

Giới hạn tại mỗi instance: 30 lượt upload/người/10 phút và tối đa 3 lượt đang xử lý. Đây là giới hạn bộ nhớ của tiến trình, chưa phải bộ đếm dùng chung nhiều máy chủ. Thiếu cấu hình Cloudinary thì nút upload không sẵn sàng. Bỏ ảnh khỏi form không tự xóa file trên Cloudinary; ảnh chưa dùng cần được dọn trong kho ảnh. Hạn mức tài khoản xem tại trang quản lý Cloudinary.

Người bán có ô **Sản phẩm chất lượng — yêu cầu admin xác minh**. qualityRequested chỉ là yêu cầu, không tự cấp tick xanh. Admin duyệt đăng bán như trước, sau đó dùng nút riêng **Xác minh sản phẩm chất lượng**, chọn kết quả và ghi chú kiểm tra. Chỉ quality_verified=true mới hiện biểu tượng tick xanh trên ảnh, có nhãn cho trình đọc màn hình. Đây là kết quả kiểm tra nội bộ của admin, không thay chứng thư chuyên ngành.

POST /api/admin/auctions/:auctionId/quality nhận {verified, reason}; chỉ admin được gọi và sản phẩm phải được yêu cầu kiểm tra, phiên đã duyệt và chưa hủy. Lưu người kiểm tra, thời điểm, kết quả và ghi chú; gửi thông báo người bán sau khi transaction thành công. Có thể thu hồi chất lượng mà vẫn giữ duyệt đăng bán. Sửa nội dung sản phẩm xóa kết quả kiểm tra cũ và yêu cầu duyệt lại; người bán không tự gửi qualityVerified=true để lấy tick.

Trang khám phá có ô **Chỉ sản phẩm chất lượng đã xác minh**, kết hợp từ khóa, danh mục, trạng thái và vị trí. GET /api/auctions?qualityOnly=true lọc tại DB trước phân trang; false hoặc thiếu tham số giữ danh sách thông thường. GET /api/products cũng nhận qualityOnly với giá trị true/false để tương thích MVC. Sản phẩm cũ mặc định chưa yêu cầu/chưa xác minh chất lượng, kể cả đã được duyệt đăng bán. Migration chỉ thêm 5 trường vào products, không tự cấp tick cho dữ liệu cũ.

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

Bộ test hiện có 53 test BE, 6 unit test FE và 24 kịch bản giao diện: cạnh tranh trả giá, thời gian kết thúc, hoàn cọc, thanh toán, quản trị, upload, vị trí, nhập số tiền và phiên nhiều tab. Có kiểm tra nút quản trị/khối giá trên mobile, tablet, desktop và payload/bước giá khi nhập VND đã định dạng. BE cần DB local; test trình duyệt cần BE/DB và Chrome, có thể đặt PLAYWRIGHT_CHROME. Không chạy test với DB thật; các kịch bản tạo và dọn dữ liệu kiểm thử.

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

Đơn vẫn có thanh toán PAID, tiến độ giao nhận riêng: AWAITING_DETAILS → READY → SHIPPED → DELIVERED. Người mua điền tên/điện thoại/địa chỉ; người bán nhập cách giao/mã vận đơn tùy chọn; người mua xác nhận nhận. Chi tiết giao nhận có lịch sử và nút Làm mới giao nhận. Chỉ các bên của đơn và admin được đọc địa chỉ; admin không thay các bên xác nhận. Không gọi API hãng vận chuyển. RECEIVE của người mua giải ngân đúng một lần cho đơn HELD; đơn cũ RELEASED không cộng lại.

Worker nhắc trong web cho người đã lưu/giữ cọc trước mở 10 phút hoặc kết thúc 5 phút. Loại người bán, tài khoản ngừng hoạt động và người tắt nhắc. Đổi tùy chọn ở Tài khoản rồi Lưu thông tin. Khóa DB chống trùng qua restart/nhiều worker; đổi lịch hợp lệ có lịch nhắc mới. Hosting ngủ thì worker dừng, chỉ nhắc lịch còn trong cửa sổ hợp lệ khi thức dậy. Chưa gửi SMS/email, không cần API Brevo.

Giới hạn trong auth-attempt-limits.js, cửa sổ 15 phút: 5 lượt sai/IP + email, 30 lượt sai/email qua nhiều IP, 100 lượt đăng nhập/IP; đăng ký tối đa 10 lượt/IP và 3 lượt/email. Đặt trước lượt đang xử lý để chặn gửi song song, chuẩn hóa chữ hoa/thường và dấu / cuối route. Email chuẩn hóa/băm cho khóa đếm, không log mật khẩu/email. Đăng nhập đúng không tăng bộ đếm sai. Giới hạn chung cũ 30 thao tác auth/phút và 300 thao tác ghi/phút vẫn áp dụng, có thể chặn sớm hơn.

BE trả 429 và Retry-After; FE khóa nút và đếm ngược. Bộ đếm ở bộ nhớ từng instance, hết khi restart; nhiều instance cần kho chung. Khi RENDER=true, Express tin một hop reverse proxy để đọc IP khách; local không tin X-Forwarded-For. Đổi hosting cần kiểm tra proxy theo [tài liệu Express](https://expressjs.com/en/guide/behind-proxies/), không bật trust proxy=true cho mọi nguồn.

## Xác thực email bằng Firebase Authentication

### Xác nhận email cho từng lần thanh toán đơn

Đã xác thực email tài khoản vẫn chưa đủ để trả đơn. Người mua cần mở link mới của đúng đơn, bấm **Xác nhận email của đơn này**, sau đó kiểm số tiền và bấm **Xác nhận thanh toán**. Mở link hoặc tải trang không tự trừ ví. Áp dụng bắt buộc cho mọi đơn chờ thanh toán, kể cả tài khoản mẫu/admin; nạp ví/cọc/bid giữ điều kiện trước.

1. Bật Email/Password và **Email link (passwordless sign-in)** trong Firebase → Authentication → Sign-in method. Đăng nhập chính của web vẫn dùng phiên BE; email link chỉ phục vụ bước chứng minh quyền dùng hộp thư khi thanh toán.
2. Authorized domains phải có auctionweb-ui.onrender.com và host local dùng thử. FRONTEND_URL ở BE là URL FE chính xác. Không dùng domain cũ khi đã đổi tên.
3. Email template **Email link sign-in** dùng action handler chung `https://auctionweb-ui.onrender.com/reset-password` nếu đang dùng URL tùy chỉnh. Trang này phân biệt mode=signIn để mở màn hình thanh toán, mode=resetPassword/verifyEmail vẫn xử lý như trước. Nếu dùng handler mặc định Firebase, continueUrl phải chuyển về `/payment-confirmation` cùng thông tin link. Kiểm tra một email thật sau deploy để xác nhận cấu hình Console.
4. BE dùng HTTPS REST sendOobCode với EMAIL_SIGNIN/canHandleCodeInApp=true. Không cần Gmail OAuth, SMTP hay Service Account. FIREBASE_PROJECT_ID/FIREBASE_API_KEY phải cùng project hiện có; giữ cấu hình Firebase FE trước đây. Google chịu trách nhiệm gửi thư.
5. Firebase Spark hiện giới hạn **5 email sign-in link/ngày**; xác thực địa chỉ tài khoản có hạn mức khác. Không gửi lặp để thử tải. Test tự động mô phỏng Google; chỉ gửi thử thật khi đã cấu hình Console. Nguồn: [Email link Web](https://firebase.google.com/docs/auth/web/email-link-auth), [giới hạn Firebase](https://firebase.google.com/docs/auth/limits), [sendOobCode](https://cloud.google.com/identity-platform/docs/reference/rest/v1/accounts/sendOobCode).

BE tạo token 32 byte, DB chỉ lưu SHA-256 tại order_payment_confirmations. Token thô chỉ đưa vào continueUrl trong thư; API gửi chỉ trả email/thời hạn, tuyệt đối không trả token hoặc URL bí mật cho trình duyệt đang yêu cầu gửi. Vé gắn user/order/email/amount, hết hạn sau tối đa 10 phút hoặc sớm hơn nếu đơn tới hạn. Gửi lại thu hồi vé cũ. Khóa user trong DB giữ giới hạn 60 giây giữa các lần gửi và tối đa 5 yêu cầu/15 phút; lượt gửi lỗi vẫn tính để tránh spam.

Khi nhận link, FE yêu cầu phiên BE của đúng người mua. Đăng nhập nhầm người/đổi đơn/sửa token/số tiền thay đổi đều bị chặn. Thông tin token được gửi trong body, không trong query API. BE gọi signInWithEmailLink để Google tiêu thụ oobCode, sau đó tự kiểm chữ ký ID token Google và UID phải trùng auth_identities; không nhận token Firebase cũ do FE gửi để mở quyền trả đơn. verified_at chỉ ghi cho vé này, chưa chuyển tiền hoặc tạo phiên BE.

POST pay bắt buộc token vé đã xác nhận. Khóa đơn, kiểm lại người mua/email/admin/hạn, khóa ví theo UUID, kiểm lại hạn sau chờ khóa rồi trừ tiền và ghi consumed_at trong cùng transaction. Gọi lại đơn PAID không trừ thêm. Nếu thiếu tiền, vé chưa bị tiêu thụ nên có thể nạp demo rồi thử lại khi vé còn hạn. Đổi mật khẩu thu hồi mọi vé thanh toán đang mở. Firebase và PostgreSQL không có transaction chung: nếu Google tiêu thụ mã nhưng BE chưa ghi được xác nhận, cần gửi link mới; không tự suy đoán đã xác nhận. FE xóa tham số nhạy cảm khỏi URL sau thành công, không lưu mã/vé vào localStorage. Chỉ trạng thái xác nhận đã lưu DB mới giúp tiếp tục sau reload.

```mermaid
sequenceDiagram
  participant U as Người mua
  participant FE as Giao diện
  participant BE as Express API
  participant DB as PostgreSQL
  participant F as Firebase
  U->>FE: Gửi email thanh toán
  FE->>BE: POST order/payment-email
  BE->>DB: Vé băm + người mua/đơn/số tiền
  BE->>F: EMAIL_SIGNIN, continueUrl có vé bí mật
  F-->>U: Link trong email
  U->>FE: Mở link, xem số tiền
  Note over FE,DB: Chưa trừ ví
  U->>FE: Xác nhận email
  FE->>BE: Vé + oobCode
  BE->>F: Tiêu thụ mã và kiểm token/UID
  BE->>DB: Ghi verified_at cho vé
  U->>FE: Xác nhận thanh toán
  FE->>BE: POST pay + vé
  BE->>DB: Khóa đơn/ví, kiểm vé, trừ tiền, tiêu thụ vé
  DB-->>FE: Thành công sau COMMIT
```

### Đăng ký lại email đã từng bị xóa khỏi DB

PostgreSQL lưu tài khoản ứng dụng; Firebase Authentication lưu tài khoản dùng để gửi/xác thực email. Xóa user và các liên kết trong PostgreSQL không tự xóa user trên Firebase. Đây không phải phiên đăng nhập BE còn sót lại. Nếu đăng ký lại cùng email bằng mật khẩu khác, đăng nhập Firebase có thể thất bại trước khi gửi thư.

Người dùng chọn **Quên mật khẩu / Khôi phục xác thực email**, nhập email, mở liên kết trong thư và đặt mật khẩu mới. Luồng khôi phục đã có sẽ cập nhật mật khẩu Firebase và BE, xác nhận quyền dùng email từ mã khôi phục hợp lệ, thu hồi phiên/vé cũ. Sau đó đăng nhập lại và chờ admin duyệt như bình thường. Không cần xóa tài khoản ứng dụng vừa tạo; không tự đánh dấu email đã xác thực chỉ vì email trùng với tài khoản cũ. Nếu quản trị muốn xóa cả Firebase, phải thực hiện riêng trong Authentication → Users hoặc dùng Firebase Admin SDK với quyền phù hợp; source hiện không có Service Account để tự làm việc này.

Chức năng xác nhận quyền dùng email, độc lập với admin duyệt tham gia. Tài khoản mới phải xác thực email trước đăng nhập. Đặt cọc/trả giá cần admin duyệt; tài khoản cũ không bị bổ sung điều kiện email riêng cho hai thao tác này. Đăng/sửa sản phẩm và thanh toán đơn thắng cần cả email đã xác thực và admin duyệt (admin không cần tự duyệt). Nạp ví giữ nguyên. Không tự xác thực email mẫu. Luồng xác thực email không đổi mật khẩu BE; luồng quên mật khẩu riêng bên dưới cập nhật cả Firebase/BE.

### Cài Console và source

1. Project do-an-dau-gia → Authentication → Sign-in method: bật Email/Password. Bật thêm Email link (passwordless sign-in) cho xác nhận từng lần thanh toán; link xác thực địa chỉ tài khoản vẫn dùng luồng riêng.
2. Authentication → Settings → Authorized domains: thêm auctionweb-ui.onrender.com và host local cần thử: localhost, 127.0.0.1. Nhập host, không có https://, cổng hay path.
3. Authentication → Templates: mẫu Email address verification dùng trang xử lý sẵn của Firebase; đăng ký mới quay lại /login, xác thực trong hồ sơ quay lại /profile?tab=account. Không cần Firebase Hosting hoặc SMTP trên Render.
4. FE có Web config public trong shared/firebase/email-verification.js. Dùng project khác thì đặt VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID tại client/.env hoặc Render FE, rồi build lại. Không có Service Account trong FE.
5. BE mặc định FIREBASE_PROJECT_ID=do-an-dau-gia, FIREBASE_EMAIL_ENABLED=true. Có thể đặt tại server/.env/Render API, hoặc .env cạnh Compose. FE/BE phải cùng project. Đặt FIREBASE_EMAIL_ENABLED=false và restart BE để tạm tắt chức năng.
6. Local chạy npm.cmd run db:migrate:deploy rồi npm.cmd run db:generate trước khi mở BE. Start script Render/Docker tự migrate. Các migration bổ sung thời điểm xác thực/gửi thư, chính sách email cho đăng ký mới và bảng vé xác thực; không tự xác thực email cũ.

Cách này không cần Service Account/private key: jose kiểm token theo [hướng dẫn Firebase](https://firebase.google.com/docs/auth/admin/verify-id-tokens) bằng khóa công khai Google có cache, RS256, issuer/audience đúng project, hạn, iat/auth_time và UID/email. Mạng tới Google lỗi trả 503, không mặc định tin token; token Firebase sai trả 422, không làm FE xóa phiên BE còn hợp lệ.

### API, mật khẩu và dữ liệu

- POST auth/email/prepare: bearer token + currentPassword. Kiểm mật khẩu BE trước khi tạo/liên kết Firebase; update có điều kiện giữ một lượt yêu cầu/60 giây/tài khoản. Đây là thời điểm yêu cầu, không chứng minh thư đã gửi. Firebase có hạn mức riêng.
- FE chỉ tải SDK khi thao tác. Firebase Auth dùng inMemoryPersistence. Nếu chưa có email, tạo tài khoản Firebase bằng email/mật khẩu hiện tại đã được BE kiểm; nếu đã có thì đăng nhập. Nếu tài khoản Firebase cùng email có mật khẩu khác, không tự ghi đè/ghép; có thể dùng Quên mật khẩu để đồng bộ lại hoặc liên hệ quản trị viên. Quên mật khẩu theo luồng bên dưới đồng bộ cả hai hệ thống; thay đổi trực tiếp bên ngoài luồng này không tự đồng bộ.
- POST auth/email/sync: idToken và currentPassword khi liên kết đầu. BE khóa tài khoản, kiểm email/token và lưu auth_identities với provider firebase:<projectId>, provider_user_id là UID. Không đổi UID đã liên kết chỉ vì email giống nhau.
- Token chưa xác thực có thể lưu liên kết nhưng emailVerified vẫn false. Token đã xác thực ghi users.email_verified_at và thông báo một lần. Không đổi users.verified/role/ví/cọc/bid.
- Firebase SDK gửi bằng sendEmailVerification. Bấm link rồi FE reload người dùng và lấy ID token mới để sync; không gửi emailVerified=true từ FE làm bằng chứng.
- Phiên Firebase không lưu bền qua reload. Nếu mở tab mới/tải lại, nhập lại mật khẩu để nối phiên xác thực. Phiên BE dùng chung giữa tab vẫn như trước.

```mermaid
sequenceDiagram
    participant U as Người dùng
    participant FE as Giao diện
    participant BE as Express
    participant F as Firebase Auth
    participant DB as PostgreSQL
    U->>FE: Nhập mật khẩu, bấm gửi
    FE->>BE: prepare với phiên BE và mật khẩu
    BE->>DB: Kiểm mật khẩu, giữ lượt 60 giây
    FE->>F: Tạo hoặc đăng nhập tài khoản xác thực
    F-->>FE: ID token
    FE->>BE: sync token và mật khẩu liên kết đầu
    BE->>DB: Gắn UID, chưa đánh dấu email đã xác thực
    FE->>F: Yêu cầu gửi link
    F-->>U: Email xác thực
    U->>F: Bấm link
    U->>FE: Bấm kiểm tra lại
    FE->>F: Reload và lấy ID token mới
    FE->>BE: sync token mới
    BE->>DB: Kiểm token rồi ghi email_verified_at
    BE-->>FE: emailVerified=true, admin verified giữ nguyên
```

### Thử và xử lý lỗi

Dùng tài khoản BE có hộp thư thật bạn nhận được. Mở /profile?tab=account, nhập mật khẩu, bấm gửi và kiểm tra cả Spam. Trước khi bấm link, kiểm tra lại phải báo chưa xác thực. Bấm link rồi kiểm tra: email đổi trạng thái, admin không tự đổi. Email giả buyer@auction.local/test.invalid không nhận được thư.

BE test ký token bằng khóa local để kiểm claims/chữ ký, sai email/UID, liên kết cần mật khẩu, chống thông báo trùng và cooldown; không gọi Google/gửi thư. E2E mô phỏng Google transport và API sync để kiểm UI gửi/chờ/bấm link/kiểm tra lại và mobile. Chúng không chứng minh thư đã đến hộp thư thật hoặc project online đúng cấu hình; cần kiểm tra thủ công bằng hộp thư chủ dự án sau deploy.

operation-not-allowed: kiểm Email/Password. unauthorized-continue-uri: kiểm Authorized domains và host FE. Project chưa khớp: đối chiếu cấu hình FE với FIREBASE_PROJECT_ID BE. Lỗi mạng Google: thử lại sau. Không ghi mật khẩu/ID token vào log hoặc gửi trong chat. Web config public khác với Service Account/private key.

## Quên mật khẩu qua email và các thao tác bắt buộc xác thực

### Thiết lập bổ sung trên Firebase

Authentication → Templates → Password reset → chỉnh mẫu → Customize action URL: đặt **https://auctionweb-ui.onrender.com/reset-password** và lưu. Mã trong thư phải mở trang của ứng dụng để BE đổi cả mật khẩu PostgreSQL; chỉ đổi ở trang mặc định Firebase thì chưa cập nhật mật khẩu BE. Theo [hướng dẫn custom email handler](https://firebase.google.com/docs/auth/custom-email-handler), Firebase đính kèm mode/oobCode vào URL.

Trang /reset-password hỗ trợ mode=resetPassword và mode=verifyEmail, nên không làm hỏng xác thực email nếu action URL áp dụng chung. Sau reset, mã được xóa khỏi thanh địa chỉ. Có referrer policy no-referrer cho trang để không chuyển mã qua Referer. Không chấp nhận apiKey/continueUrl từ URL làm cấu hình BE hoặc địa chỉ chuyển hướng tùy ý.

Project có sẵn public Web API key mặc định. Nếu đổi project, thêm FIREBASE_API_KEY ở BE (hoặc .env cạnh Compose), đồng thời cập nhật FIREBASE_PROJECT_ID và cấu hình FE. Không dùng private key/SMTP. Dùng project Firebase riêng cho thử thư thật ở local hoặc đặt action URL tương ứng; action URL cố định trên Console sẽ ảnh hưởng các email của project dùng chung.

### API và vòng đời

1. POST auth/password/forgot, body email. Email hợp lệ về định dạng luôn nhận cùng thông điệp; người không tồn tại/không hoạt động hoặc đang trong cooldown không được gửi thêm. Không trả lỗi tiết lộ email tồn tại. Giới hạn theo IP/email băm và khoảng chờ DB 60 giây.
2. Với tài khoản BE đang hoạt động, gateway tạo tài khoản Firebase bằng mật khẩu ngẫu nhiên nếu chưa có (chưa liên kết UID), hoặc dùng tài khoản đã tồn tại; yêu cầu Google gửi PASSWORD_RESET. Không lưu mật khẩu ngẫu nhiên hoặc log email/token/mã. Lỗi nhà cung cấp được log mã an toàn dạng [PasswordReset] provider=..., phản hồi vẫn chung.
3. Người dùng mở link, nhập mật khẩu 8–128 ký tự và xác nhận trùng. POST auth/password/reset chỉ gửi oobCode/newPassword, không nhận email hoặc userId tự chọn. BE dùng [Firebase REST API](https://firebase.google.com/docs/reference/rest/auth) đọc email/type của mã và khóa tài khoản hoạt động tương ứng.
4. Google tiêu thụ mã, đổi mật khẩu Firebase; BE đăng nhập bằng mật khẩu mới để lấy ID token và kiểm chữ ký/project/UID/email. UID đã liên kết phải khớp; tài khoản chưa liên kết chỉ được gắn sau bằng chứng mã email hợp lệ.
5. Cùng transaction DB, ghi password_hash mới, email_verified_at nếu còn trống, thu hồi tất cả refresh_tokens và ghi thông báo. Không đổi role/admin verified/ví. Ngắt socket tài khoản cũ sau commit. Không tự đăng nhập sau reset; FE xóa phiên cục bộ nếu thuộc đúng tài khoản vừa reset và yêu cầu đăng nhập lại.

Google và PostgreSQL không có transaction chung. Nếu Google đã tiêu thụ mã nhưng DB/kiểm UID thất bại, mật khẩu BE không được ghi; cần yêu cầu thư reset mới hoặc quản trị viên hỗ trợ khi UID đã đổi. Không báo thành công nếu chỉ đổi Firebase. Mã hết hạn/dùng lại bị từ chối. Request reset FE chờ tối đa 45 giây; từng yêu cầu HTTPS Google có timeout 8 giây.

Nội dung phản hồi forgot thống nhất không thay thế mọi biện pháp chống dò qua thời gian phản hồi. Hạn mức theo IP/email giúp hạn chế gửi dồn; không mô tả đây là bảo đảm tuyệt đối chống mọi cách dò tài khoản.

### Điều kiện email trên API

Middleware email-action-policy.js kiểm dữ liệu email_verified_at do authenticate đọc từ DB, áp dụng cả đường tạo sản phẩm và đường tương thích tạo/sửa phiên. Chặn POST products, PATCH products/:productId, POST auctions, PATCH auctions/:auctionId, PATCH auctions/:auctionId/listing và POST orders/:orderId/pay nếu chưa xác thực. Không có ngoại lệ admin hoặc tự đánh dấu email mẫu.

Nạp ví, đọc ví/đơn, cọc/bid, hủy/hoàn cọc và callback VNPAY giữ điều kiện cũ. Bản này không chặn callback của giao dịch đã khởi tạo trước thay đổi chính sách. Trước khi bid, UI nhắc người chưa xác thực rằng trả đơn thắng cần email đã xác thực.

Test local dùng gateway Google giả để kiểm mã một lần/cạnh tranh, mật khẩu BE, UID, thu hồi phiên và số dư/role không đổi. E2E kiểm gửi form, mật khẩu xác nhận, xóa mã khỏi URL, session UI và các thông báo email gate. Fixture test được xác thực trực tiếp tại DB local để kiểm các tính năng khác; không áp dụng cho tài khoản mẫu/production. Chưa kiểm chứng thư thật tới hộp thư của chủ dự án.

## Đăng ký hai bước: email trước, admin sau

Chính sách mới áp dụng cho tài khoản đăng ký mới sau khi triển khai. Tài khoản cũ giữ đăng nhập theo chính sách trước; không tự xác thực email giả hoặc đổi trạng thái admin của tài khoản cũ.

1. Đăng ký tạo tài khoản/ví với email_verification_required=true, verified=false; chỉ trả user/verificationToken/emailVerificationRequired. Không tạo refresh_tokens, không tự đăng nhập.
2. FE gửi thư và hiển thị bước xác thực ngay trong hộp thoại. Người dùng chưa xác thực không có bearer token hoặc quyền API tài khoản. Vé email lưu trong bộ nhớ màn hình, chỉ được gửi/kiểm email, DB chỉ lưu băm và hết hạn sau 30 phút.
3. Sau khi bấm link, chọn kiểm tra lại. BE kiểm token Firebase đúng project/email/UID, ghi email_verified_at, kết thúc các vé email. Không cấp admin verified hoặc tự tạo phiên ở API sync.
4. Bấm Tiếp tục đăng nhập để gọi login. Lúc này BE mới cấp phiên. FE đưa tài khoản chưa được admin duyệt về Hồ sơ → Tài khoản, hiển thị Bước 2: Chờ quản trị viên xác minh.
5. Admin chỉ duyệt tài khoản mới sau khi email đã xác thực. Chưa được duyệt thì không được đăng/sửa sản phẩm, đặt cọc, trả giá hoặc trả đơn. Nạp ví vẫn giữ điều kiện trước. Quản trị viên không có ngoại lệ bỏ qua yêu cầu email cho tài khoản mới.

Đóng/tải lại màn hình thì nhập email/mật khẩu ở Login để cấp vé mới và tiếp tục; chưa có email hợp lệ vẫn không được cấp phiên. API pending/prepare nhận verificationToken/currentPassword; pending/sync thêm idToken. Vé không dùng được tại auth/me hoặc làm bearer token. Các API email cũ có bearer vẫn phục vụ tài khoản cũ đang đăng nhập. Quên mật khẩu bằng mã email hợp lệ cũng chứng minh quyền dùng hộp thư, nhưng vẫn không cấp quyền admin.

Không lưu mật khẩu hoặc vé email trong localStorage. Test BE kiểm không tạo phiên trước email, vé không được dùng như session, vé hết hiệu lực khi xong, admin không duyệt sớm và tài khoản cũ vẫn login được. E2E mô phỏng thư Google, kiểm không có session trước email và sau sync cho tới khi người dùng bấm login, rồi kiểm gate admin và được duyệt.

## Giữ tiền đơn tới khi người mua nhận hàng

Người mua thanh toán bằng ví: dùng cọc đã giữ + trừ phần còn lại từ balance, ghi PAYMENT, chuyển orders.status=PAID và funds_status=HELD. Người bán chưa có SALE hoặc số dư tăng ở bước này. Tiền giữ thuộc đơn, không cộng vào wallets.locked (chỉ giữ cọc). GET wallet có purchase_held và sales_pending để phân biệt tiền mua đã trả và tiền bán đang chờ; các số này không thuộc số dư khả dụng.

Sau ADDRESS → SHIP, chỉ người mua được RECEIVE. Trong cùng khóa đơn, nếu funds_status=HELD thì cộng seller_net_amount vào ví người bán, ghi SALE cho tiền thực nhận và platform_fees cho phí sàn, đổi RELEASED/funds_released_at và ghi DELIVERED/lịch sử. Request trùng phải đợi khóa; thấy DELIVERED thì trả lại, không cộng lần nữa. Nếu bất kỳ bước DB nào lỗi thì rollback toàn bộ. Người bán/admin không được thay người mua xác nhận nhận hàng. PAID và HELD không tự quá hạn theo payment_deadline; worker chỉ xử lý đơn chưa thanh toán.

Migration đánh dấu các đơn PAID đã tồn tại là RELEASED vì code trước đã cộng tiền người bán. Không đổi số dư hoặc thu hồi tiền cũ. Đơn cũ chưa trả khi thanh toán bằng code mới sẽ dùng HELD. Khi đối soát, tính tổng ví khả dụng + cọc locked + tổng total_amount của các đơn HELD + tổng phí đã thu tại platform_fees; giải ngân chuyển tiền giữ thành tiền thực nhận ở ví người bán và phí ghi trong platform_fees. Báo cáo paid_total/sales hiện là tổng người mua đã trả, không đồng nghĩa toàn bộ đã giải ngân. Đồ án chưa có khiếu nại/hoàn tiền, tự giải ngân theo thời gian hoặc đối soát vận chuyển; nếu người mua không xác nhận thì tiền tiếp tục HELD.

### Bộ demo giao nhận hai chiều

Script scripts/seed-delivery-demo.mjs tạo tài khoản giaonhan.demo@auction.local với mật khẩu demo mặc định GiaoNhanDemo2026!, nạp 2 triệu tiền demo một lần (có ledger), bốn đơn PAID/HELD ở READY hoặc SHIPPED theo hai chiều và một đơn chờ trả để người dùng email thật thử email link. Dữ liệu có nhãn DEMO GIAO NHẬN; đơn đã trả là fixture để kiểm thử, không tạo xác nhận Firebase giả. Email .local không có inbox: tài khoản demo đăng nhập như tài khoản mẫu, có thể giao/nhận và xem ví nhưng không dùng để thử thanh toán mới bắt buộc email. Có thể mở hai trình duyệt/hồ sơ riêng để giữ hai phiên.

Local: node scripts/seed-delivery-demo.mjs --email=<email-tài-khoản-local>. Production: cần DATABASE_PROD External URL và IP allowlist, sau đó node scripts/seed-delivery-demo.mjs --production --email=<email-đối-ứng> --expected-commit=<SHA-40-ký-tự-của-BE-online>. Script chỉ tạo đơn khi health online đúng commit, tránh bản cũ nhận hàng mà không giải ngân. --account-only chỉ tạo tài khoản/ví, chưa tạo đơn; dùng khi chờ deploy. Không ghi đè password/tài khoản trùng, không reset ví hoặc dữ liệu cũ; id cố định chống tạo trùng. DELIVERY_DEMO_PASSWORD tùy chọn để đổi mật khẩu lần tạo đầu; không dùng mật khẩu thật cho tài khoản mẫu.

## Phí sàn 5% khi giải ngân

orders.platform_fee_bps mặc định 500 (500/10.000 = 5%). platform_fee_amount và seller_net_amount là cột PostgreSQL sinh tự động, dùng số nguyên VND và làm tròn 0,5 lên 1. Các API không nhận tỷ lệ phí hoặc tiền thực nhận do FE gửi. Migration đặt tỷ lệ 0 cho đơn RELEASED cũ, giữ nguyên số dư; các đơn NOT_PAID/HELD chưa giải ngân áp dụng 5%. Đơn tạo sau đó giữ tỷ lệ đã chốt trên order, không phụ thuộc biến môi trường thay đổi.

RECEIVE giữ khóa đơn: cộng seller_net_amount vào ví người bán, ghi wallet_transactions SALE bằng số thực nhận, INSERT platform_fees với order_id UNIQUE, đổi RELEASED/DELIVERED và ghi thông báo trong cùng transaction. Phí được giữ ở sổ hệ thống, không cộng vào ví admin và không trừ người mua lần nữa. Gọi lặp đã DELIVERED không thu phí/cộng tiền lại. Hủy phiên, thua và xử lý mất cọc đơn chưa trả không tạo platform_fees.

GET wallet: purchase_held vẫn là tổng giá mua đang giữ; sales_pending là tổng thực nhận sau phí của đơn bán HELD; sales_pending_fees là phí dự kiến chưa thu. GET admin/stats và báo cáo đấu giá có platform_fees là phí đã thu từ sổ; seller_received là tiền đã giải ngân cho người bán trong báo cáo. CSV thêm cột phí thực thu và tiền thực nhận. Không gọi tổng phí dự kiến ở đơn đang giữ là doanh thu đã thu.

Kiểm thử bao gồm số tiền lẻ, mức VND lớn không mất chính xác, cột sinh không sửa được, nhận hàng đồng thời chỉ cộng/thu một lần, sai vai trò/chưa gửi không thu, đơn cũ không truy thu và tổng hợp báo cáo theo phí đã thu.
