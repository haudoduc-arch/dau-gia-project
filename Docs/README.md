# Tài liệu hệ thống Found

Bắt đầu từ tài liệu phù hợp với công việc của bạn. Bộ tài liệu hiện hành gồm bảy file; nếu cài trên máy mới, đọc **05 — Cài đặt máy mới** trước. Phần kỹ thuật cốt lõi để viết báo cáo/bảo vệ nằm ở **06 — Đấu giá realtime và đồng thời**. ERD và toàn bộ chi tiết bảng nằm cùng một file cơ sở dữ liệu.

| Tài liệu                                                                    | Dành cho ai?                              | Nội dung                                                                             |
| --------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------ |
| [01 — Tổng quan](./01-TONG-QUAN.md)                                         | Người mới, giảng viên, người xem demo     | Website làm gì, ai dùng, luồng mua/bán và quy tắc tiền/cọc.                          |
| [02 — Chạy và phát triển](./02-PHAT-TRIEN.md)                               | Người nhận source                         | Cách chạy, cấu hình, tài khoản mẫu, cấu trúc Duck/MVC, sandbox và kiểm tra.          |
| [03 — API](./03-API.md)                                                     | Người nối giao diện hoặc kiểm tra Postman | Hợp đồng dữ liệu, ví dụ, quyền truy cập, 81 API và các sự kiện realtime.             |
| [04 — Cơ sở dữ liệu](./04-CO-SO-DU-LIEU.md)                                 | Người thiết kế, viết báo cáo, bảo trì DB  | Ảnh ERD, 24 bảng và toàn bộ trường, kiểu dữ liệu, ý nghĩa và liên kết.               |
| [05 — Cài đặt máy mới](./05-CAI-DAT-MAY-MOI.md)                             | Người mới nhận source, chưa có PostgreSQL | Cài công cụ, clone nhánh, chạy DB/BE bằng Docker, FE, tài khoản và lỗi thường gặp.   |
| [06 — Đấu giá realtime và đồng thời](./06-DAU-GIA-REALTIME-VA-DONG-THOI.md) | Người phát triển, viết báo cáo và bảo vệ  | Socket.IO, khóa DB, request đồng thời, hạn giờ, chống gửi trùng và phục hồi kết nối. |

| [07 — Phân công công việc](./07-PHAN-CONG-CONG-VIEC.md) | Nhóm thực hiện gồm 3 người | Chia feature, source, kiểm thử, báo cáo và trách nhiệm tích hợp. |

Bản Word đầy đủ: [04-CO-SO-DU-LIEU.docx](./04-CO-SO-DU-LIEU.docx).

**Phần cần đọc kỹ cho đồ án:** [06 — Đấu giá realtime và xử lý yêu cầu đồng thời](./06-DAU-GIA-REALTIME-VA-DONG-THOI.md). Có sơ đồ luồng, ví dụ hai người cùng trả giá, khóa DB, hạn giờ, chống gửi trùng, mất mạng, kiểm thử và đoạn tóm tắt để bảo vệ.

Ảnh dùng trong báo cáo: [PNG chất lượng cao](./assets/erd.png), [SVG phóng to không vỡ](./assets/erd.svg).

Để tránh hai repo có nội dung khác nhau, cập nhật tài liệu gốc tại BE/auctionweb123/Docs, rồi chạy npm.cmd run docs:sync trong server để chép bộ hiện hành sang repo FE. Có thể đổi thư mục Docs đích bằng FE_DOCUMENTATION_DIR.

Tài liệu cũ được [lưu lại tại đây](./_archive/README.md) để đối chiếu lịch sử, không dùng làm hướng dẫn hiện tại.
