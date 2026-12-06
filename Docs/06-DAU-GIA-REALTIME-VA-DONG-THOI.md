# Đấu giá thời gian thực và xử lý yêu cầu đồng thời

Đây là phần kỹ thuật cốt lõi của đồ án: vì sao nhiều người cùng trả giá vẫn có kết quả nhất quán và vì sao các màn hình cập nhật gần như ngay lập tức. Tài liệu mô tả cách source hiện tại đang làm, có ví dụ và các điểm cần trình bày khi bảo vệ.

## 1. Năm ý quan trọng nhất

1. **HTTP API nhận lượt trả giá.** Người dùng bấm xác nhận thì FE gọi `POST /api/auctions/:auctionId/bids`; không gửi thao tác trả giá bằng sự kiện Socket.IO.
2. **PostgreSQL quyết định lượt hợp lệ.** BE khóa dòng phiên, đọc lại giá/điều kiện trong transaction rồi mới ghi. Socket.IO không chọn người thắng.
3. **Thứ tự DB chấp nhận là thứ tự có hiệu lực.** Không dùng giờ bấm trên máy người dùng, cũng không cam kết request tới Express trước luôn lấy được khóa trước.
4. **Chỉ phát cập nhật sau commit.** Màn hình không được coi thao tác chưa lưu thành công là một lượt đã được chấp nhận.
5. **Mất mạng không có nghĩa đã thất bại.** FE có thể mất phản hồi dù DB đã ghi; cần dùng lại mã yêu cầu cũ để kiểm tra và tránh ghi hai lần.

## 2. Socket.IO và HTTP mỗi phần làm gì?

| Thành phần       | Vai trò trong dự án                                                                          |
| ---------------- | -------------------------------------------------------------------------------------------- |
| HTTP API Express | Xác thực người gửi, nhận giá, kiểm tra dữ liệu và trả thành công/lỗi của từng thao tác.      |
| PostgreSQL       | Lưu phiên, lượt trả giá và tiền; khóa và transaction bảo vệ các thay đổi liên quan.          |
| Socket.IO        | Duy trì kết nối với FE và gửi tín hiệu khi phiên/thông báo có thay đổi.                      |
| React            | Nhận dữ liệu bid qua socket để cập nhật giá/lịch sử; dùng API khi mở trang hoặc cần đồng bộ. |
| Worker           | Chốt các phiên đến hạn, xử lý đơn quá hạn và nhắc lịch khi tiến trình BE đang chạy.          |

Socket.IO dùng được WebSocket và có cơ chế HTTP long-polling khi cần. Source không ép chỉ dùng WebSocket. Vì vậy, khi viết báo cáo có thể ghi “Socket.IO phục vụ cập nhật thời gian thực, hỗ trợ WebSocket”, tránh mô tả thành một WebSocket thuần tự viết.

### Luồng một lượt trả giá

```mermaid
sequenceDiagram
    participant A as FE người trả giá
    participant API as Express API
    participant DB as PostgreSQL
    participant IO as Socket.IO
    participant B as FE người đang xem
    A->>API: POST bid: amount và requestKey
    API->>API: Xác thực và kiểm tra dữ liệu
    API->>DB: Mở transaction, lấy khóa dòng phiên
    DB-->>API: Giá và trạng thái mới nhất sau khi chờ khóa
    API->>DB: Kiểm tra yêu cầu trùng, cọc, giá và giờ
    alt Giá còn hợp lệ và chưa hết giờ ghi nhận
        API->>DB: Ghi bid, cập nhật giá/người dẫn đầu
        API->>DB: Commit transaction
        DB-->>API: Đã commit, giải phóng khóa
        API->>IO: auction:updated với giá, bid và phiên bản
        IO-->>A: Dữ liệu bid đã commit
        IO-->>B: Dữ liệu bid đã commit
        API-->>A: HTTP 201 với bid được chấp nhận
        B->>B: Kiểm tra phiên bản, cập nhật giá và lịch sử
        opt Thiếu sự kiện hoặc chưa có snapshot
            B->>API: GET chi tiết phiên để đồng bộ
            API->>DB: Đọc snapshot nhất quán
            API-->>B: Dữ liệu đầy đủ
        end
    else Không còn hợp lệ
        API->>DB: Rollback transaction
        API-->>A: HTTP 403, 409 hoặc lỗi phù hợp
    end
```

Biểu đồ thể hiện thứ tự xử lý logic. Tín hiệu Socket.IO và phản hồi HTTP đi qua hai kênh khác nhau nên màn hình không được giả định chúng luôn tới theo cùng một thứ tự. Điều bắt buộc là commit đã thành công trước khi BE phát tín hiệu phiên.

## 3. Một request được kiểm tra theo thứ tự nào?

Trong source, controller `placeVerifiedBid` nhận body gồm `amount` và `requestKey`, service gọi hàm `bid` trong repository. Tài khoản và quyền được kiểm tra ở BE, không tin userId/role tự khai trong body.

Hàm `bid` xử lý như sau:

1. Tài khoản phải đã được xác minh.
2. Lấy một connection từ pool, mở transaction và khóa dòng phiên cần xử lý.
3. Tìm lượt đã ghi với cùng người gửi và requestKey. Cùng phiên/cùng số tiền thì trả lại kết quả cũ; khác nội dung thì từ chối.
4. Kiểm tra phiên đã duyệt, đang trong giờ mở và chưa kết thúc/hủy.
5. Chặn người bán tự trả giá; người mua phải có cọc trạng thái HELD cho phiên.
6. Tính giá tối thiểu từ dữ liệu hiện tại và kiểm tra đúng bước giá.
7. Kiểm tra giờ DB một lần nữa ngay tại thao tác ghi bid; chỉ ghi nếu còn trước giờ kết thúc.
8. Cập nhật giá hiện tại, người dẫn đầu và trạng thái phiên. Nếu đổi người dẫn đầu, ghi thông báo bị vượt giá cho người trước.
9. Commit tất cả thay đổi; sau đó mới phát tín hiệu cho các màn hình.

Nếu có lỗi trước commit, toàn bộ thay đổi trong transaction bị rollback. Không được có tình trạng đã ghi bid nhưng giá hiện tại chưa đổi do một phần thao tác bị bỏ dở.

**Đặt cọc là thao tác riêng:** tiền được giữ khi gọi API join. Mỗi lần trả giá không trừ thêm toàn bộ số tiền vừa nhập khỏi ví. Thanh toán giá thắng được xử lý ở luồng đơn hàng sau khi chốt phiên.

## 4. Vì sao hai người trả giá cùng lúc không ghi đè nhau?

### 4.1. Khóa dòng phiên

`lockAuction` dùng khóa `FOR UPDATE OF a` trên dòng trong bảng auctions. Khóa được giữ đến khi transaction commit hoặc rollback. Các thao tác cạnh tranh cùng khóa dòng này phải chờ nhau; request sau phải kiểm tra trên giá vừa được transaction trước lưu lại.

Ví dụ dễ hiểu: mỗi phiên có một hồ sơ quyết định giá. Nhiều người có thể gửi yêu cầu cùng lúc, nhưng tại bước sửa hồ sơ đó chỉ một transaction được giữ khóa tương ứng. Không có một biến JavaScript chung nào được dùng làm khóa quyết định giá.

Khóa dòng không khóa toàn bộ website. Các phiên khác nhau có thể được xử lý đồng thời; vẫn có thể phải chờ connection hoặc các tài nguyên chung khác. Pool `pg` trong database.js dùng cho luồng này đặt tối đa 20 connection trên mỗi tiến trình; Prisma có adapter/kết nối riêng. Con số 20 không phải giới hạn tổng người dùng hoặc socket mở website.

Nguồn cơ chế khóa: [PostgreSQL 17 — row-level locks](https://www.postgresql.org/docs/17/explicit-locking.html#LOCKING-ROWS).

### 4.2. Ví dụ hai người trả cùng một mức

Giả sử phiên đã có bid, giá hiện tại 1.000.000đ, bước giá 50.000đ. A và B đều xác nhận 1.050.000đ; trong ví dụ này A là transaction lấy được khóa trước.

| Bước | A                                          | B                                                         |
| ---- | ------------------------------------------ | --------------------------------------------------------- |
| 1    | Lấy được khóa phiên.                       | Gửi request, chờ khóa cùng phiên.                         |
| 2    | Đọc giá 1.000.000đ; mức 1.050.000đ hợp lệ. | Chưa được dùng giá cũ để quyết định ghi.                  |
| 3    | Ghi bid, cập nhật giá 1.050.000đ, commit.  | Sau khi A nhả khóa mới tiếp tục đọc dữ liệu.              |
| 4    | Đã được ghi nhận.                          | Đọc giá mới; tối thiểu lúc này là 1.100.000đ.             |
| 5    | Màn hình đồng bộ giá mới.                  | Mức 1.050.000đ không còn hợp lệ; nhận 409 và xem lại giá. |

Kết quả chỉ có một bid ở mức 1.050.000đ cho lượt cạnh tranh này. B không tự động được nâng thành 1.100.000đ; người mua phải xem và xác nhận lại mức mới.

Nếu B đã xác nhận 1.100.000đ, sau A vẫn còn thời gian và mức này còn hợp lệ, cả A lẫn B có thể được nhận lần lượt. Khi đó B dẫn đầu ở 1.100.000đ. Không phải cứ hai request đồng thời thì luôn phải loại một request.

### 4.3. “Ai bấm trước” được hiểu chính xác thế nào?

Giờ bấm ở trình duyệt bị ảnh hưởng bởi đồng hồ thiết bị, mạng, proxy và thời gian chờ connection/khóa. Hệ thống chọn **lượt còn hợp lệ được DB chấp nhận theo thứ tự xử lý trên dòng phiên**. Không cam kết FIFO tuyệt đối theo giờ đến Express và không so sánh timestamp do client tự gửi.

Trường `bids.sequence` được cấp khi ghi để sắp lịch sử đã được chấp nhận. Sequence tăng trên bảng bids, không phải số thứ tự riêng bắt đầu từ 1 cho từng phiên; có thể có khoảng trống do transaction thất bại. Khóa và kiểm tra giá tạo sự nhất quán; chỉ thêm một cột sequence sẽ không tự giải quyết cạnh tranh.

## 5. Bước giá và cách tính tiền

Một mức giá hợp lệ phải đồng thời thỏa hai điều kiện:

- Là giá khởi điểm cộng số nguyên không âm lần bước giá.
- Khi đã có bid, cao hơn giá hiện tại ít nhất một bước. Khi chưa có bid, mức đầu tiên có thể bằng giá khởi điểm hoặc cao hơn nếu đúng bước.

Ví dụ giá khởi điểm 105.000đ, bước 10.000đ: các mức 105.000, 115.000, 125.000 là đúng bước; 110.000 không đúng, dù là số tiền tròn. FE và BE cùng kiểm tra, nhưng BE vẫn kiểm lại sau khi lấy khóa vì giá có thể đã đổi.

API dùng chuỗi số nguyên VND, ví dụ `"1050000"`. Logic so sánh/tính bước tại BE dùng BigInt; PostgreSQL lưu tiền bằng numeric không có phần thập phân. Dấu chấm phân cách hàng nghìn chỉ phục vụ hiển thị, không gửi trong amount.

## 6. Những giây cuối và nguồn thời gian

Điều kiện nhận lượt mới là **start_time ≤ giờ DB < end_time**. Đúng bằng giờ kết thúc đã không còn được nhận. Phiên đóng theo giờ cố định, không tự gia hạn khi có lượt ở giây cuối.

BE dùng `clock_timestamp()` để kiểm tra thời gian thực tế tại DB. `now()` trong PostgreSQL cố định theo thời điểm bắt đầu transaction nên không phù hợp làm phép kiểm cuối cho một request đã chờ khóa lâu. [Giải thích các hàm thời gian PostgreSQL](https://www.postgresql.org/docs/17/functions-datetime.html#FUNCTIONS-DATETIME-CURRENT).

| Tình huống, ví dụ kết thúc 20:00:00                             | Cách xử lý                                                                                                                             |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Request đến trước hạn nhưng chờ khóa đến 20:00:00.010           | Từ chối khi kiểm tra lại thời gian. Việc tới API sớm không giữ chỗ trả giá.                                                            |
| Kiểm tra ban đầu còn giờ nhưng đến thao tác ghi đã hết hạn      | Điều kiện thời gian tại thao tác ghi không cho tạo bid; transaction thất bại.                                                          |
| Bid được ghi lúc 19:59:59.998, commit hoàn tất lúc 20:00:00.003 | Có thể hợp lệ: hạn được kiểm tại thời điểm DB ghi nhận, không phải giờ HTTP response tới FE. Chỉ được công nhận nếu commit thành công. |
| Máy người mua chỉnh đồng hồ hoặc countdown lệch                 | Không đổi kết quả kiểm tra tại DB.                                                                                                     |

FE lấy `serverTime` trong snapshot để ước lượng lệch đồng hồ, sau đó cập nhật countdown mỗi 250 ms tại phòng chi tiết. Cách ước lượng này vẫn chịu độ trễ mạng; countdown giúp hiển thị, không có quyền quyết định một bid hợp lệ.

## 7. Chống gửi trùng bằng requestKey

FE tạo UUID cho một thao tác đã xác nhận. Khóa duy nhất `(bidder_id, request_key)` và kiểm tra trong transaction giúp BE nhận ra cùng lượt gửi lại.

Ví dụ A gửi 1.050.000đ với mã K. DB commit thành công nhưng mạng rớt trước khi A nhận HTTP response. Khi A kiểm tra lại **cùng K, cùng phiên, cùng số tiền**, BE tìm bid cũ và trả kết quả đó, không tạo bid thứ hai. Tài khoản vẫn cần token và trạng thái xác minh hợp lệ để gọi API.

| Thao tác                                | Quy tắc                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------ |
| Xác nhận một giá mới                    | Tạo requestKey mới.                                                      |
| Mất phản hồi, muốn kiểm tra cùng lượt   | Giữ lại requestKey và amount cũ.                                         |
| Dùng mã cũ cho mức tiền hoặc phiên khác | BE từ chối 409.                                                          |
| Người khác dùng cùng UUID               | Không đại diện cho A; khóa chống trùng gắn với bidder_id do BE xác định. |

Trong FE hiện tại, attempt lưu ở ref của tab. Khi lỗi không có HTTP status, FE giữ mã và hiện “Kiểm tra lại lượt đã gửi”. Khi người dùng sửa giá, FE bỏ attempt cũ để thao tác sau có mã mới. Các lỗi có HTTP status làm FE bỏ attempt; không có cơ chế tự gửi lại vô hạn. Attempt chưa được lưu bền qua reload/đóng tab: khi đã tải lại trang, nên xem lịch sử/trạng thái từ BE thay vì coi mã cũ còn được giữ.

BE tìm bid cũ trước khi kiểm tra lại giờ mở. Vì vậy một lượt đã được nhận có thể được xác nhận lại sau khi phiên đóng; đó là đọc kết quả cũ, không phải chấp nhận một giá mới sau hạn.

## 8. Room và sự kiện Socket.IO đang dùng

Room gom các socket cần nhận cùng loại cập nhật. Dự án có hai nhóm: phòng phiên `auction:<auctionId>` và phòng tài khoản `user:<userId>`. [Khái niệm room trong Socket.IO](https://socket.io/docs/v4/rooms/).

| Chiều   | Sự kiện/phòng             | Nội dung và cách dùng                                                         |
| ------- | ------------------------- | ----------------------------------------------------------------------------- |
| FE → BE | auction:join, UUID phiên  | BE cho socket theo dõi phòng phiên. Tối đa 20 phiên/socket; UUID phải hợp lệ. |
| FE → BE | auction:leave, UUID phiên | Ngừng theo dõi phòng đó.                                                      |
| BE → FE | auction:updated           | Bid mang giá, một lượt mới và phiên bản; thay đổi khác chỉ báo đọc lại API.   |
| BE → FE | notifications:changed     | Gửi vào phòng tài khoản đã xác thực, yêu cầu đọc lại thông báo.               |

Socket có token được kiểm tra ở handshake; BE tự lấy userId để vào phòng riêng, không nhận userId tự khai từ client. Khách có thể theo dõi tín hiệu phòng phiên nhưng các API vẫn kiểm tra quyền đọc và quyền thao tác. Tham gia room không đồng nghĩa đã đặt cọc, đủ quyền trả giá hoặc được xem nội dung chờ duyệt.

CORS/allowRequest dùng danh sách origin được cấu hình; mỗi message socket giới hạn 4.096 byte. Các kiểm tra này không thay thế xác thực/kiểm tra nghiệp vụ trên HTTP API.

### 8.1. Hợp đồng cập nhật bid trực tiếp

Sau khi một bid mới commit, auction:updated có các trường:

| Trường                        | Ý nghĩa                                                                                                        |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------- |
| auctionId, serverTime         | Phiên được cập nhật và thời gian phát tại BE.                                                                  |
| kind = bid, schemaVersion = 1 | Phân biệt bản cập nhật giá với tín hiệu thay đổi chung và phiên bản hợp đồng payload.                          |
| bidVersion, bidCount          | Cùng bằng số lượt đã được chấp nhận của phiên tại transaction vừa commit.                                      |
| currentPrice, nextMinimum     | Giá mới và mức tối thiểu tiếp theo, chuỗi số nguyên VND.                                                       |
| leaderKey                     | Mã ẩn danh đầy đủ theo từng phiên để FE xác định người đang dẫn đầu. Không phải userId hoặc quyền truy cập.    |
| bid                           | Chỉ gồm id, amount, sequence, created_at, bidder_label; không gồm bidder_id, request_key, email, thông tin ví. |

Dữ liệu event được tạo khi còn giữ khóa phiên rồi mới phát sau commit. Gửi lại cùng requestKey chỉ trả bid cũ, không phát lại như một bid mới. Snapshot API có viewerBidderKey của người đang xem để so với leaderKey và cập nhật nhãn “Bạn đang dẫn đầu”; đây chỉ là trạng thái hiển thị, mọi quyền vẫn do BE kiểm tra.

### 8.2. Cách FE nhận ra trùng, thiếu hoặc sai thứ tự

Giả sử snapshot đang có 5 lượt:

- Nhận bidVersion = 6: áp dụng trực tiếp giá, mức tiếp theo, số lượt, nhãn dẫn đầu và thêm bid vào đầu lịch sử. Giữ tối đa 20 bid mới nhất trong snapshot; trang đầu hiển thị 10 dòng.
- Nhận lại 6 hoặc nhận 4 sau đó: bỏ qua, không nhân đôi lịch sử và không hạ giá.
- Đang ở 5 nhưng nhận 7: biết chưa có đủ dữ liệu, gọi API để lấy snapshot thay vì giả định lịch sử đầy đủ.
- Chưa có snapshot, payload chưa hỗ trợ hoặc phiên đã kết thúc nhưng nhận bid mới: đồng bộ API.

bidVersion dùng số lượt của riêng phiên, khác với bids.sequence tăng trên toàn bảng và được phép nhảy số. Nó chỉ đánh số **luồng bid**, không phải phiên bản chung cho duyệt sản phẩm, tiền cọc, đơn hàng hoặc chốt phiên. Các thay đổi đó tiếp tục dùng tín hiệu đọc lại API.

Trang catalog vẫn đọc lại danh sách khi có sự kiện vì giá mới có thể làm thay đổi bộ lọc, thứ tự và phân trang. Không tự sửa một thẻ rồi bỏ qua việc món hàng có còn thuộc kết quả tìm kiếm hay không.

## 9. Vì sao phải phát sau commit và vẫn giữ snapshot?

Nếu phát trước khi DB lưu xong, người xem có thể thấy một mức giá mà sau đó transaction rollback. Source tránh việc đó bằng hai cách:

- `bid()` chờ hàm transaction hoàn tất rồi mới gọi publishAuction.
- Các thông báo tài khoản được ghi trong transaction; helper transaction chỉ phát notifications:changed sau khi commit.

Với bid liên tiếp, FE áp dụng dữ liệu công khai đã commit ngay từ event, không cần GET chi tiết hay trang lịch sử đầu tiên sau mỗi lượt của người khác. Khi mở trang, mất sự kiện, reconnect, hoặc nhận thay đổi không phải bid, FE vẫn đọc snapshot có thẩm quyền từ BE. Sau thao tác của chính người dùng, FE cũng đọc lại để đồng bộ dữ liệu riêng. Chi tiết phiên được đọc trong transaction REPEATABLE READ READ ONLY để giá, số lượt, lịch sử và kết quả thuộc cùng snapshot, tránh ghép giá mới với lịch sử cũ do nhiều truy vấn rời nhau.

Ngay khi trả về FE, snapshot vẫn có thể đã có lượt mới hơn ở DB. Điều đó không làm bid cũ sai: màn hình tiếp tục đồng bộ, còn lượt tiếp theo luôn được BE kiểm trên trạng thái sau khóa.

## 10. Mất mạng, bỏ lỡ event và request đọc chồng nhau

Socket.IO mặc định không lưu bền và phát lại mọi event server đã gửi trong lúc client mất kết nối. Bảo đảm thứ tự event không đồng nghĩa bảo đảm tất cả event đều tới. [Delivery guarantees của Socket.IO](https://socket.io/docs/v4/delivery-guarantees/).

Phòng chi tiết trong `useAuction` có các đường phục hồi:

1. Khi connect/reconnect: vào lại phòng và đọc snapshot mới.
2. Khi nhận bid hợp lệ và liên tiếp: cập nhật trực tiếp. Nếu cần đọc API để phục hồi, gom yêu cầu gần nhau bằng khoảng chờ 60 ms.
3. Có kết nối socket: đối chiếu snapshot khoảng mỗi 30 giây. Mất kết nối: thử đọc API mỗi 5 giây nếu mạng còn dùng được. Timer nền của trình duyệt và request đang chạy có thể khiến nhịp thực tế chậm hơn.
4. Khi trình duyệt online trở lại hoặc tab được mở lại: yêu cầu đồng bộ.
5. Khi unmount/chuyển phiên: bỏ listener/timer và ngừng cập nhật state của màn hình cũ.

Hook chỉ để một lượt đọc snapshot chạy tại một thời điểm. Nếu có tín hiệu trong lúc đang đọc, cờ queued yêu cầu đọc tiếp sau lượt đó (tối đa hai lượt trong một đợt để tránh vòng đọc liên tục khi giá đổi dồn dập); tránh phản hồi cũ ghi đè phản hồi mới do các GET song song về ngược thứ tự. Nếu một GET bắt đầu trước bid nhưng trả về sau khi socket đã nâng số lượt, FE bỏ snapshot có số lượt thấp hơn và đọc lại; không để giá/lịch sử cũ ghi đè bản mới. Chỉ các yêu cầu cần phục hồi mới được gom; bid liên tiếp cập nhật trực tiếp.

Trang catalog dùng nhịp riêng: gom event khoảng 80 ms, polling 10 giây. Mục thông báo polling 15 giây. Đây là giá trị hiện có trong source, không phải cam kết mọi mạng đều cập nhật trong từng ấy thời gian.

## 11. Bid và chốt phiên có thể chạy cùng lúc không?

Worker và request đọc chi tiết có thể gọi settle. Settle cũng lấy khóa dòng phiên qua lockAuction, nên không chốt kết quả trong lúc một bid đang giữ khóa đó.

- Nếu bid được ghi hợp lệ rồi commit trước khi settle lấy khóa, settle đọc được giá/người dẫn đầu vừa cập nhật.
- Nếu settle khóa và chốt trước, request bid chạy sau thấy phiên ENDED hoặc hết giờ và bị từ chối.
- Hai lượt settle cạnh tranh: lượt đầu chốt và đổi trạng thái; lượt sau đọc lại thấy đã ENDED thì không chốt/hoàn cọc lần nữa. Mỗi phiên có tối đa một order nhờ khóa duy nhất trên auction_id.

Chốt phiên, hoàn cọc người thua, tạo đơn và thông báo được gộp trong transaction. Worker chạy định kỳ mỗi giây khi BE hoạt động; trên hosting có chế độ ngủ, trạng thái chốt có thể hiển thị muộn. Quyền nhận bid vẫn kiểm hạn tại DB, không chờ worker đổi trạng thái mới chặn.

## 12. Source nào chứng minh từng phần?

Các đường dẫn bắt đầu từ `server/` của nhánh Be hoặc `client/` của nhánh FE.

| Phần cần đọc                                           | File                                                                                |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| API nhận giá và kiểm body                              | BE src/controllers/bid.controller.js, src/services/bid.service.js                   |
| Transaction nhận giá                                   | BE src/repositories/realtime-bid.repository.js                                      |
| Khóa phiên và kiểm thời gian                           | BE src/repositories/auction/locking.js                                              |
| Pool, commit/rollback và thông báo sau commit          | BE src/config/database.js                                                           |
| Tính bước giá và quy chế                               | BE src/domain/auction-rules.js                                                      |
| Unique requestKey và sequence                          | BE prisma/schema.prisma, model Bid                                                  |
| Socket server, handshake và room                       | BE src/realtime/socket.server.js                                                    |
| Phát cập nhật phiên                                    | BE src/realtime/events.js                                                           |
| Snapshot nhất quán                                     | BE src/repositories/catalog.repository.js, findCatalogDetails                       |
| Chốt phiên                                             | BE src/repositories/auction-settlement.repository.js; src/workers/auction.worker.js |
| Reconnect, polling, gom tín hiệu, chống GET chồng      | FE src/pages/product-detail/hooks/useAuction.js                                     |
| Xác nhận giá, khóa nút và giữ attempt khi mất phản hồi | FE src/pages/product-detail/hooks/useProductDetail.js                               |
| Áp dụng/loại bỏ delta và phát hiện thiếu sự kiện       | FE src/pages/product-detail/realtime.js                                             |

## 13. Đã kiểm thử và giới hạn kết luận

| Tình huống                       | Bằng chứng có trong source                                                                                                                                   |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cạnh tranh cùng mức giá          | auction.test.mjs gửi 40 lời gọi nghiệp vụ đồng thời, kiểm chỉ một lượt được nhận. Không phải 40 người dùng/trình duyệt độc lập.                              |
| Những giây cuối                  | Kiểm 40 lời gọi trong giây cuối và từ chối sau hạn trong auction.test.mjs.                                                                                   |
| Gửi lại và đổi nội dung cùng mã  | Kiểm cùng bid id khi gửi lại và từ chối mã cũ với số tiền khác.                                                                                              |
| Chốt/hoàn cọc/thanh toán gọi lặp | Kiểm trạng thái và số dư không xử lý tiền thêm lần nữa.                                                                                                      |
| Luồng HTTP và socket             | http.test.mjs kiểm API thật và kết nối Socket.IO.                                                                                                            |
| Hai trình duyệt và reconnect     | auction.spec.js chặn GET chi tiết/lịch sử ở người xem nhưng vẫn kiểm giá và lịch sử cập nhật qua socket; kiểm cạnh tranh bid và đồng bộ lại khi mất kết nối. |

Unit test auction-realtime.test.mjs kiểm áp dụng bid liên tiếp, giữ dữ liệu riêng, đổi người dẫn đầu, bỏ event cũ/trùng và phát hiện thiếu phiên bản. Browser test cũng giữ lại một HTTP snapshot cũ, cho socket cập nhật trước rồi mới trả HTTP, xác minh giá/lịch sử không bị lùi. HTTP test kiểm payload không chứa dữ liệu riêng, một connection khác đọc được bid đã commit khi nhận event, và retry/bid bị từ chối không phát thêm.

Những test trên chứng minh các tình huống được kiểm tra, chưa phải báo cáo hệ thống chịu được hàng nghìn kết nối. Kiểm thử tải tiếp theo nên đo số kết nối, độ trễ phản hồi p95, thời gian chờ khóa/pool, tỷ lệ bid bị từ chối và thời gian màn hình cập nhật, đặc biệt ở vài giây cuối.

Bản hiện tại phát socket trong một tiến trình, chưa có adapter chia sẻ room/event giữa nhiều máy chủ. Khóa DB vẫn bảo vệ giao dịch nếu các BE cùng dùng một PostgreSQL, nhưng không tự làm mọi socket ở các BE khác nhận đủ event. Muốn mở rộng cần adapter truyền event giữa các instance và cấu hình cân bằng tải phù hợp; xem [Socket.IO — multiple nodes](https://socket.io/docs/v4/using-multiple-nodes/).

Chưa có outbox lưu bền event để phát lại sau sự cố. Nếu BE dừng ngay sau commit nhưng trước emit, dữ liệu vẫn nằm ở DB; FE phục hồi bằng GET/polling khi API hoạt động lại. Không nên gọi đây là bảo đảm “exactly once” cho đường truyền mạng.

## 14. Đoạn tóm tắt có thể dùng khi bảo vệ

“Hệ thống nhận lượt trả giá qua HTTP API và cập nhật giao diện bằng Socket.IO. Để xử lý nhiều lượt cùng lúc, backend mở transaction và khóa dòng phiên đấu giá tại PostgreSQL. Sau khi có khóa, backend kiểm tra lại giá hiện tại, bước giá, tiền cọc và thời gian DB trước khi ghi. Các request còn lại chờ rồi kiểm tra trên giá mới, nên không ghi đè kết quả của nhau. Mỗi thao tác có mã yêu cầu để gửi lại không tạo bid trùng. Chỉ sau khi commit thành công, backend mới phát giá và lượt mới qua Socket.IO. Frontend cập nhật trực tiếp khi phiên bản liên tiếp, bỏ sự kiện cũ và đọc snapshot khi thiếu dữ liệu. Khi mất kết nối, frontend vào lại room và đọc lại dữ liệu; kết quả cuối cùng dựa trên DB, không dựa vào đồng hồ hoặc giờ bấm trên thiết bị người dùng.”

**Đọc cùng:** [quy tắc nghiệp vụ](./01-TONG-QUAN.md), [hợp đồng API](./03-API.md), [ERD và bảng dữ liệu](./04-CO-SO-DU-LIEU.md), [cách chạy trên máy mới](./05-CAI-DAT-MAY-MOI.md).

## 15. Cơ sở lựa chọn từ tài liệu chính thức

- [Socket.IO — Delivery guarantees](https://socket.io/docs/v4/delivery-guarantees/): giữ thứ tự những event thực sự đến, nhưng mặc định có thể mất event khi đứt kết nối. Vì vậy dự án dùng phiên bản để phát hiện khoảng thiếu và API để đồng bộ, không giả định nhận đủ mọi event.
- [Socket.IO — Connection state recovery](https://socket.io/docs/v4/connection-state-recovery/): có tính năng khôi phục tạm thời nhưng tài liệu vẫn yêu cầu xử lý trường hợp không phục hồi được. Bản này chưa bật bộ đệm recovery; luôn lấy snapshot khi reconnect, phù hợp một BE miễn phí và không phải giữ bộ đệm các room riêng.
- [Socket.IO — Rooms](https://socket.io/docs/v4/rooms/): phát vào nhóm socket đang xem cùng phiên, thay vì gửi dữ liệu mọi phiên cho mọi kết nối.

**Quyết định áp dụng:** giữ HTTP cho lệnh trả giá và transaction PostgreSQL cho tính đúng đắn; nâng Socket.IO từ báo thay đổi sang truyền delta đã commit cho phòng chi tiết. Không thêm Redis hoặc dịch vụ trả phí ở quy mô đồ án hiện tại. Đây là cải thiện đường truyền dữ liệu, không phải cam kết không còn độ trễ hay bảo đảm exactly once.

### Cập nhật bản triển khai

Deploy nhánh Be trước, sau đó nhánh FE. Không cần thêm biến môi trường, dịch vụ trả phí hoặc migration DB cho lần nâng cấp này. FE cũ vẫn nhận cùng tên event rồi đọc API; FE mới gặp payload cũ thì cũng đọc API dự phòng. Kiểm tra hai tab mở cùng phiên: sau khi một tab trả giá, tab còn lại phải cập nhật giá, số lượt và lịch sử.
