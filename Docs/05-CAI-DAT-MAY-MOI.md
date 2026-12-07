# Cài và chạy source trên máy mới

Tài liệu dành cho người chưa từng chạy dự án. Làm theo thứ tự bên dưới để có giao diện, API, PostgreSQL và dữ liệu mẫu trên máy cá nhân. Không cần cài PostgreSQL, pgAdmin hoặc tự tạo database bằng tay.

**Chỉ cần chạy BE và DB:** mở Docker Desktop, mở terminal tại thư mục BE có `docker-compose.yml`, chạy:

```powershell
docker compose up -d --build --wait --wait-timeout 300
```

Docker tự cài Node/npm/package trong image, tạo PostgreSQL, tạo bảng, thêm dữ liệu mẫu nếu DB mới và mở API. Máy chỉ chạy BE theo cách này không cần cài Node.js, npm hoặc PostgreSQL. Không cần `npm install`, tạo DB tay hoặc `server/.env`. Lần đầu cần mạng để tải image/package. Sau khi xong, xem `http://127.0.0.1:5000/api/health`.

## 1. Cần cài gì?

| Phần mềm          | Dùng để làm gì?                                                         | Kiểm tra sau khi cài                       |
| ----------------- | ----------------------------------------------------------------------- | ------------------------------------------ |
| Git               | Lấy hai nhánh source về máy.                                            | `git --version`                            |
| Node.js 24 và npm | Chỉ cần khi chạy FE hoặc chọn cách B; BE Docker không cần cài trên máy. | `node --version`, `npm.cmd --version`      |
| Docker Desktop    | Chạy PostgreSQL và có thể chạy cả BE.                                   | `docker version`, `docker compose version` |

Tải từ [Git](https://git-scm.com/downloads), [Node.js](https://nodejs.org/en/download) và [Docker Desktop cho Windows](https://docs.docker.com/desktop/setup/install/windows-install/). Trên macOS/Linux, xem mục cài đặt tương ứng của Docker. Các lệnh bên dưới viết cho PowerShell trên Windows; trên macOS/Linux dùng `npm` thay `npm.cmd` và điều chỉnh đường dẫn.

Windows dùng Docker ở chế độ **Linux containers**. Nếu trình cài yêu cầu WSL 2 hoặc bật ảo hóa, làm theo hướng dẫn Docker rồi khởi động lại máy khi được yêu cầu. Mở Docker Desktop và chờ Engine chạy xong trước khi dùng terminal. Cài xong phần mềm nên mở terminal mới để nhận PATH.

`docker version` cần hiện cả Client và Server. Nếu chỉ có Client hoặc báo không kết nối được daemon thì Docker Desktop chưa sẵn sàng. Không cần cài PostgreSQL vào Windows.

## 2. Lấy đúng source FE và BE

Hai nhánh nằm trong cùng repo nhưng được tải thành hai thư mục riêng. Ví dụ bên dưới dùng ổ C để máy không có ổ D vẫn làm theo được; bạn có thể chọn thư mục khác.

```powershell
New-Item -ItemType Directory -Force C:\Projects\dau-gia
cd C:\Projects\dau-gia
git clone --single-branch --branch Be https://github.com/haudoduc-arch/dau-gia-project.git BE/auctionweb123
git clone --single-branch --branch FE https://github.com/haudoduc-arch/dau-gia-project.git FE/auctionweb123
```

Nếu đã clone rồi thì bỏ qua bước clone, mở đúng thư mục hiện có. Không chạy clone đè vào thư mục đang chứa source.

```text
C:/Projects/dau-gia/
  BE/auctionweb123/         Nhánh Be
    docker-compose.yml
    .env.example           Mẫu cấu hình cho Docker local
    server/                Express, Prisma, migration, seed, Dockerfile
    Docs/
  FE/auctionweb123/         Nhánh FE
    client/                React/Vite đang nối API
```

Trong mỗi repo có thể chạy `git branch --show-current` để kiểm tra nhánh. Sửa giao diện ở `FE/auctionweb123/client`; thư mục client cũ còn trong nhánh Be không phải bản FE đang phát triển.

## 3. Chọn một cách chạy BE và DB

| Cách                                     | Khi nào nên dùng?                            | Thao tác                                                            |
| ---------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------- |
| **A — BE và DB trong Docker**            | Muốn mở demo nhanh, ít cài đặt trên máy.     | Một lệnh dựng image, tạo DB, chạy migration, seed DB mới và mở API. |
| **B — DB trong Docker, BE bằng Node.js** | Muốn sửa code BE và tự tải lại khi lưu file. | Chạy DB rồi tự cài package, migration và seed bằng npm.             |

Chỉ chọn một cách cho mỗi lần chạy. Không chạy thêm BE bằng npm khi API Docker đã chiếm cổng 5000.

### Cách A: chạy BE và DB bằng Docker

Mở terminal tại thư mục có `docker-compose.yml`:

```powershell
cd C:\Projects\dau-gia\BE\auctionweb123
docker compose up -d --build --wait --wait-timeout 300
docker compose ps
```

Lần đầu cần mạng để tải image Node/PostgreSQL và package npm nên lâu hơn những lần sau. Chờ lệnh hoàn tất, db và api đều báo healthy. Bộ cài thực hiện:

1. Dùng image PostgreSQL 17 để tạo DB `auction`, tài khoản DB `auction`.
2. Chờ PostgreSQL sẵn sàng rồi mới chạy API container.
3. Chạy migration để tạo/cập nhật các bảng theo source.
4. Nếu DB chưa có tài khoản: tạo bốn tài khoản cơ bản, danh mục và bộ 48 sản phẩm mở rộng.
5. Mở Express, Socket.IO và worker tại cổng 5000.

Mở `http://127.0.0.1:5000/api/health`. Kết quả cần có `success: true`, `data.status: "ok"`. Trang gốc cổng 5000 chỉ là API, không phải giao diện.

Đọc log hoặc xem trạng thái migration:

```powershell
docker compose logs --tail 80 api
docker compose exec api npm run db:status
```

Docker không lấy `.env` hay `node_modules` từ máy để đóng gói vào image. Với cách A, **không cần tạo `server/.env`**. Cấu hình DB nội bộ đã có trong Compose.

Nếu muốn đổi cổng, mật khẩu mẫu hoặc điền khóa tích hợp, sao chép file mẫu ở **gốc repo BE**:

```powershell
Copy-Item .env.example .env
```

Chỉ làm bước sao chép khi chưa có `.env`; sửa các giá trị cần thiết trong file rồi chạy lại lệnh up. `LOCAL_SEED_PASSWORD` mặc định là `AuctionDemo123!`; mật khẩu tự chọn phải có ít nhất 12 ký tự. Đổi biến này khi DB đã có người dùng không tự đổi mật khẩu các tài khoản hiện có.

Compose chỉ đọc `.env` ở cạnh `docker-compose.yml` để điền các biến đã khai báo. Không tự đọc `server/.env` vào container. DATABASE_URL của API Docker luôn trỏ `db:5432` trong mạng Docker; không cần và không dùng kết nối production để cài local. Dockerfile loại `.env*`/`node_modules` máy host ra khỏi build context, cài package Linux từ package-lock và chạy API bằng user `node`.

Mặc định cả `db` và `api` cùng chạy; không cần `--profile backend`. Nếu muốn chuyển từ API Docker sang BE chạy npm: `docker compose stop api`, sau đó dùng cách B. `docker compose up -d db` chỉ bật DB, không tự tắt API container nếu API đã chạy từ trước.

### Cách B: chỉ chạy DB trong Docker

Tại gốc repo BE:

```powershell
cd C:\Projects\dau-gia\BE\auctionweb123
docker compose up -d --wait db
cd server
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd ci
npm.cmd run db:migrate:deploy
npm.cmd run db:seed
npm.cmd run db:seed:demo
npm.cmd run dev
```

`server/.env` lấy cấu hình mẫu DB local như sau:

```dotenv
DATABASE_URL="postgresql://auction:auction_local@localhost:55432/auction?schema=public"
PORT=5000
SEED_PASSWORD=AuctionDemo123!
ENABLE_DEMO_TOPUP=true
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
FRONTEND_URL=http://127.0.0.1:5173
```

Nếu đã có `.env` thì kiểm tra cấu hình, không ghi đè file của người nhận. Cách B dùng `localhost:55432` vì BE chạy trên máy; cách A dùng `db:5432` vì BE chạy trong mạng Docker. Không chép `db:5432` vào BE chạy bằng npm.

Lệnh migration tạo bảng; `db:seed` tạo dữ liệu cơ bản; `db:seed:demo` thêm bộ sản phẩm mở rộng. Khi chỉ chạy service db, Docker tạo database nhưng **chưa tự tạo các bảng nghiệp vụ**. Để terminal BE chạy, mở terminal khác cho FE.

## 4. Chạy FE

Sau khi API đã hoạt động, mở terminal mới:

```powershell
cd C:\Projects\dau-gia\FE\auctionweb123\client
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Trong `.env` của FE, dùng URL BE local:

```dotenv
VITE_API_URL=http://127.0.0.1:5000
VITE_API_TIMEOUT_MS=15000
```

Mở **http://127.0.0.1:5173** để sử dụng website. Không thêm `/api` vào VITE_API_URL. Nếu đổi biến FE thì dừng và chạy lại Vite. Dùng nhất quán một URL FE để phiên đăng nhập giữa các tab được chia sẻ.

## 5. Tài khoản mẫu và lần đăng nhập đầu

| Email                | Vai trò                                      |
| -------------------- | -------------------------------------------- |
| admin@auction.local  | Duyệt/xác minh và xem báo cáo.               |
| seller@auction.local | Đăng/sửa sản phẩm và theo dõi đơn bán.       |
| buyer@auction.local  | Nạp ví demo, đặt cọc, trả giá và trả đơn.    |
| buyer2@auction.local | Người mua thứ hai để thử cập nhật trực tiếp. |

Cách A dùng LOCAL_SEED_PASSWORD ở gốc repo BE; cách B dùng SEED_PASSWORD trong server/.env. Nếu giữ nguyên mẫu thì mật khẩu là `AuctionDemo123!`. Đây là mật khẩu demo công khai cho máy local.

Seed cơ bản tạo ví 0 VND; khi Docker chạy thêm seed-demo, người mua mẫu được cấp tiền demo một lần và có lịch sử cọc/đơn mô phỏng. Xem số dư tại Hồ sơ → Ví & đặt cọc; có thể nạp demo nếu cần. Mở trình duyệt khác hoặc cửa sổ ẩn danh cho buyer2; hai tab cùng origin mặc định chia sẻ một phiên đăng nhập nên không dùng hai tab thường để đóng vai hai người khác nhau.

Source chỉ tạo **DB local độc lập**, không sao chép dữ liệu hoặc mật khẩu từ máy người gửi/Render. Các phiên mẫu được đặt lịch theo thời điểm seed; chạy cùng đợt seed-demo không kéo lại thời gian của phiên đã có. Có thể đăng phiên mới để demo khi dữ liệu mẫu đã hết giờ.

**Phân biệt các lệnh seed:** Docker chỉ tự seed nếu bảng users chưa có bản ghi, nên restart không tự reset ví/mật khẩu. `db:seed:demo` không đổi mật khẩu tài khoản đã tồn tại và không cấp tiền demo lặp cho cùng tài khoản. Nếu tự chạy lại **db:seed**, script cơ bản đặt lại mật khẩu và trạng thái xác minh của bốn email cơ bản theo SEED_PASSWORD. Không chạy lại lệnh này chỉ để khởi động API.

## 6. Những gì chưa cần cấu hình

Đăng nhập, xem dữ liệu, nạp ví demo, cọc/bid, quản trị và giao nhận không cần Brevo. Đăng/sửa sản phẩm và trả đơn cần email thật đã xác thực bằng Firebase. Cloudinary, Geoapify và VNPAY chỉ cần khi thử đúng dịch vụ tương ứng.

- Upload ảnh cần ba biến Cloudinary; chưa điền thì upload chưa sẵn sàng, ảnh của bộ demo vẫn có thể hiển thị khi có mạng.
- Tra tên địa điểm ưu tiên GEOAPIFY_API_KEY; chưa điền thì dùng Nominatim, có thể bị giới hạn. Không tra được tên vẫn có thể lọc bằng GPS đã lấy được.
- VNPAY cần merchant Sandbox và URL callback công khai khi thử IPN; không bắt buộc để nạp demo local.
- Xác thực email tài khoản và xác nhận từng lần trả đơn đã dùng Firebase; đăng ký mới phải xác thực email rồi chờ admin duyệt. Email giả của tài khoản mẫu đăng nhập được nhưng không dùng để gửi thư thật hoặc trả đơn mới. Các đơn đã trả trong dữ liệu mẫu có thể dùng thử giao nhận; xem hướng dẫn Firebase bên dưới.

Cách A điền khóa tùy chọn trong `.env` ở cạnh Compose rồi tạo lại container bằng lệnh up. Cách B điền `server/.env` và khởi động lại BE. Khóa bí mật chỉ nằm ở BE, không đưa vào biến VITE_ hoặc Git. Chi tiết từng biến nằm trong [02 — Phát triển](./02-PHAT-TRIEN.md).

## 7. Tắt, mở lại và cập nhật source

Với cách A, tại gốc repo BE:

```powershell
docker compose stop
docker compose up -d --wait --wait-timeout 300
```

Sau khi nhận code BE mới:

```powershell
git pull --ff-only origin Be
docker compose up -d --build --wait --wait-timeout 300
```

Image không tự cập nhật khi sửa file; cách A cần build lại. Script luôn áp dụng migration mới trước khi mở API, chỉ bỏ qua seed khi đã có tài khoản. Nếu muốn sửa code và tải lại liên tục thì dùng cách B. Với cách B, cập nhật source rồi chạy npm ci nếu package-lock đổi, db:migrate:deploy nếu có migration mới và npm run dev.

DB lưu trong volume `auction_pg` của project Docker. `stop` hoặc `down` thông thường giữ dữ liệu. Không chọn xóa volume trong Docker Desktop hoặc thêm `-v` vào lệnh down nếu muốn giữ dữ liệu. Giữ nguyên thư mục/tên project Compose khi mở lại để dùng đúng volume cũ.

Hai service dùng `restart: unless-stopped`: khi Docker Engine khởi động lại, các container đang bật sẽ tự chạy lại. Container bạn chủ động `stop` sẽ cần lệnh `up` để mở lại. Mỗi lần API khởi động đều kiểm migration; DB đã có tài khoản thì bỏ qua seed, không reset số dư/mật khẩu/dữ liệu đang có.

Với FE, cập nhật đúng nhánh FE; chạy npm ci khi package-lock đổi rồi khởi động lại Vite. Nếu git pull báo có thay đổi local, xử lý các thay đổi đó trước; không xóa source hoặc reset DB để giải quyết lỗi Git.

## 8. Kết nối DB bằng công cụ có giao diện, nếu cần

Không bắt buộc cài thêm công cụ DB. Nếu đã dùng DBeaver/pgAdmin, tạo kết nối PostgreSQL với:

| Trường   | Giá trị local mặc định |
| -------- | ---------------------- |
| Host     | 127.0.0.1              |
| Port     | 55432                  |
| Database | auction                |
| User     | auction                |
| Password | auction_local          |

Đây là mật khẩu DB, khác mật khẩu tài khoản đăng nhập web. Nếu đổi LOCAL_DB_PORT thì dùng cổng đã đổi. Không dùng cấu hình local này thay cho DATABASE_URL trên Render.

## 9. Các lỗi thường gặp

| Hiện tượng                                     | Kiểm tra và cách xử lý                                                                                                            |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Không nhận lệnh git/node/docker                | Mở terminal mới sau cài; kiểm tra phần mềm đã thêm PATH.                                                                          |
| Cannot connect to Docker daemon / thiếu Server | Mở Docker Desktop, chờ Engine; kiểm tra WSL 2/virtualization theo hướng dẫn Docker.                                               |
| Không tìm thấy docker-compose.yml              | Chuyển về BE/auctionweb123, không chạy Compose từ server hoặc repo FE.                                                            |
| Cổng 5000 đã dùng                              | Dừng BE npm trước khi chạy API Docker. Hoặc đặt LOCAL_API_PORT=5001 trong .env gốc, chạy lại up, đổi VITE_API_URL sang cổng 5001. |
| Cổng 55432 đã dùng                             | Đặt LOCAL_DB_PORT=55433 trong .env gốc. Cách B phải đổi cổng trong server/.env; API Docker vẫn dùng db:5432.                      |
| P1001, không tới PostgreSQL                    | Xem docker compose ps. Cách A dùng db:5432; cách B dùng localhost:55432 hoặc cổng đã đổi.                                         |
| Relation does not exist / thiếu bảng           | Chạy migration ở cách B; cách A xem logs api để tìm bước migration bị lỗi. Không tự tạo từng bảng bằng tay.                       |
| Local khác máy cũ, không đăng nhập được        | DB mới không có dữ liệu máy cũ; dùng tài khoản mẫu và đúng biến mật khẩu của cách đã chọn.                                        |
| Chỉ thấy Auction API                           | Đang mở cổng 5000; giao diện nằm ở 5173.                                                                                          |
| FE không gọi được API                          | Kiểm tra /api/health, VITE_API_URL và CORS; không dùng URL Render nếu muốn thử DB local.                                          |
| Vite báo cổng 5173 đã dùng                     | Dừng phiên FE cũ; nếu đổi cổng FE thì phải thêm origin tương ứng vào CORS_ORIGINS và cập nhật FRONTEND_URL.                       |
| npm.ps1 bị chặn                                | Dùng npm.cmd trên PowerShell như các ví dụ.                                                                                       |
| API Docker unhealthy                           | Xem docker compose logs --tail 80 api; kiểm tra bước migration, mật khẩu seed đủ 12 ký tự và kết nối DB.                          |

Nguồn tham khảo Docker: [thứ tự khởi động và healthcheck](https://docs.docker.com/compose/how-tos/startup-order/), [Docker Compose up](https://docs.docker.com/reference/cli/docker/compose/up/). Luồng source: [tổng quan](./01-TONG-QUAN.md), [API](./03-API.md), [DB và bản Word](./04-CO-SO-DU-LIEU.md).

### Email Firebase (tùy chọn)

Có Web config public project do-an-dau-gia để xác thực email. Dùng project riêng thì xem mục Firebase trong [hướng dẫn phát triển](./02-PHAT-TRIEN.md). Tính năng không chặn tài khoản mẫu; email giả không tự coi là đã xác thực. Migration thêm email_verified_at/email_verification_requested_at; migrate trước khi mở BE. Không cần SMTP, Analytics hoặc Firestore.

### Điều kiện mới khi thử chức năng

Đăng/sửa sản phẩm và trả đơn thắng cần email thật đã xác thực. Email giả của tài khoản mẫu không được tự đánh dấu. Quên mật khẩu có link tại trang đăng nhập; cần cấu hình Password reset Action URL trong Firebase như [hướng dẫn phát triển](./02-PHAT-TRIEN.md). Nạp ví/cọc/bid giữ điều kiện cũ.

### Tài khoản đăng ký mới

Đăng ký mới phải xác thực email trước khi nhận phiên đăng nhập, sau đó chờ admin duyệt giao dịch. Tài khoản mẫu cũ giữ đăng nhập theo chính sách trước. Vé gửi/kiểm email tách khỏi phiên đăng nhập và không được dùng để gọi API ví/tài khoản. Xem [hướng dẫn phát triển](./02-PHAT-TRIEN.md).

### Thử thanh toán sau khi xác nhận email

Bật thêm **Email link (passwordless sign-in)** trong Firebase Authentication → Sign-in method → Email/Password. Đảm bảo Authorized domains có host FE, FRONTEND_URL ở BE trỏ đúng FE và action handler email dùng /reset-password của FE như hướng dẫn 02. Nạp ví và đăng nhập chính vẫn giữ nguyên. Khi trả đơn, chọn gửi email → mở link → xác nhận email → xác nhận thanh toán. Email giả của tài khoản mẫu không nhận được thư nên không thể dùng để trả đơn; dùng tài khoản email thật đã được admin duyệt. Firebase Spark có hạn mức 5 email sign-in link/ngày; các test local mô phỏng Google để không gửi thư thật. Chạy migrate/generate trước BE; Render tự migrate khi khởi động.
