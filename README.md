# Found — Backend đấu giá trực tuyến

Backend Express, PostgreSQL và Socket.IO, phát triển tiếp cấu trúc MVC. Giao diện React/Vite đang nối API nằm trong repo FE/auctionweb123.

Máy mới chưa có DB: làm theo [hướng dẫn cài đặt](./Docs/05-CAI-DAT-MAY-MOI.md). Chạy `docker compose --profile backend up -d --build --wait --wait-timeout 300` tại gốc repo để dựng BE và PostgreSQL local, tự migration và seed DB mới. Muốn chỉ chạy PostgreSQL thì dùng `docker compose up -d db`.

Bắt đầu đọc tại [mục lục tài liệu](./Docs/README.md). Nếu cần đưa vào báo cáo, mở [ERD và chi tiết 21 bảng](./Docs/04-CO-SO-DU-LIEU.md). Cách chạy local và tài khoản mẫu nằm trong [hướng dẫn phát triển](./Docs/02-PHAT-TRIEN.md).

Trong server: npm ci; npm run db:migrate:deploy; npm run db:seed; npm run dev. Cần PostgreSQL và file .env theo hướng dẫn. Kiểm tra: npm run format:check, npm run check, npm test.
