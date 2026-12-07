/**
 * Giải thích tên bảng và cột bằng ngôn ngữ nghiệp vụ để tạo tài liệu DB cho người mới.
 */
export const tableOrder = [
  "users",
  "email_verification_tickets",
  "refresh_tokens",
  "auth_identities",
  "categories",
  "products",
  "product_images",
  "auctions",
  "bids",
  "watchlists",
  "auction_moderation_reviews",
  "auction_status_histories",
  "wallets",
  "deposits",
  "orders",
  "order_payment_confirmations",
  "order_delivery_events",
  "payments",
  "platform_fees",
  "payment_events",
  "wallet_transactions",
  "wallet_topups",
  "wallet_topup_events",
  "notifications",
];

export const tables = {
  platform_fees: {
    label: "Sổ phí sàn đã thu",
    group: "Tiền và đơn hàng",
    purpose:
      "Ghi phí người bán khi người mua xác nhận nhận hàng và đơn được giải ngân. Mỗi đơn chỉ một dòng; không phải ví của admin, không phải khoản phí thu thêm từ người mua.",
    important: ["order_id", "seller_id", "amount", "rate_bps", "created_at"],
    notes: [
      "Mặc định 500 basis points = 5% giá thắng, làm tròn VND 0,5 lên 1. Tiền thực nhận người bán + phí = tổng tiền đơn.",
      "Chỉ INSERT cùng transaction cộng tiền thực nhận/SALE và đổi HELD → RELEASED. Đơn chưa nhận hàng hoặc hủy/quá hạn không tạo phí; đơn đã giải ngân trước migration được giữ mức 0%, không truy thu.",
      "order_id UNIQUE chống thu trùng. Tổng amount của bảng mới là phí sàn đã thu; số phí tính sẵn ở orders trước giải ngân chỉ là dự kiến.",
    ],
  },
  order_payment_confirmations: {
    label: "Xác nhận email từng đơn thanh toán",
    group: "Tiền và đơn hàng",
    purpose:
      "Mỗi lần gửi link thanh toán tạo vé ngẫu nhiên chỉ xuất hiện trong email Firebase. BE lưu băm vé và gắn người mua, đơn, email, số tiền; email đã xác thực tài khoản không thay thế vé này.",
    important: ["order_id", "user_id", "expires_at", "verified_at", "consumed_at"],
    notes: [
      "Vé hết hạn tối đa 10 phút và không vượt hạn trả đơn; gửi lại thu hồi vé cũ.",
      "sent_at: Google đã nhận yêu cầu gửi, không bảo đảm thư đã vào inbox. verified_at chỉ ghi sau khi BE tiêu thụ mã EMAIL_SIGNIN và kiểm đúng UID/email. consumed_at ghi cùng transaction trả tiền hoặc khi thu hồi.",
      "Chỉ trả ví khi người dùng bấm; khóa đơn/ví và tiêu thụ vé cùng transaction chống trừ tiền trùng. Mã Firebase và vé thô không lưu DB/log hoặc trả từ API gửi thư.",
    ],
  },
  order_delivery_events: {
    label: "Lịch sử giao nhận đơn",
    group: "Tiền và đơn hàng",
    purpose:
      "Ghi người thực hiện và thời điểm cung cấp địa chỉ, gửi hàng hoặc xác nhận đã nhận. Chỉ các bên của đơn và quản trị viên được phép đối chiếu xem lịch sử.",
    important: ["status", "created_at"],
    notes: [
      "READY: đã có thông tin nhận; SHIPPED: người bán đã gửi; DELIVERED: người mua đã nhận.",
      "Lịch sử không thay chứng từ thanh toán. RECEIVE của người mua giải ngân nếu funds_status=HELD; cùng khóa đơn nên gọi lặp không cộng tiền hoặc ghi lịch sử trùng.",
    ],
  },
  email_verification_tickets: {
    label: "Vé xác thực email trước đăng nhập",
    group: "Tài khoản",
    purpose:
      "Cho tài khoản mới gửi/kiểm email khi chưa có phiên đăng nhập. Chỉ lưu băm của vé, hết hạn sau 30 phút; không dùng vé làm bearer token.",
    important: ["expires_at", "consumed_at"],
    notes: [
      "Sau email hợp lệ, mọi vé của tài khoản được đánh dấu đã dùng. Đăng nhập lại trước xác thực cấp vé mới thay vé cũ.",
    ],
  },
  users: {
    label: "Tài khoản",
    group: "Tài khoản",
    purpose:
      "Lưu người sử dụng hệ thống. Một người dùng thông thường có thể vừa mua vừa bán. Quản trị viên được duyệt phiên, xác minh tài khoản và xem báo cáo.",
    important: ["email", "role", "verified", "email_verified_at"],
    notes: [
      "USER là tài khoản mua/bán; ADMIN là quản trị viên.",
      "ACTIVE là đang hoạt động; BANNED là bị khóa.",
      "verified chỉ thể hiện việc quản trị viên đã xác minh thủ công, chưa phải định danh điện tử.",
    ],
  },
  refresh_tokens: {
    label: "Phiên đăng nhập",
    group: "Tài khoản",
    purpose:
      "Ghi nhận mỗi lần đăng nhập để máy chủ biết yêu cầu đang thuộc về tài khoản nào. Dù tên bảng là refresh_tokens, bản hiện tại dùng bảng này để lưu phiên bearer token; chưa có API cấp lại token riêng.",
    important: ["expires_at", "revoked_at"],
    notes: [
      "Chỉ lưu giá trị băm của token. Không lưu token đăng nhập nguyên bản.",
      "Khi đăng xuất, revoked_at được điền để phiên không còn sử dụng được.",
    ],
  },
  auth_identities: {
    label: "Liên kết tài khoản bên ngoài",
    group: "Tài khoản",
    purpose:
      "Liên kết Firebase UID và project với tài khoản nội bộ để xác thực quyền dùng email. Đăng nhập website vẫn dùng phiên BE hiện tại.",
    important: ["provider", "provider_user_id"],
    notes: [
      "Provider có dạng firebase:<projectId>; lần liên kết đầu yêu cầu mật khẩu tài khoản BE, không tự ghép theo email trùng.",
    ],
  },
  categories: {
    label: "Danh mục sản phẩm",
    group: "Sản phẩm",
    purpose:
      "Phân nhóm sản phẩm, ví dụ đồng hồ, máy ảnh hoặc đồ sưu tầm. Người bán chọn danh mục khi tạo sản phẩm; người xem dùng danh mục để lọc danh sách.",
    important: ["name", "is_active"],
  },
  products: {
    label: "Sản phẩm",
    group: "Sản phẩm",
    purpose:
      "Mô tả món hàng được bán: tên, tình trạng, câu chuyện, thông số và cách giao nhận. Giá và lịch đấu giá nằm ở bảng auctions để tách thông tin món hàng khỏi điều kiện của phiên.",
    important: ["name", "status", "quality_requested", "quality_verified"],
    notes: [
      "ACTIVE là sản phẩm đang sử dụng; ARCHIVED là đã lưu trữ.",
      "specifications chứa các thông số như chất liệu, kích thước, xuất xứ và phụ kiện.",
      "quality_requested chỉ là yêu cầu của người bán. Duyệt đăng bán không tự cấp tick; admin xác minh riêng mới đặt quality_verified=true và ghi người kiểm tra, thời điểm, ghi chú.",
      "Sửa sản phẩm xóa kết quả chất lượng cũ để kiểm tra lại. Sản phẩm cũ mặc định chưa xác minh; bộ lọc chất lượng chỉ lấy quality_verified=true.",
    ],
  },
  product_images: {
    label: "Ảnh sản phẩm",
    group: "Sản phẩm",
    purpose:
      "Mỗi dòng là một ảnh của sản phẩm. Một sản phẩm có thể có nhiều ảnh; số thứ tự giúp giao diện hiển thị ảnh đúng vị trí.",
    important: ["image_url", "sort_order"],
    notes: [
      "BE kiểm tra và ký upload ảnh lên Cloudinary; bảng lưu URL trả về và thứ tự hiển thị. Không lưu dữ liệu nhị phân hoặc khóa Cloudinary trong DB.",
    ],
  },
  auctions: {
    label: "Phiên đấu giá",
    group: "Đấu giá",
    purpose:
      "Lưu điều kiện bán và diễn biến hiện tại của một phiên: sản phẩm nào, bắt đầu/kết thúc khi nào, giá khởi điểm, bước giá, tiền cọc và người đang dẫn đầu.",
    important: ["current_price", "status", "approval_status"],
    notes: [
      "status: SCHEDULED = được lên lịch; ACTIVE = đang trả giá; ENDED = đã chốt; CANCELLED = đã hủy.",
      "approval_status độc lập với status: PENDING = chờ duyệt; APPROVED = đã duyệt; REJECTED = bị từ chối.",
      "Giao diện xét thêm thời gian và kết quả duyệt để hiển thị trạng thái thực tế.",
      "winner_id là người dẫn đầu trong lúc phiên diễn ra, và là người thắng sau khi chốt. Không có bid thì không có người thắng.",
      "Giá khởi điểm và bước giá phải lớn hơn 0; cọc từ 0 đến giá khởi điểm; giờ kết thúc phải sau giờ bắt đầu.",
    ],
  },
  bids: {
    label: "Lượt trả giá",
    group: "Đấu giá",
    purpose:
      "Ghi từng mức giá đã được máy chủ chấp nhận. Giá bị từ chối vì quá thấp, sai bước hoặc quá giờ không được ghi vào bảng này.",
    important: ["amount", "sequence"],
    notes: [
      "sequence xác định thứ tự DB cấp cho các lượt; có thể có khoảng trống nếu một giao dịch bị hủy.",
      "request_key giúp nhận ra cùng một lần gửi lại, tránh tạo hai lượt trả giá.",
    ],
  },
  watchlists: {
    label: "Phiên đã lưu",
    group: "Đấu giá",
    purpose:
      "Ghi phiên mà một tài khoản muốn theo dõi. Đây là dữ liệu lưu trên máy chủ nên còn tồn tại khi người dùng đăng nhập lại.",
    important: ["created_at"],
  },
  auction_moderation_reviews: {
    label: "Lịch sử duyệt phiên",
    group: "Đấu giá",
    purpose:
      "Lưu quyết định của quản trị viên đối với một phiên, người thực hiện và lý do. Người bán có thể xem ghi chú để biết vì sao sản phẩm được duyệt hoặc bị từ chối.",
    important: ["status", "reviewed_at"],
  },
  auction_status_histories: {
    label: "Lịch sử trạng thái phiên",
    group: "Đấu giá",
    purpose:
      "Lưu lần chuyển trạng thái do nghiệp vụ thực hiện, ví dụ phiên kết thúc hoặc bị hủy. Không phải mọi thay đổi giá đều tạo một dòng ở đây; giá được ghi trong bids.",
    important: ["from_status", "to_status"],
  },
  wallets: {
    label: "Ví nội bộ",
    group: "Tiền và đơn hàng",
    purpose:
      "Một tài khoản có một ví. Số dư khả dụng là tiền còn có thể sử dụng; tiền đang giữ là phần đã dành làm cọc cho các phiên.",
    important: ["balance", "locked"],
    notes: [
      "Ví dụ: có 1.000.000đ, đặt cọc 100.000đ thì balance còn 900.000đ và locked là 100.000đ. Tổng vẫn là 1.000.000đ.",
      "Cả balance và locked đều không được âm. Đây là ví thử nghiệm của đồ án.",
    ],
  },
  deposits: {
    label: "Khoản đặt cọc",
    group: "Tiền và đơn hàng",
    purpose:
      "Ghi số tiền một người đã giữ để tham gia một phiên. Một người chỉ có một khoản cọc cho mỗi phiên, kể cả khi bấm đăng ký nhiều lần.",
    important: ["amount", "status"],
    notes: [
      "HELD = đang giữ; REFUNDED = đã hoàn về ví; APPLIED = đã dùng để trả đơn thắng; FORFEITED = mất cọc do quá hạn.",
      "rules_version và rules_accepted_at ghi quy chế đã đồng ý khi tạo cọc mới. Dữ liệu cũ để trống, không tự giả định người dùng đã đồng ý.",
      "Hai cột xác nhận quy chế phải cùng có giá trị hoặc cùng để trống.",
    ],
  },
  orders: {
    label: "Đơn hàng sau đấu giá",
    group: "Tiền và đơn hàng",
    purpose:
      "Khi phiên kết thúc có người thắng, hệ thống tạo một đơn hàng gắn với đúng phiên đó. Đơn ghi người mua, người bán, giá thắng và hạn thanh toán.",
    important: ["total_amount", "status", "payment_deadline"],
    notes: [
      "PENDING_PAYMENT = chờ trả tiền; PAID = đã trả; EXPIRED = quá hạn. CANCELLED có trong kiểu dữ liệu dự phòng, hiện chưa có luồng hủy đơn trong UI.",
      "Đồ án cho người thắng 24 giờ để thanh toán. Một phiên có tối đa một đơn.",
      "delivery_status độc lập với status thanh toán. Chỉ giao nhận khi PAID; người mua nhập địa chỉ và nhận hàng, người bán gửi hàng. Khi RECEIVE, HELD chuyển RELEASED và cộng đúng giá thắng vào ví người bán trong cùng transaction.",
      "funds_status: NOT_PAID chưa trả; HELD đã trừ ví người mua nhưng hệ thống giữ; RELEASED đã cộng người bán. Đơn PAID từ trước migration được giữ RELEASED, không thu hồi hoặc cộng lần nữa.",
    ],
  },
  payments: {
    label: "Chứng từ thanh toán đơn",
    group: "Tiền và đơn hàng",
    purpose:
      "Ghi lần thanh toán cho đơn đấu giá. Bản hiện tại trả đơn bằng ví nội bộ; chứng từ này khác với yêu cầu nạp tiền từ VNPAY.",
    important: ["amount", "status"],
    notes: [
      "Luồng thanh toán ví thành công dùng payment_method=WALLET và provider=INTERNAL.",
      "Kiểu trạng thái có PENDING, SUCCESS, FAILED, CANCELLED, EXPIRED; luồng ví hiện tại ghi SUCCESS khi toàn bộ xử lý tiền đã thành công.",
    ],
  },
  payment_events: {
    label: "Sự kiện thanh toán đơn dự phòng",
    group: "Tiền và đơn hàng",
    purpose:
      "Bảng mở rộng để ghi sự kiện của chứng từ thanh toán đơn từ nhà cung cấp. Luồng VNPAY nạp ví hiện tại không ghi bảng này mà dùng wallet_topup_events.",
    important: ["event_type"],
    notes: ["Chưa có luồng thanh toán đơn trực tiếp qua cổng bên ngoài."],
  },
  wallet_transactions: {
    label: "Sổ giao dịch ví",
    group: "Tiền và đơn hàng",
    purpose:
      "Ghi lại vì sao tiền trong ví thay đổi. Nhờ bảng này có thể đối chiếu số dư với nạp tiền, giữ cọc, hoàn cọc, trả đơn và nhận tiền bán.",
    important: ["kind", "amount"],
    notes: [
      "amount là số tiền không âm; kind cho biết chiều và lý do thay đổi.",
      "TOPUP = nạp; DEPOSIT_HOLD = giữ cọc; DEPOSIT_REFUND = hoàn; PAYMENT = trả đơn; SALE = nhận tiền bán hoặc cọc được chuyển; FORFEIT = mất cọc.",
      "Một yêu cầu nạp online chỉ được liên kết tối đa một bút toán, nhằm ngăn cộng tiền hai lần.",
    ],
  },
  wallet_topups: {
    label: "Yêu cầu nạp ví online",
    group: "Nạp tiền",
    purpose:
      "Ghi mỗi yêu cầu nạp qua VNPAY Sandbox: số tiền, đường dẫn thanh toán, mã giao dịch và kết quả xác minh từ cổng.",
    important: ["amount", "status"],
    notes: [
      "PENDING = chờ cổng; SUCCESS = đã cộng ví; FAILED = thất bại; CANCELLED = hủy; EXPIRED = hết hạn trên hệ thống.",
      "Chỉ dùng VNPAY_SANDBOX; số tiền từ 5.000đ đến 100.000.000đ.",
      "Người dùng quay lại trang không làm tăng ví. Chỉ thông báo từ cổng có chữ ký hợp lệ mới được xử lý cộng tiền.",
    ],
  },
  wallet_topup_events: {
    label: "Thông báo nạp ví đã xác minh",
    group: "Nạp tiền",
    purpose:
      "Lưu thông báo từ cổng đã kiểm tra chữ ký để đối chiếu yêu cầu nạp tiền. Cùng một thông báo gửi lại không tạo thêm bản ghi giống hệt.",
    important: ["response_code", "created_at"],
    notes: [
      "payload lưu tham số xác minh, bỏ chữ ký. Không lưu dữ liệu thẻ ngân hàng trong bảng này.",
    ],
  },
  notifications: {
    label: "Thông báo cho tài khoản",
    group: "Tài khoản",
    purpose:
      "Lưu thông báo để người dùng xem lại, chẳng hạn bị vượt giá, thắng phiên, hoàn cọc, trả tiền hoặc nhận kết quả duyệt. Socket.IO báo cho giao diện biết khi có thông báo mới.",
    important: ["type", "read_at"],
  },
};

const common = {
  auction_reminders_enabled:
    "Bật/tắt nhắc trong web cho phiên đã lưu hoặc đã cọc; mặc định bật. Không phải đăng ký nhận SMS/email.",
  delivery_status:
    "Tiến độ giao nhận: AWAITING_DETAILS chờ địa chỉ, READY sẵn sàng giao, SHIPPED đang giao, DELIVERED đã nhận; độc lập với thanh toán.",
  recipient_name:
    "Tên người nhận do người mua cung cấp sau thanh toán; chỉ các bên của đơn và admin được xem.",
  recipient_phone:
    "Số điện thoại nhận hàng, không công khai trên sản phẩm và không có nghĩa đã xác thực SMS.",
  delivery_address:
    "Địa chỉ nhận hàng riêng của đơn, khác địa điểm giao nhận công khai dùng lọc bán kính.",
  carrier: "Tên đơn vị hoặc cách giao hàng do người bán nhập, có thể là giao trực tiếp.",
  tracking_code: "Mã vận đơn do người bán cung cấp, có thể để trống nếu giao trực tiếp.",
  shipped_at: "Thời điểm người bán xác nhận đã gửi hàng.",
  delivered_at: "Thời điểm người mua xác nhận đã nhận hàng.",
  actor_id: "Tài khoản thực hiện bước cập nhật giao nhận.",
  note: "Nội dung mô tả bước giao nhận đã ghi nhận.",
  id: "Mã riêng của bản ghi.",
  user_id: "Tài khoản sở hữu hoặc nhận bản ghi này.",
  auction_id: "Phiên đấu giá liên quan.",
  product_id: "Sản phẩm liên quan.",
  seller_id: "Tài khoản người bán.",
  buyer_id: "Tài khoản người mua thắng phiên.",
  category_id: "Danh mục của sản phẩm.",
  bidder_id: "Tài khoản đã trả giá.",
  reviewer_id: "Quản trị viên đưa ra quyết định duyệt.",
  order_id: "Đơn hàng được thanh toán.",
  payment_id: "Chứng từ thanh toán liên quan.",
  topup_id: "Yêu cầu nạp ví online liên quan.",
  created_at: "Thời điểm tạo bản ghi.",
  updated_at: "Thời điểm cập nhật gần nhất.",
  email: "Địa chỉ email dùng để đăng nhập.",
  password_hash: "Mật khẩu đã băm; không phải mật khẩu gốc.",
  full_name: "Tên hiển thị của người dùng.",
  phone: "Số điện thoại, có thể chưa khai báo.",
  avatar_url: "Đường dẫn ảnh đại diện.",
  role: "Vai trò USER hoặc ADMIN.",
  verified: "Đã được quản trị viên xác minh thủ công hay chưa.",
  email_verification_required:
    "Tài khoản đăng ký mới phải xác thực email trước login. Tài khoản cũ được giữ false; không đồng nghĩa email đã xác thực.",
  consumed_at: "Thời điểm vé email được kết thúc; vé đã dùng không được gọi API email tiếp.",
  email_verified_at:
    "Thời điểm BE xác nhận quyền dùng email từ token Firebase hợp lệ hoặc mã PASSWORD_RESET đã được Google chấp nhận; để trống nếu chưa xác thực. Không thay thế verified do admin duyệt.",
  password_reset_requested_at:
    "Lần yêu cầu email đặt lại mật khẩu gần nhất; dùng khoảng chờ 60 giây. Mã dùng một lần do Firebase quản lý, không lưu mã nguyên bản tại DB.",
  email_verification_requested_at:
    "Lần yêu cầu gửi xác thực gần nhất, dùng giới hạn gửi lại 60 giây. Không chứng minh thư đã gửi hoặc người dùng đã bấm link.",
  status: "Trạng thái của bản ghi; xem phần giải thích ngay dưới bảng.",
  token_hash: "Giá trị băm để kiểm tra token theo phạm vi của bảng; không lưu token nguyên bản.",
  expires_at: "Thời điểm hết hạn.",
  revoked_at: "Thời điểm thu hồi phiên khi đăng xuất.",
  provider: "Tên hệ thống cung cấp dịch vụ liên quan.",
  provider_user_id: "Mã người dùng do nhà cung cấp đăng nhập cấp.",
  name: "Tên để hiển thị trên giao diện.",
  slug: "Tên không dấu dùng làm định danh dễ đọc, ví dụ dong-ho.",
  description: "Nội dung mô tả chi tiết.",
  is_active: "Danh mục có đang được phép sử dụng hay không.",
  condition: "Tình trạng món hàng do người bán mô tả.",
  specifications: "Thông số sản phẩm dưới dạng dữ liệu JSON.",
  story: "Câu chuyện hoặc nguồn gốc người bán giới thiệu.",
  shipping_info: "Cách giao nhận và các thỏa thuận liên quan.",
  location_label: "Tên địa điểm giao nhận công khai do người bán chọn; sản phẩm cũ có thể chưa có.",
  latitude: "Vĩ độ địa điểm giao nhận, từ -90 đến 90; dùng để tìm theo bán kính.",
  longitude: "Kinh độ địa điểm giao nhận, từ -180 đến 180; đi cùng vĩ độ và tên địa điểm.",
  image_url: "Đường dẫn tới ảnh minh họa.",
  sort_order: "Thứ tự hiển thị ảnh; số nhỏ đứng trước.",
  starting_price: "Giá thấp nhất được phép trả cho lượt đầu.",
  current_price: "Giá khởi điểm khi chưa có bid; giá hợp lệ cao nhất khi đã có bid.",
  custom_increment: "Bước giá: khoảng tăng dùng để xác định mức trả giá hợp lệ.",
  deposit_amount: "Số tiền cọc cần giữ khi đăng ký phiên.",
  start_time: "Giờ bắt đầu nhận lượt trả giá.",
  end_time: "Giờ dừng nhận lượt trả giá.",
  approval_status: "Kết quả duyệt phiên, độc lập với trạng thái chạy của phiên.",
  winner_id: "Người dẫn đầu, hoặc người thắng khi phiên đã chốt.",
  amount: "Số tiền của nghiệp vụ này, tính bằng VND nguyên.",
  sequence: "Số thứ tự máy chủ cấp để sắp xếp các lượt trả giá.",
  request_key: "Mã của lần gửi yêu cầu; dùng lại khi thử lại cùng thao tác để tránh tạo trùng.",
  reason: "Lý do hoặc ghi chú của thao tác.",
  reviewed_at: "Thời điểm quản trị viên duyệt hoặc từ chối.",
  from_status: "Trạng thái trước khi chuyển.",
  to_status: "Trạng thái sau khi chuyển.",
  balance: "Tiền khả dụng, còn có thể dùng để đặt cọc hoặc trả đơn.",
  locked: "Tiền đang được giữ làm cọc, chưa thể chi cho việc khác.",
  rules_version: "Phiên bản quy chế người dùng đồng ý lúc đăng ký cọc mới.",
  rules_accepted_at: "Thời điểm ghi nhận sự đồng ý quy chế.",
  total_amount: "Giá thắng cần trả cho đơn, đã bao gồm phần cọc được khấu trừ.",
  payment_deadline: "Hạn cuối để trả tiền đơn thắng.",
  payment_method: "Cách thanh toán; hiện dùng WALLET cho đơn trả bằng ví.",
  provider_transaction_id: "Mã giao dịch do hệ thống thanh toán liên quan cấp.",
  paid_at: "Thời điểm hệ thống xác nhận đã thanh toán hoặc đã cộng ví.",
  provider_event_id: "Mã sự kiện do nhà cung cấp thanh toán đơn cấp.",
  event_type: "Loại sự kiện thanh toán đơn.",
  payload: "Dữ liệu chi tiết của sự kiện dưới dạng JSON.",
  kind: "Loại giao dịch, cho biết vì sao số tiền thay đổi.",
  merchant_ref: "Mã yêu cầu mà website gửi sang VNPAY.",
  checkout_url: "Đường dẫn thanh toán đã được máy chủ ký.",
  response_code: "Mã phản hồi do cổng thanh toán gửi.",
  bank_code: "Mã ngân hàng trong thông báo từ cổng.",
  event_key: "Mã băm nội dung thông báo để nhận biết thông báo gửi trùng.",
  type: "Loại thông báo, ví dụ bị vượt giá, thắng hoặc hoàn cọc.",
  title: "Tiêu đề ngắn của thông báo.",
  content: "Nội dung người dùng đọc được.",
  data: "Thông tin giúp mở đúng màn hình, ví dụ mã phiên hoặc mã đơn.",
  read_at: "Thời điểm đã đọc; để trống nghĩa là chưa đọc.",
};

/**
 * Trả mô tả cột và dừng tạo tài liệu nếu schema mới có cột chưa được giải thích.
 */
export function describeColumn(table, column) {
  const specific = {
    "products.quality_requested":
      "Người bán tích yêu cầu admin xác minh chất lượng; không chứng minh sản phẩm đã đạt chất lượng.",
    "products.quality_verified":
      "Chỉ true sau thao tác xác minh chất lượng riêng của admin. Duyệt đăng bán thông thường không cấp cờ này; là điều kiện hiển thị tick xanh/lọc chất lượng.",
    "products.quality_reviewed_at":
      "Lần admin kiểm tra chất lượng gần nhất, gồm xác minh hoặc từ chối/thu hồi; sửa sản phẩm đưa về trống.",
    "products.quality_reviewer_id":
      "User admin thực hiện kết quả chất lượng gần nhất; liên kết users, khác với người duyệt phiên đăng bán.",
    "products.quality_review_note":
      "Ghi chú kết quả xác minh chất lượng; sản phẩm được sửa phải kiểm lại, nên xóa ghi chú/kết quả cũ.",
    "orders.platform_fee_bps":
      "Tỷ lệ phí chốt theo đơn: 500 = 5%. Mặc định 500 cho đơn mới/chưa giải ngân; đơn đã giải ngân trước migration giữ 0.",
    "orders.platform_fee_amount":
      "Phí dự kiến bằng 5% giá thắng theo tỷ lệ chốt của đơn; PostgreSQL tự tính, làm tròn đến 1 VND; client không ghi đè. Chỉ được thu khi có bản ghi platform_fees lúc giải ngân.",
    "orders.seller_net_amount":
      "Tiền thực nhận của người bán = total_amount − platform_fee_amount; DB tự tính chính xác, không chấp nhận giá trị do client gửi.",
    "platform_fees.rate_bps":
      "Tỷ lệ phí đã áp dụng tại lúc giải ngân: 500 basis points tương đương 5%.",
    "platform_fees.amount":
      "Số tiền phí sàn thực tế đã thu từ phần tiền bán, không thu thêm người mua.",
    "orders.funds_status":
      "Trạng thái tiền đơn: NOT_PAID, HELD (hệ thống giữ), RELEASED (đã cộng ví người bán). Tách biệt tiền cọc wallets.locked.",
    "orders.funds_held_at": "Thời điểm người mua thanh toán và hệ thống bắt đầu giữ tổng tiền đơn.",
    "orders.funds_released_at":
      "Thời điểm giải ngân khi người mua nhận hàng. Đơn cũ được chuyển trạng thái RELEASED từ dữ liệu đã trả trước migration; mốc dùng updated_at cũ.",
    "order_payment_confirmations.email":
      "Email người mua tại lúc gửi; phải vẫn khớp tài khoản lúc trả tiền.",
    "order_payment_confirmations.amount":
      "Giá trị đơn lúc gửi; thay đổi số tiền làm vé mất hiệu lực.",
    "order_payment_confirmations.sent_at":
      "Google đã nhận yêu cầu gửi link; để trống nếu gửi lỗi/chưa gửi xong.",
    "order_payment_confirmations.verified_at":
      "BE đã tiêu thụ mã email Firebase và kiểm đúng UID liên kết; chưa chuyển tiền.",
    "order_delivery_events.order_id": "Đơn hàng có bước cập nhật giao nhận này.",
    "order_delivery_events.status": "Trạng thái sau bước cập nhật: READY, SHIPPED hoặc DELIVERED.",
    "categories.name": "Tên danh mục, ví dụ Đồng hồ.",
    "products.name": "Tên món hàng mà người bán đăng.",
    "wallet_topups.provider": "Luôn là VNPAY_SANDBOX trong phiên bản đồ án hiện tại.",
    "payments.provider": "INTERNAL khi thanh toán đơn bằng ví của website.",
    "wallet_topups.paid_at":
      "Thời điểm máy chủ xử lý IPN thành công và cộng tiền vào ví; không phải giờ trình duyệt quay về.",
    "payments.paid_at": "Thời điểm đơn được thanh toán bằng ví thành công.",
  };
  const text = specific[table + "." + column] || common[column];
  if (!text) throw new Error(`Chưa có mô tả cho ${table}.${column}`);
  return text;
}
