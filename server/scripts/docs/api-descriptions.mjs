/**
 * Mô tả địa chỉ API theo thao tác người dùng; dùng khi xuất danh sách API và chú thích controller.
 */
export const apiDescriptions = {
  "POST admin/auctions/:auctionId/quality":
    "Admin xác minh/thu hồi chất lượng sau duyệt đăng bán, chỉ khi người bán đã yêu cầu; ghi người kiểm, thời điểm, ghi chú và thông báo. Duyệt đăng không tự cấp tick.",
  "POST orders/:orderId/payment-email":
    "Gửi link EMAIL_SIGNIN Firebase cho từng đơn chờ trả: vé 10 phút gắn người mua/email/số tiền, không trả vé bí mật qua API. Gửi lại hủy link cũ, chờ 60 giây và tối đa 5 lượt/15 phút/tài khoản.",
  "POST orders/:orderId/payment-email/details":
    "Nhận token từ email trong body, kiểm quyền người mua và vé còn hạn, trả tên sản phẩm/số tiền/cọc/số dư/trạng thái xác nhận. Không tiêu thụ mã hoặc chuyển tiền.",
  "POST orders/:orderId/payment-email/confirm":
    "Nhận token và oobCode; BE tiêu thụ EMAIL_SIGNIN tại Google và kiểm chữ ký token/UID liên kết/email. Chỉ xác nhận vé của đúng đơn, chưa trừ ví; gọi lặp vé đã xác nhận không tiêu thụ mã lần nữa.",
  "POST auth/email/pending/prepare":
    "Vé email và mật khẩu cho tài khoản chưa đăng nhập; giữ lượt yêu cầu gửi email, không cấp bearer token.",
  "POST auth/email/pending/sync":
    "Kiểm token Firebase bằng vé email, cập nhật email và kết thúc vé sau xác thực; không tự login hoặc cấp admin verified.",
  "POST auth/password/forgot":
    "Yêu cầu Firebase gửi email đặt lại mật khẩu, trả cùng thông điệp cho email có/không tồn tại; giới hạn gửi lại và chống thử dồn.",
  "POST auth/password/reset":
    "Kiểm và tiêu thụ mã PASSWORD_RESET của Firebase, xác nhận UID/project, đổi mật khẩu băm BE và thu hồi mọi phiên cũ; không tự cấp admin verified.",
  "GET auth/email/config":
    "Đọc trạng thái Firebase, project ID và thời gian chờ gửi lại; không trả khóa bí mật.",
  "POST auth/email/prepare":
    "Kiểm mật khẩu hiện tại và giữ lượt yêu cầu gửi xác thực email, giới hạn 60 giây/tài khoản; thư được Firebase SDK gửi.",
  "POST auth/email/sync":
    "BE kiểm chữ ký/audience/issuer/hạn của Firebase ID token, email và UID liên kết; chỉ cập nhật emailVerified khi token đã xác thực email. Không tự đổi admin verified.",
  "PATCH auctions/:auctionId/listing":
    "Người bán sửa toàn bộ sản phẩm, ảnh, địa điểm và điều kiện phiên chưa mở/chưa có cọc hoặc bid; luôn đưa về chờ duyệt lại.",
  "GET orders/:orderId/delivery":
    "Các bên của đơn và admin đọc thông tin nhận/gửi hàng cùng lịch sử; không công khai địa chỉ.",
  "POST orders/:orderId/delivery":
    "Sau thanh toán: người mua ADDRESS/RECEIVE; người bán SHIP. RECEIVE giải ngân HELD: cộng tiền thực nhận sau phí 5%, ghi SALE và platform_fees cùng transaction. Người mua không trả thêm; đơn cũ RELEASED không cộng hoặc thu lại.",
  "GET locations/reverse":
    "Tra tên khu vực gần vị trí GPS, giữ nguyên tọa độ gốc để lọc khoảng cách; không ghi DB.",
  "GET locations/search":
    "Tra địa điểm theo tên khi người dùng bấm tìm, trả nhãn và tọa độ từ OpenStreetMap.",
  "GET uploads/config": "Kiểm tra upload đã cấu hình và giới hạn ảnh; không trả khóa Cloudinary.",
  "POST uploads/images":
    "Upload một ảnh JPG/PNG/WebP tối đa 5 MB từ máy, cần đăng nhập; trả URL Cloudinary.",
  "POST auth/register":
    "Tạo tài khoản/ví và trả verificationToken giới hạn quyền; không trả token đăng nhập trước xác thực email.",
  "POST auth/login":
    "Kiểm email/mật khẩu; tài khoản mới chưa xác thực nhận vé email, chỉ người đã đủ điều kiện mới nhận token phiên.",
  "GET auth/me": "Lấy thông tin tài khoản đang đăng nhập.",
  "POST auth/logout": "Thu hồi phiên đăng nhập hiện tại.",
  "POST auth/profile":
    "Cập nhật fullName và tùy chọn remindersEnabled (boolean) của chính người đang đăng nhập.",
  "GET auctions/rules": "Công bố phương thức và phiên bản quy chế hiện hành.",
  "GET auctions/:auctionId/result":
    "Công bố kết quả sau khi phiên đã chốt; dùng mã người tham gia.",
  "GET auctions": "Tìm, lọc và phân trang các phiên đã được duyệt.",
  "POST auctions": "Đăng sản phẩm cùng phiên mới để chờ duyệt; hỗ trợ input productId của API gốc.",
  "GET auctions/:auctionId":
    "Xem chi tiết sản phẩm, giá, lịch sử và thông tin tham gia của người xem.",
  "GET auctions/:auctionId/bids":
    "Xem lịch sử những lượt trả giá đã được chấp nhận, có phân trang.",
  "POST auctions/:auctionId/join":
    "Xác nhận quy chế và giữ cọc cho phiên đã duyệt, kể cả trước giờ mở.",
  "POST auctions/:auctionId/bids": "Kiểm tra và ghi một lượt trả giá; chống ghi trùng khi gửi lại.",
  "POST auctions/:auctionId/cancel": "Hủy phiên đủ điều kiện và hoàn các khoản cọc đang giữ.",
  "PATCH auctions/:auctionId/cancel": "Đường dẫn tương thích để hủy phiên, cùng quy tắc hoàn cọc.",
  "PATCH auctions/:auctionId": "Sửa phiên chưa mở và chưa có cọc/bid; đưa về chờ duyệt lại.",
  "GET me/auctions": "Xem những phiên do chính tài khoản đăng bán.",
  "GET me/bids": "Xem các lượt trả giá gần nhất của chính tài khoản.",
  "GET admin/reports/auctions":
    "Lọc kết quả phiên và tổng hợp giá thắng, đơn trả tiền và tình hình cọc.",
  "GET admin/reports/auctions.csv": "Tải báo cáo theo bộ lọc thành CSV UTF-8, tối đa 5.000 phiên.",
  "GET admin/auctions":
    "Có query page/search/approval/time: tìm/lọc/phân trang toàn DB, trả items và pagination. Không query giữ mảng 100 phiên gần nhất cho client cũ.",
  "GET admin/auctions/pending": "Xem danh sách phiên chờ quản trị viên duyệt.",
  "GET admin/auctions/:auctionId": "Xem thông tin một phiên trong màn quản trị.",
  "POST admin/auctions/:auctionId/review":
    "Duyệt hoặc từ chối phiên kèm lý do, thông báo cho người bán.",
  "PATCH admin/auctions/:auctionId/moderation":
    "Đường dẫn tương thích của thao tác duyệt/từ chối phiên.",
  "GET admin/users":
    "Có query page/search/verified: tìm tên/email và phân trang toàn DB. Không query giữ mảng 100 tài khoản gần nhất cho client cũ.",
  "POST admin/users/:userId/verify":
    "Xác nhận hoặc gỡ trạng thái đã xác minh thủ công của tài khoản.",
  "GET admin/stats": "Xem số tài khoản/phiên/bid và doanh số các đơn đã thanh toán.",
  "GET wallet": "Xem số dư khả dụng, tiền đang giữ và lịch sử ví của chính tài khoản.",
  "POST wallet/topups": "Nạp tiền giả vào ví khi chế độ nạp demo được bật.",
  "GET me/deposits": "Xem các khoản đặt cọc và trạng thái giữ/hoàn/khấu trừ/mất cọc.",
  "GET me/participations": "Xem các phiên mà chính tài khoản đã đăng ký cọc.",
  "GET orders": "Xem đơn mua và đơn bán của chính tài khoản.",
  "GET orders/:orderId": "Xem một đơn hàng nếu có quyền truy cập.",
  "POST orders/:orderId/pay":
    "Bắt buộc vé email đúng đơn; khóa đơn/ví, khấu trừ cọc và số tiền còn lại, tiêu thụ vé, ghi PAID/funds_status=HELD. Chưa cộng ví người bán. Gọi lại PAID không trừ thêm; RECEIVE mới giải ngân.",
  "GET notifications": "Xem thông báo của chính tài khoản, phân trang và số chưa đọc.",
  "POST notifications/read": "Đánh dấu một thông báo đã đọc; body rỗng để đánh dấu tất cả.",
  "PATCH notifications/read-all": "Đường dẫn tương thích để đánh dấu tất cả thông báo đã đọc.",
  "PATCH notifications/:notificationId/read":
    "Đường dẫn tương thích để đánh dấu một thông báo đã đọc.",
  "GET watchlist": "Xem danh sách phiên mà chính tài khoản đã lưu.",
  "POST watchlist": "Thêm/bỏ lưu một phiên bằng auctionId và saved.",
  "POST watchlist/:auctionId": "Đường dẫn tương thích để thêm một phiên vào danh sách lưu.",
  "DELETE watchlist/:auctionId": "Bỏ lưu một phiên khỏi danh sách của chính tài khoản.",
  "GET wallet/payment-methods": "Cho biết nạp demo và VNPAY Sandbox đã được bật/cấu hình hay chưa.",
  "GET wallet/topups/online": "Xem 100 yêu cầu nạp online gần nhất của chính tài khoản.",
  "POST wallet/topups/online": "Tạo yêu cầu nạp VNPAY Sandbox và trả đường dẫn thanh toán đã ký.",
  "GET wallet/topups/online/:topupId":
    "Xem chi tiết yêu cầu nạp nếu là chủ sở hữu hoặc quản trị viên.",
  "GET payments/vnpay/ipn":
    "Nhận IPN; kiểm chữ ký và số tiền trước khi cộng ví trong giao dịch DB.",
  "GET payments/vnpay/return":
    "Nhận trình duyệt quay về từ cổng, điều hướng về ví; không cộng tiền.",
  "GET admin/topups": "Xem 200 yêu cầu nạp online gần nhất để đối chiếu.",
  "GET health": "Kiểm tra API và khả năng kết nối cơ sở dữ liệu.",
  "GET categories": "Lấy danh mục đang dùng cho form và bộ lọc.",
  "GET categories/:categoryId": "Xem chi tiết một danh mục.",
  "POST categories": "Quản trị viên tạo danh mục sản phẩm.",
  "PATCH categories/:categoryId": "Quản trị viên cập nhật danh mục.",
  "GET products": "Tra cứu sản phẩm theo API quản lý sản phẩm gốc.",
  "GET products/:productId": "Xem sản phẩm theo mã sản phẩm, khác với mã phiên đấu giá.",
  "POST products": "Tạo riêng sản phẩm theo API gốc trước khi tạo phiên bằng productId.",
  "PATCH products/:productId": "Sửa sản phẩm nếu có quyền và không bị khóa bởi phiên liên quan.",
  "GET users/:userId": "Xem hồ sơ công khai được phép hiển thị của một người dùng.",
  "GET payments/:paymentId": "Xem chứng từ thanh toán nếu có quyền truy cập.",
  "GET bids/auctions/:auctionId": "Đường dẫn tương thích của lịch sử trả giá công khai.",
  "POST bids/auctions/:auctionId": "Đường dẫn tương thích để trả giá; vẫn yêu cầu xác minh và cọc.",
};

export const accessDescriptions = {
  public: "Không cần đăng nhập",
  optional: "Khách được xem; đăng nhập để có thông tin riêng",
  user: "Cần đăng nhập; có thể có thêm kiểm tra chủ sở hữu",
  admin: "Chỉ quản trị viên",
};

/**
 * Nhóm API theo mục đích để người đọc không phải tìm trong một danh sách dài.
 */
export function apiGroup(path) {
  if (path.startsWith("auth/")) return "Tài khoản và đăng nhập";
  if (path.startsWith("admin/")) return "Quản trị và báo cáo";
  if (
    path.startsWith("wallet") ||
    path === "me/deposits" ||
    path === "me/participations" ||
    path.startsWith("payments/vnpay/")
  )
    return "Ví, cọc và nạp tiền";
  if (path.startsWith("orders") || path.startsWith("payments/")) return "Đơn và thanh toán";
  if (path.startsWith("notifications") || path.startsWith("watchlist"))
    return "Thông báo và danh sách đã lưu";
  return "Sản phẩm và đấu giá";
}
