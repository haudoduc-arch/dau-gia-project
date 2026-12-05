# Hướng dẫn chạy và phát triển

Tài liệu dành cho người mới nhận source. Nếu chưa rõ website hoạt động ra sao, hãy đọc [tổng quan](./01-TONG-QUAN.md) trước.

## 1. Source nằm ở đâu?

| Phần                  | Thư mục đang sử dụng                      | Nhánh |
| --------------------- | ----------------------------------------- | ----- |
| Backend, viết tắt BE  | `D:/Source/do-an/BE/auctionweb123/server` | `Be`  |
| Frontend, viết tắt FE | `D:/Source/do-an/FE/auctionweb123/client` | `FE`  |

BE xử lý tài khoản, quy tắc đấu giá và dữ liệu. FE là các màn hình người dùng nhìn thấy. Thư mục `client` còn nằm trong repo BE là bản giao diện cũ; giao diện đã nối API nằm trong repo FE ở dòng thứ hai.

## 2. Cần chuẩn bị gì?

- Node.js 24 và npm.
- Docker Desktop để chạy PostgreSQL local.
- Trình duyệt Chrome nếu chạy bộ kiểm thử giao diện trên Windows.

Trên PowerShell, dùng `npm.cmd` nếu máy chặn file `npm.ps1`.

## 3. Khởi động lần đầu

### Bước 1: Chạy cơ sở dữ liệu

Mở terminal tại `BE/auctionweb123`:

```powershell
docker compose up -d db
```

PostgreSQL local được mở ở cổng `55432`. Cấu hình kết nối mẫu nằm trong `server/.env.example`.

### Bước 2: Chuẩn bị backend

```powershell
cd server
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd ci
npm.cmd run db:migrate:deploy
npm.cmd run db:seed
npm.cmd run dev
```

Trong `.env`, điền `DATABASE_URL` đúng với DB của bạn. Lệnh migration tạo/cập nhật cấu trúc bảng. Lệnh seed thêm danh mục và tài khoản dùng để chạy thử. Lệnh dev chạy API ở cổng `5000`; có thể mở `http://localhost:5000/api/health` để kiểm tra.

Nếu source đã có `.env`, giữ cấu hình hiện có. Không đưa mật khẩu DB hoặc khóa cổng thanh toán vào Git.

### Bước 3: Chạy frontend

Mở terminal khác tại `FE/auctionweb123/client`:

```powershell
npm.cmd ci
npm.cmd run dev
```

Mở `http://127.0.0.1:5173`. FE mặc định gọi API ở `http://localhost:5000`. Muốn đổi địa chỉ này, cấu hình `VITE_API_URL` theo `.env.example` của FE và khởi động lại Vite.

## 4. Các biến cấu hình chính

| Biến ở BE         | Dùng để làm gì?                                                     |
| ----------------- | ------------------------------------------------------------------- |
| PORT              | Cổng API, mặc định 5000.                                            |
| DATABASE_URL      | Địa chỉ PostgreSQL và thông tin kết nối.                            |
| CORS_ORIGINS      | Những địa chỉ giao diện được phép gọi API, cách nhau bằng dấu phẩy. |
| ENABLE_DEMO_TOPUP | Đặt `true` để cho nạp tiền giả phục vụ chạy thử.                    |
| SEED_PASSWORD     | Mật khẩu dùng khi script tạo tài khoản mẫu mới.                     |
| FRONTEND_URL      | Địa chỉ giao diện để quay về sau thanh toán sandbox.                |
| VNPAY_TMN_CODE    | Mã website thử nghiệm do VNPAY cấp.                                 |
| VNPAY_HASH_SECRET | Khóa bí mật dùng để ký và kiểm tra thông báo của VNPAY.             |
| VNPAY_RETURN_URL  | Địa chỉ BE nhận lượt trình duyệt quay về từ VNPAY.                  |

## 5. Tài khoản và dữ liệu mẫu

Mật khẩu tài khoản mẫu mới lấy từ `SEED_PASSWORD`, không được ghi cố định trong tài liệu này. Seed lại không đổi mật khẩu tài khoản đã tồn tại.

| Tài khoản                                                   | Mục đích chạy thử                                     |
| ----------------------------------------------------------- | ----------------------------------------------------- |
| admin@auction.local                                         | Duyệt phiên, xác minh và xem báo cáo.                 |
| seller@auction.local                                        | Tạo và theo dõi phiên bán.                            |
| buyer@auction.local, buyer2@auction.local                   | Mở hai trình duyệt để xem giá cập nhật qua lại.       |
| demo.seller.1@auction.local đến demo.seller.6@auction.local | Người bán theo sáu danh mục trong bộ dữ liệu mở rộng. |
| demo.buyer.1@auction.local đến demo.buyer.5@auction.local   | Người mua đã xác minh trong bộ dữ liệu mở rộng.       |
| demo.buyer.6@auction.local                                  | Người mua chưa xác minh, dùng thử luồng quản trị.     |

Để thêm bộ dữ liệu trình diễn, chạy trong `server`:

```powershell
npm.cmd run db:seed:demo
```

Một đợt có 48 sản phẩm/phiên, 96 ảnh, 234 lượt trả giá và 12 đơn mẫu. Trạng thái phiên thay đổi theo thời gian thực nên số phiên đang mở không giữ nguyên sau ngày tạo. Tên và ảnh chỉ dùng minh họa.

Cùng đợt mặc định `showcase-v1`, chạy lại không nhân đôi dữ liệu. Muốn tạo thêm đợt mới:

```powershell
npm.cmd run db:seed:demo -- --batch=dot-2
```

Các người mua đã xác minh thuộc bộ mẫu được cấp 100 triệu đồng demo một lần. Script không reset số dư và không cấp lại tiền cho cùng tài khoản ở mỗi đợt. Nếu hết tiền demo thì nạp thêm từ giao diện ví. Script dữ liệu mở rộng chỉ chạy với DB local.

## 6. Hiểu cấu trúc code

### Backend: mỗi tầng làm một việc

```text
server/src/
  routes/         Địa chỉ API và quyền được sử dụng
  controllers/    Nhận dữ liệu gửi lên, gọi nghiệp vụ, trả kết quả
  services/       Điều phối việc cần làm
  repositories/   Đọc/ghi DB và giữ các thao tác tiền trong cùng giao dịch
  domain/         Quy tắc giá, thời gian và quy chế đấu giá
  validators/     Kiểm tra kiểu và giới hạn dữ liệu
  config/         Kết nối DB, Prisma và cấu hình CORS
  realtime/       Kết nối Socket.IO, gửi tín hiệu cập nhật
  workers/        Tự chốt phiên và xử lý đơn quá hạn
```

Ví dụ, khi bấm trả giá: route xác định API → controller đọc số tiền → service gọi nghiệp vụ → repository kiểm tra và ghi DB. Điều kiện phụ thuộc vào giá hiện tại được kiểm tra trong giao dịch DB sau khi khóa phiên, để hai người cùng trả giá không ghi đè nhau.

Những file nên bắt đầu đọc:

| Việc muốn tìm                  | File hoặc nhóm file                                                    |
| ------------------------------ | ---------------------------------------------------------------------- |
| API được mở ra ngoài           | `src/routes/index.js`, `src/routes/express-router.js`                  |
| Danh sách và chi tiết sản phẩm | `catalog.controller.js`, `catalog.service.js`, `catalog.repository.js` |
| Kiểm tra và ghi giá            | `domain/auction-rules.js`, `realtime-bid.repository.js`                |
| Giữ/hoàn cọc                   | `deposit.repository.js`, `auction-settlement.repository.js`            |
| Trả tiền đơn và xử lý quá hạn  | `order-payment.repository.js`, `auction-lifecycle.repository.js`       |
| Nạp VNPAY                      | `payments/vnpay.js`, `topup.service.js`, `topup.repository.js`         |

`realtime-auction.repository.js` và thư mục `lib` chỉ chuyển tiếp một số import cũ. Nghiệp vụ mới nằm ở những module chuyên trách, tránh duy trì nhiều bản sao.

### Frontend: tổ chức theo trang và Duck

```text
client/src/
  app/                    Ghép layout, điều hướng và phiên đăng nhập
  pages/
    home/                 Trang khám phá
    product-detail/       Phòng đấu giá và chi tiết sản phẩm
    create-auction/       Form người bán đăng sản phẩm
    dashboard/            Ví, đơn, lịch sử và quản trị
    auth/                 Đăng nhập/đăng ký
  features/notifications/ Thông báo dùng ở nhiều trang
  components/ui/          Component dùng chung: Modal, Badge, Loading...
  shared/                 Gọi HTTP, phiên đăng nhập, định dạng, ngôn ngữ, CSS
```

Mỗi trang có `index`, `api.js`, `duck.js`, `hooks/` và `components/`. Duck gom action, reducer và selector của tính năng; hook dùng `useReducer` để quản lý trạng thái và thực hiện yêu cầu API. Component riêng của trang nằm trong `components/` của chính trang đó. Chỉ component dùng chung mới nằm ở `src/components/ui`.

Khi thêm chức năng, đặt API vào `api.js`, state/effect vào hook, thay đổi trạng thái vào Duck và phần hiển thị vào component của trang. Code có chú thích đầu file và chú thích các hàm quan trọng để người mới xác định được chỗ cần sửa.

## 7. Thử VNPAY Sandbox

Chưa có tài khoản sandbox thì để trống mã và khóa; nút VNPAY bị khóa, nạp demo vẫn chạy nếu được bật.

Khi đã có tài khoản:

1. Điền mã và khóa do VNPAY cấp trong `.env`, rồi khởi động lại BE.
2. Cần một địa chỉ HTTPS công khai để VNPAY gửi thông báo về BE. Địa chỉ local chỉ dùng được trên máy của bạn.
3. Đăng ký IPN URL là `https://<be-public>/api/payments/vnpay/ipn`. IPN là thông báo máy chủ VNPAY gửi cho máy chủ website.
4. Đặt `VNPAY_RETURN_URL=https://<be-public>/api/payments/vnpay/return`; đặt `FRONTEND_URL` đúng với địa chỉ FE đang đăng nhập.
5. Vào ví, tạo yêu cầu từ 5.000đ đến 100.000.000đ và dùng thông tin thử nghiệm do VNPAY cung cấp.

Các tab cùng địa chỉ FE dùng chung phiên đăng nhập qua localStorage. Dùng nhất quán `localhost` hoặc `127.0.0.1` cho FE vì trình duyệt coi đây là hai địa chỉ khác nhau.

Quay lại website chưa có nghĩa là tiền đã được cộng. Chỉ khi BE nhận IPN hợp lệ, kiểm chữ ký và lưu thành công thì ví mới tăng. IPN gửi lại nhiều lần không cộng lặp. Tham khảo [tài liệu chính thức VNPAY](https://sandbox.vnpayment.vn/apis/docs/faqs/).

## 8. Format và kiểm tra

Trong `server`:

```powershell
npm.cmd run format
npm.cmd run format:check
npm.cmd run check
npm.cmd test
```

Trong `client`:

```powershell
npm.cmd run format
npm.cmd run format:check
npm.cmd run lint
npm.cmd run build
npm.cmd run test:e2e
```

Test BE cần DB local. Test giao diện cần BE, DB và Chrome; có thể chỉ định đường dẫn Chrome bằng `PLAYWRIGHT_CHROME`. Các test tự tạo dữ liệu riêng và dọn sau khi chạy. Nhóm kiểm thử hiện có 25 test BE và 11 kịch bản giao diện, bao gồm trả giá đồng thời, mất mạng, hoàn cọc, thanh toán, quản trị và đăng ký sớm.

## 9. Cập nhật tài liệu và ảnh DB

Sau khi đổi schema và áp dụng migration:

```powershell
npm.cmd run db:report
```

Lệnh tạo lại [tài liệu DB](./04-CO-SO-DU-LIEU.md), bản Word `04-CO-SO-DU-LIEU.docx`, `assets/erd.png`, `assets/erd.svg` và mã sơ đồ `.dot`. Nếu có bảng/cột mới, bổ sung giải thích tại `scripts/docs/table-descriptions.mjs` để tài liệu không xuất ra tên cột mà thiếu ý nghĩa.

Danh sách API lấy từ bảng route thực qua `npm.cmd run docs:api`. Khi thêm API, bổ sung mô tả tại `scripts/docs/api-descriptions.mjs`. API chi tiết nằm ở [03-API.md](./03-API.md).

## 10. Deploy bản demo miễn phí từ nhánh chưa merge

File `render.yaml` ở gốc nhánh BE mô tả ba dịch vụ: API Express, giao diện tĩnh React và PostgreSQL 17. API và DB chọn Free, giao diện dùng Static Site miễn phí. Tất cả source lấy từ repo `haudoduc-arch/dau-gia-project`: BE ở `Be`, FE ở `FE`. Các PR vẫn có thể chờ review trong khi bản demo đang chạy.

Mở [Deploy trên Render](https://render.com/deploy?repo=https%3A%2F%2Fgithub.com%2Fhaudoduc-arch%2Fdau-gia-project%2Ftree%2FBe), đăng nhập và xem lại ba dịch vụ trước khi bấm tạo. Nếu màn hình yêu cầu chọn nhánh chứa Blueprint, chọn `Be`, đường dẫn `render.yaml`. Nhập `SEED_PASSWORD` ít nhất 12 ký tự; đây là mật khẩu các tài khoản mẫu và không được ghi vào Git. Kiểm tra API và PostgreSQL đều là **Free**, tránh chọn nâng cấp trả phí.

Khi khởi động, API chạy migration trước rồi mới nhận request. Cờ `ALLOW_REMOTE_DEMO_SEED=true` cho phép script thêm bộ sản phẩm, tài khoản, ví và lịch sử mẫu vào DB demo Render. Script không reset DB, không thay mật khẩu tài khoản đã tồn tại và không cộng tiền mẫu lặp khi khởi động lại. Sau lần chạy thành công có thể đặt cờ này thành `false` để giảm thời gian khởi động. Cờ này không tự cho phép seed các DB online khác ngoài môi trường Render.

Sau khi Render báo Live, mở trang giao diện và kiểm tra URL thực tế. Render có thể thêm hậu tố nếu tên đã được sử dụng. Khi đó, sửa `CORS_ORIGINS` và `FRONTEND_URL` của API thành URL giao diện thực tế, lưu và deploy lại API; đồng thời cập nhật hai giá trị đó trong Blueprint để lần sync sau giữ đúng cấu hình. `VITE_API_URL` của FE được lấy từ URL công khai của API qua tham chiếu dịch vụ. Mỗi lần đổi biến `VITE_`, cần build lại FE.

Kiểm tra `https://<api-public>/api/health` trước, rồi thử đăng nhập bằng `buyer@auction.local`, mở chi tiết sản phẩm, nạp tiền demo, đặt cọc và trả giá từ hai trình duyệt. Tài khoản quản trị là `admin@auction.local`; tất cả dùng `SEED_PASSWORD` đã nhập lúc tạo. Tiền demo chỉ phục vụ đồ án. VNPAY vẫn chưa hoạt động nếu chưa có mã merchant và khóa Sandbox; cấu hình `VNPAY_RETURN_URL` theo URL API công khai khi được cấp thông tin.

Gói Free có giới hạn: API ngủ khi không nhận lưu lượng trong 15 phút, lần truy cập tiếp theo có thể chờ khoảng một phút. FE đặt thời gian chờ request 75 giây khi chạy trên Render. Worker chốt phiên cũng dừng trong lúc API ngủ và xử lý tiếp khi dịch vụ thức dậy; việc chấp nhận lượt trả giá vẫn kiểm tra hạn ở DB. Mở website trước buổi demo và giữ phòng đấu giá hoạt động. PostgreSQL Free hết hạn sau 30 ngày, phù hợp đợt demo một tuần nhưng cần xuất dữ liệu trước khi hết hạn.

Tham khảo [Blueprint của Render](https://render.com/docs/blueprint-spec) và [giới hạn Free](https://render.com/docs/free). Việc có file cấu hình và push source chưa có nghĩa đã có URL chạy thật; cần hoàn tất bước tạo dịch vụ trong tài khoản Render và kiểm tra trạng thái Live.

### Chuyển dịch vụ đang chạy sang repo mới

Cấu hình hiện tại dùng repo haudoduc-arch/dau-gia-project: FE lấy nhánh FE, API lấy nhánh Be. Khi đổi repo cho dịch vụ có sẵn, giữ nguyên tên dịch vụ, DATABASE_URL và các biến môi trường để tiếp tục dùng DB và URL hiện tại. Không cần tạo PostgreSQL mới.

Nếu Blueprint vẫn liên kết repo cũ, cập nhật render.yaml tại nhánh Blueprint đang theo dõi bằng cùng cấu hình mới rồi sync; thao tác này chuyển nguồn build của hai dịch vụ. File điều khiển Blueprint vẫn ở repo cũ cho đến khi thay liên kết Blueprint riêng. Khi đã chuyển nguồn, các lần push vào FE và Be của repo mới sẽ tự deploy dịch vụ tương ứng.

Có thể kiểm tra nguồn thực tế tại /deployment.json trên FE và /api/health trên API: các trường repository, branch và commit phải khớp repo mới. Các trường này không chứa mật khẩu hoặc thông tin kết nối DB.

## 11. Dấu duyệt, upload ảnh và tìm đấu giá quanh vị trí

Tick xanh “Đã duyệt” xuất hiện khi approval_status là APPROVED. Nhãn này cho biết quản trị viên đã duyệt đăng bán, không phải chứng nhận chất lượng sản phẩm.

### Cấu hình kho ảnh Cloudinary Free

Đăng ký Cloudinary rồi lấy Cloud name, API Key và API Secret. Tại BE local .env hoặc Render → dịch vụ API → Environment, điền CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET. Lưu biến và deploy lại API, sau đó tải lại trang đăng bán. API Secret chỉ đặt ở BE; không đặt trong FE, biến VITE_ hoặc Git. Không cần unsigned upload preset vì BE ký yêu cầu upload.

Form nhận ảnh JPG/PNG/WebP từ máy, tối đa 5 MB/ảnh và tổng cộng 8 ảnh gồm cả URL dán tay. Có xem trước, bỏ ảnh khỏi form và trạng thái thành công/lỗi từng ảnh. BE kiểm tra đăng nhập, loại nội dung, dung lượng, số lượt và số upload đồng thời. Cloudinary giữ ảnh, DB lưu URL, vì vậy Render khởi động lại không làm mất ảnh. Khi chưa cấu hình, form thông báo và vẫn cho dùng URL. Bỏ ảnh khỏi form không tự xóa tài nguyên trên Cloudinary; chủ tài khoản dọn ảnh chưa dùng trong kho ảnh. Gói Free có giới hạn sử dụng tại [Cloudinary Pricing](https://cloudinary.com/pricing).

### Chọn vị trí và bán kính

Người bán chọn địa điểm giao nhận bằng cách nhập tên, bấm Tìm địa điểm và chọn kết quả; hoặc bấm Dùng vị trí hiện tại. Địa điểm này được công khai trên sản phẩm, nên chọn nơi giao nhận phù hợp thay vì địa chỉ riêng tư. Form đăng bán mới yêu cầu chọn địa điểm. API vẫn nhận sản phẩm cũ thiếu tọa độ để giữ tương thích.

Ở trang khám phá, tại khối Đấu giá quanh tôi hiển thị sẵn, chọn vị trí và bán kính 0.1–500 km, rồi bấm Lọc quanh vị trí này. Có thể sắp xếp Gần tôi nhất, kết hợp từ khóa/danh mục/trạng thái và xóa riêng lọc vị trí. Khoảng cách tính theo đường thẳng từ địa điểm giao nhận đến tâm tìm kiếm, không phải quãng đường di chuyển. PostgreSQL lọc trước khi đếm và phân trang. Danh sách đã lưu cũng hỗ trợ lọc. Sản phẩm thiếu tọa độ không xuất hiện khi bật bán kính, nhưng vẫn xuất hiện khi tắt lọc.

GPS chỉ chạy sau khi bấm nút; nếu từ chối quyền thì vẫn tìm được địa điểm bằng tên. Vị trí tìm của người mua không được lưu vào tài khoản hoặc DB sản phẩm. Dữ liệu cũ không bị gán địa chỉ giả; riêng bộ 48 sản phẩm hư cấu được bổ sung các vị trí minh họa ghi rõ địa điểm mẫu.

Tra địa điểm dùng Nominatim/OpenStreetMap qua BE khi bấm tìm, không autocomplete. BE cache một giờ và giới hạn một yêu cầu mỗi 1.1 giây trên instance demo. Có thể đổi endpoint tương thích bằng GEOCODING_SEARCH_URL; giữ attribution OpenStreetMap. Không dùng để geocode hàng loạt. Tham khảo [chính sách Nominatim](https://operations.osmfoundation.org/policies/nominatim/).

### Font tiếng Việt và tên địa chỉ GPS

FE đóng gói Noto Sans Variable cho nội dung/form/nút và Noto Serif cho tiêu đề, gồm ký tự tiếng Việt, chữ thường/đậm/nghiêng. Không cần tải Google Fonts khi mở website. Các control select/textarea cũng kế thừa font chung để dấu tiếng Việt nhất quán.

Bộ lọc Đấu giá quanh tôi luôn hiển thị, có các mức bán kính gợi ý và vẫn nhập được số km riêng. Khi bấm Dùng vị trí hiện tại, FE gọi GET /api/locations/reverse để tra tên khu vực gần GPS. API gửi tọa độ làm tròn ba chữ số thập phân và mức chi tiết khu vực đến Nominatim; giữ tọa độ GPS gốc trong phản hồi để việc tính bán kính không bị dịch sang tọa độ địa danh. Địa chỉ là khu vực gần đó, không phải cam kết đúng số nhà. Có thể thay endpoint qua GEOCODING_REVERSE_URL. Tìm tên và tra GPS dùng chung hàng đợi 1.1 giây và cache một giờ. Không ghi tọa độ người mua vào DB. Nếu tra tên lỗi, hiển thị Khu vực vị trí hiện tại và thông báo; người dùng vẫn lọc được bằng GPS hoặc tìm tên địa điểm khác.

## 12. Chuyển URL công khai sang tên không chứa tên cá nhân

File render-public.yaml ở gốc nhánh Be tạo hai dịch vụ Free/Static mới tên auctionweb-api và auctionweb-ui. File này không khai báo database mới. Dùng một Blueprint riêng để có URL mới và giữ các dịch vụ hiện tại hoạt động trong thời gian kiểm tra. Không sửa trực tiếp tên resource trong Blueprint cũ vì Render có thể coi đó là resource mới.

Trong Render → New → Blueprint, chọn repo dau-gia-project, nhánh Be; Blueprint Path là render-public.yaml. Khi được hỏi DATABASE_URL, sao chép chính giá trị DATABASE_URL từ Environment của API đang chạy. Không gửi hoặc commit chuỗi kết nối này. Giữ cùng workspace và region Singapore để kết nối nội bộ DB tiếp tục hoạt động. API mới chạy migration, không seed lại dữ liệu.

Trước khi mở link mới, sao chép các biến Cloudinary/VNPAY đang dùng sang Environment của API mới: CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, VNPAY_TMN_CODE và VNPAY_HASH_SECRET nếu đã cấu hình. Không đổi mật khẩu DB và không tạo DB khác. Tài khoản, ví, sản phẩm và phiên đấu giá được giữ vì cả hai API dùng cùng DB. Khi chuyển xong nên chỉ để một API xử lý chính; kiểm tra bản mới trước khi tạm dừng API cũ trong Dashboard, giữ database hoạt động.

Lấy URL thực tế ở đầu trang hai dịch vụ mới. Render có thể thêm hậu tố nếu tên đã được sử dụng; không giả định tên cấu hình là URL chắc chắn. Trên API mới, đặt CORS_ORIGINS và FRONTEND_URL đúng URL FE mới, đặt VNPAY_RETURN_URL bằng URL API mới cộng /api/payments/vnpay/return. Đăng ký IPN với VNPAY bằng URL API mới cộng /api/payments/vnpay/ipn. FE lấy URL API mới từ tham chiếu VITE_API_URL trong Blueprint. Nếu sửa giá trị ở Dashboard và tiếp tục sync Blueprint, cập nhật cùng URL thực tế vào render-public.yaml để giữ đồng nhất.

Ví dụ chỉ khi Render cấp đúng các tên dự kiến: FE https://auctionweb-ui.onrender.com; API https://auctionweb-api.onrender.com; Return https://auctionweb-api.onrender.com/api/payments/vnpay/return; IPN https://auctionweb-api.onrender.com/api/payments/vnpay/ipn. Xác nhận URL đã Live trước khi đăng ký merchant. Trình duyệt coi URL mới là website khác nên cần đăng nhập lại; tài khoản DB vẫn giữ nguyên.

## 13. Phiên đăng nhập dùng chung giữa các tab

BE cấp token ngẫu nhiên khi đăng nhập, chỉ lưu bản băm token trong refresh_tokens với hạn 7 ngày. Mỗi lần gọi API, BE kiểm tra token, hạn, trạng thái tài khoản và quyền trong DB. FE không tự quyết định quyền từ dữ liệu lưu trên trình duyệt.

FE lưu token và thông tin tài khoản tại localStorage với khóa auction-session để tab mới, tải lại trang và quay về từ VNPAY trong cùng trình duyệt/cùng origin tiếp tục dùng phiên đó. Mở tab mới đọc phiên và gọi auth/me để kiểm tra với BE. Đăng nhập/đăng xuất ở một tab được đồng bộ sang tab khác qua sự kiện storage; đăng xuất thu hồi token ở BE và xóa phiên trên trình duyệt. Phiên sessionStorage từ phiên bản cũ được chuyển một lần khi mở lại tab; dấu mốc chuyển đổi ngăn tab cũ khôi phục phiên đã logout. Phản hồi 401 của token cũ không được xóa token mới vừa đăng nhập.

Localhost và 127.0.0.1, hai cổng khác nhau, tên miền cũ và tên miền mới là các origin khác nhau: cần đăng nhập lại khi chuyển giữa các địa chỉ đó. Hai trình duyệt, hai hồ sơ trình duyệt và chế độ ẩn danh cũng không tự chia sẻ phiên. Khi token hết hạn hoặc bị thu hồi, cần đăng nhập lại. Nếu trình duyệt chặn localStorage, FE chỉ giữ phiên trong tab như trước. Không đưa token vào URL hoặc log; tài liệu này chỉ mô tả cách lưu, không chứa token thật.

### Tra địa chỉ GPS trên Render bằng Geoapify

Nếu GPS đã lấy tọa độ nhưng API locations/reverse trả 503, dịch vụ tra địa điểm từ hosting chưa phản hồi thành công; việc lọc bán kính bằng GPS vẫn hoạt động. BE hỗ trợ Geoapify Free với API key riêng của dự án để thay provider Nominatim trên môi trường deploy.

Tạo tài khoản tại https://myprojects.geoapify.com, tạo project và lấy API key. Thêm GEOAPIFY_API_KEY vào Environment của API mới trên Render rồi Save and deploy với source mới nhất. Không đặt key trong FE hoặc biến VITE_. Khi có key, cả tìm tên và reverse GPS tự dùng Geoapify; nếu để trống, code giữ endpoint Nominatim đã cấu hình. Không cần sửa CORS hay schema DB.

Các lookup vẫn dùng hàng đợi giới hạn tốc độ và cache một giờ. Reverse gửi tọa độ làm tròn ba chữ số thập phân, yêu cầu mức đường/khu vực và giữ tọa độ gốc để lọc khoảng cách. FE ghi attribution OpenStreetMap và Powered by Geoapify khi dùng kết quả Geoapify. Gói Free hiện có 3.000 credits/ngày và một lần reverse là một credit; xem hạn mức tại https://www.geoapify.com/pricing/. Key bị giới hạn chỉ cho domain trình duyệt có thể không dùng được từ BE; kiểm tra các hạn chế key trong project nếu gặp HTTP 401/403. Không log request URL chứa key; log chẩn đoán chỉ ghi tên provider và mã HTTP.
