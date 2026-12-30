# Có nên nhận bản tách xử lý lịch?

Trả lại bản hiện tại trên nhánh review/refactor. Sau khi áp dụng bản vá tài liệu, cả 27 test cũ đều qua. Bảy phép thử bổ sung cùng chạy trên SQLite tạm với cùng dữ liệu đầu vào ở bản gốc, bản giao và bản sửa.

Các đường dẫn dưới đây tính từ /api/bookings. Lịch thử của An ở phòng 1 ngày 01/05/2099, trừ hai dòng cuối dùng dữ liệu dựng trực tiếp trong SQLite.

| Chỗ khác | Yêu cầu thử | Trước | Sau | Giữ hay bỏ |
|---|---|---|---|---|
| Sắp xếp theo chủ | Tạo 15h rồi 9h, GET ?owner=An | 09h, 15h | 15h, 09h | Bỏ, trả lại thứ tự giờ |
| Khoảng trắng | POST đơn với " An ", " Họp " rồi GET ?owner=%20An%20 | Trả nguyên văn | Mảng rỗng, tên và tiêu đề đã bị cắt | Bỏ, tránh đổi khóa tìm |
| Tương thích | POST /4/cancel | 200, hủy ID 4 | 404, còn lịch | Bỏ, giữ client cũ |
| Hủy lại | PATCH /4/cancel hai lần | Lần hai 200, cancelledIds rỗng | 409 | Bỏ, tách việc đổi quy tắc |
| Hủy chuỗi | Đặt 2 tuần, hủy riêng ID 4 rồi PATCH /4/cancel với scope following | 200, hủy ID 5 | 409, ID 5 còn đặt | Bỏ, tránh sót buổi |
| Thứ tự kiểm lỗi | PATCH /1/cancel, lịch cancelled ngày 01/01/2000 | 409 báo đã qua | 409 báo đã hủy | Bỏ, giữ nội dung lỗi |
| Trạng thái ngoài luồng | PATCH /1/cancel, pending ngày 01/01/2099 | 200, DB vẫn pending, danh sách rỗng | 200, DB bị hủy, trả [1] | Bỏ, tránh ghi ngoài ý muốn |

Hai ca cuối dùng trạng thái dựng sẵn để cô lập điều kiện. API thông thường không tạo pending. Hành vi cũ ở ca này cũng có điểm bất nhất giữa phản hồi và DB, nên mở việc riêng để quyết định.

Giữ cấu trúc module riêng. Chuyển nguyên phần xử lý cũ sang server/bookings.js, dùng giá trị true để báo đã trả lời. Chạy bộ test tương thích được 7/7 ở bản gốc và 0/7 trên bản giao. Chạy bộ test chính trên nhánh main đạt 34/34. Hai ca SQLite cần cổng 15975 trống.
