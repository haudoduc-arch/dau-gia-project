# Found — Backend đấu giá trực tuyến

Backend Express, PostgreSQL và Socket.IO, phát triển tiếp cấu trúc MVC. Giao diện React/Vite đang nối API nằm trong repo FE/auctionweb123.

Chạy BE và DB từ source: mở Docker Desktop, tại thư mục này chạy:

```powershell
docker compose up -d --build --wait --wait-timeout 300
```

Không cần cài Node.js/PostgreSQL trên máy hoặc tạo DB tay. Docker tự cài package, chạy migration và seed DB mới. API: http://127.0.0.1:5000/api/health. Dữ liệu lưu qua các lần khởi động lại. Máy đang có dịch vụ chiếm cổng 5000/55432 thì đổi LOCAL_API_PORT/LOCAL_DB_PORT trong `.env` cạnh Compose theo [hướng dẫn máy mới](./Docs/05-CAI-DAT-MAY-MOI.md).

Muốn chỉ chạy DB để phát triển BE bằng npm: `docker compose stop api` rồi `docker compose up -d db`. Không chạy hai API cùng cổng.

Bắt đầu đọc tại [mục lục tài liệu](./Docs/README.md). Nếu cần đưa vào báo cáo, mở [ERD và chi tiết 24 bảng](./Docs/04-CO-SO-DU-LIEU.md). Cách chạy local và tài khoản mẫu nằm trong [hướng dẫn phát triển](./Docs/02-PHAT-TRIEN.md).

Trong server: npm ci; npm run db:migrate:deploy; npm run db:seed; npm run dev. Cần PostgreSQL và file .env theo hướng dẫn. Kiểm tra: npm run format:check, npm run check, npm test.

Phân công feature cho nhóm 3 người: [07 — Phân công công việc](./Docs/07-PHAN-CONG-CONG-VIEC.md).
