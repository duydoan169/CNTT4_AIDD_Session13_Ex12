# Nhật ký giao việc

## 1. Lời giao đã dùng

| Lần | Lời giao (diễn đạt lại)                                                                                                                                              | Agent trả về gì                                                                                                                                    | Bạn kiểm thế nào |
|---|----------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------|---|
| 1 | Trong thư mục C:\studies\session13\ex12\app, đối chiếu bản refactor với main, nêu đủ các điểm API hành xử khác đi kèm cách tái hiện. Không sửa gì, trả lời ngắn gọn. | Một phiên độc lập chỉ ra khác biệt ở thứ tự, khoảng trắng, POST và trạng thái hủy | Chạy chung tệp tests/compat.test.js trên hai worktree |
| 2 | Nhờ agent refactor lại mà vẫn giữ nguyên hành vi, đồng thời viết test cho các điểm khác biệt đã tìm thấy.                                                            | Phần handler được tách riêng, kèm 7 test                                                                                                           | Chạy npm test, đạt 34/34 |

## 2. Một chỗ agent làm lệch hoặc làm thiếu

- Lệch gì: agent báo là hành vi không đổi, trong khi đường POST để hủy đặt chỗ đã biến mất.
- Phát hiện bằng cách nào: gọi POST /api/bookings/4/cancel với cùng dữ liệu thì mã trả về từ 200 thành 404.
- Đã xử lý và kiểm lại ra sao: khôi phục cả POST lẫn PATCH, rồi đối chiếu phản hồi và dữ liệu.

Việc kiểm chứng tự động do Codex thực hiện.